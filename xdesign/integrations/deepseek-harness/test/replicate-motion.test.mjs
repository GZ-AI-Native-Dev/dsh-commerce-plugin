// 规则24 离线回归：复刻默认 motion（参考图+文字），与根管线 V1 任务一致——
// 先抽出参考片目检帧，分镜/场景/台词由调用方目检后手写，不继承原片动作链/嘴形/切点。
// 全部模型回复为本地桩，不发起任何付费请求；dryRun 止于提交前。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NativeEngine } from '../engine.mjs';
import { dialogueSpanPlan, referenceTopologyBounds } from '../replicate-live.mjs';

const REF_SECONDS = 12;
const MOCK_CUTS = [1.0, 2.0, 5.5, 7.5];
const BOUNDS = [0, 3, 6, 9, 12];
const ENV = 'Warm sunlit home kitchen counter, wooden board, soft window light from the left, medium-low exposure, realistic domestic dressing';
const CAM = 'Medium shot at the counter, operation close-up, result close-up; locked-off camera with gentle handheld breathing';
const PHYSICS = 'The stainless jar is heavy and stays seated on the chrome base while grinding; the transparent lid is fully seated before the switch is pressed';
const IDENTITY = 'short dark hair with a soft side part, light stubble, strong straight brows';
const ACTIONS = [
  'He pours coffee beans from a small bowl into the stainless jar with both hands, jar standing on the counter',
  'He seats the transparent lid on the jar with his right hand and presses the switch on the chrome base',
  'The grinder runs with his hand resting on the base; beans turn into powder inside the jar',
  'He lifts the jar, tilts it toward the lens and smiles while speaking',
];
const FRAMINGS = ['medium waist-up shot at the counter, locked camera', 'close-up on the jar and base, slight high angle', 'operation close-up, locked camera', 'result close-up of the fine powder, eye level'];
const TRANSITIONS = [
  { at: 3, type: 'clean hard cut', outgoing: 'beans settle inside the jar', incoming: 'hand brings the lid down', continuity: 'same hands, jar on the counter, same light', condition: 'lid visible before the cut', dialogue: 'natural pause between sentences', audio: 'room tone continues' },
  { at: 6, type: 'action match cut', outgoing: 'finger presses the switch', incoming: 'motor running, hand rests on the base', continuity: 'lid seated on both sides', condition: 'no state change at the cut', dialogue: 'sentence continues across the cut', audio: 'motor hum starts before the cut' },
  { at: 9, type: 'clean hard cut', outgoing: 'motor stops, hand lifts the jar', incoming: 'jar tilted toward the lens', continuity: 'same jar, same hand', condition: 'powder visible before the cut', dialogue: 'new sentence starts after the cut', audio: 'room tone' },
];
const SCENE = { environment: ENV, camera: CAM, physics: PHYSICS, identityAnchors: IDENTITY, actions: ACTIONS, framings: FRAMINGS, transitions: TRANSITIONS };
// V1 同款 script.json 结构：每镜一句，口语化利益点。
const SCRIPT = { language: 'zh', sellingPoints: ['一台全能'], lines: [
  { shot: 1, text: '咖啡豆香料谷物，它一台全能。' },
  { shot: 2, text: '不锈钢杯身，豆子直接倒。' },
  { shot: 3, text: '盖上盖子，启动就开始磨。' },
  { shot: 4, text: '十几秒就磨好了。' },
] };

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'cf-replicate-motion-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const ref = join(dir, 'reference.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=450x600:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', String(REF_SECONDS), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', ref]);
  const images = [];
  for (const color of ['0x888888', '0xcccccc', '0x444444']) {
    const path = join(dir, `img-${images.length + 1}.png`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${color}:s=96x96`, '-frames:v', '1', path]);
    images.push({ id: images.length + 1, path });
  }
  const scenePath = join(dir, 'scene.json'), scriptPath = join(dir, 'script.json');
  await writeFile(scenePath, JSON.stringify(SCENE));
  await writeFile(scriptPath, JSON.stringify(SCRIPT));
  const engine = new NativeEngine({ runtime: async () => ({ ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' }) });
  engine.visionImage = async () => 'data:image/jpeg;base64,AA==';
  engine.hfLook = async () => ({ warmth: 20, contrast: 50, saturation: 0.3, luma: 120 });
  engine.hfJson = async (c, args) => (args[0] === 'measure' && args[1] === 'cuts' ? { fps: 24, cuts: MOCK_CUTS.map(x => ({ t: x })) } : { frames: [] });
  engine.optimizeWan3Prompt = async (c, job) => job.nativePrompt;
  let submitted = 0;
  engine.submit = async () => { submitted++; return 'task'; };
  const state = { asks: [], bounds: null, modelScript: false, weak: {}, rewrite: {} };
  engine.ask = async (c, content) => {
    const text = content.filter(x => x.type === 'text').map(x => x.text).join('\n');
    state.asks.push(text);
    if (text.includes('这是目标商品图')) return { brand: 'AORAN', name: '不锈钢研磨机', visible_text: ['VERSATILE GRINDING'], category: '厨房电器', usage: '咖啡豆倒入不锈钢杯，盖好透明盖后按启动，十几秒后倒出粉末', specs: [], unclear: [] };
    if (text.includes('本次为 reference_video 全参考模式')) {
      const count = Number((text.match(/共 (\d+) 个镜头/) || [])[1]) || state.bounds.length - 1;
      const seq = f => Array.from({ length: count }, (_, i) => f(i + 1));
      return { environment: ENV, camera: CAM, gestures: 'Both hands lift and tilt the item toward the lens', keep: 'Wooden counter and window light stay unchanged', sourceActionTopology: seq(i => `lift item ${i} and tilt it toward the lens`), interactionProps: [], actions: seq(i => `lift the grinder ${i} with both hands and tilt it toward the lens, lid seated`), framings: seq(i => `medium waist-up shot ${i}, locked camera`), action_topology_preserved: true, interaction_props_preserved: true, no_novel_product_action: true, source_product_removed: true };
    }
    if (text.includes('你是带货口播编剧')) {
      state.modelScript = true;
      const budget = dialogueSpanPlan(state.bounds, 'zh');
      return { utterances: budget.map(b => ({ startShot: b.startShot, endShot: b.endShot, text: zhLine(b.targetChars) })), sellingPoints: ['模型写的卖点'] };
    }
    if (text.includes('请逐句评审')) {
      const lines = JSON.parse(text.match(/逐句台词(?:（含各镜画面）)?：(\[.*?\])\n/)[1]);
      return { scores: lines.map(l => ({ shot: l.shot, score: state.weak[l.shot] ? 2 : 5, issue: state.weak[l.shot] ? '不通顺' : '', suggestion: state.weak[l.shot] ? '改顺一点' : '' })), summary: '逐句已评' };
    }
    if (text.includes('只重写评审点名的句子')) return { lines: Object.keys(state.rewrite).map(shot => ({ shot: Number(shot), text: state.rewrite[shot] })) };
    if (text.includes('ai-transition-prompts skill')) {
      return { transitions: state.bounds.slice(1, -1).map(at => ({ at, type: 'clean hard cut', outgoing: 'hand rests on the base', incoming: 'same hand lifts the jar', continuity: 'same hand, same jar, same counter and light', condition: 'jar fully visible before the cut', dialogue: 'natural pause between sentences', audio: 'room tone continues' })) };
    }
    if (text.includes('这是目标角色设定图')) return { identity: 'A man in his thirties with short dark hair, light stubble and a calm friendly expression, looking straight into the lens', outfit: 'Grey heather cotton crew-neck tee, charcoal joggers, dark grey felt slippers', identity_anchors: 'vision anchors', multi_view: true };
    throw new Error('未预期的模型请求：' + text.slice(0, 60));
  };
  const c = { jobsDir: dir, video: { model: 'wan3.0-video-prime', apiKey: 'offline-test', baseUrl: 'https://example.invalid' }, llm: { model: 'offline-test' } };
  const run = async (extra = {}, imagesN = 2) => {
    const job = { jobId: 'job-' + Math.random().toString(36).slice(2), images: images.slice(0, imagesN), product: { title: '不锈钢研磨机', description: 'Coffee Beans, Fine Spices, Whole Grains' }, warnings: [], input: { adMode: 'replicate', replicateMode: 'motion', replicateReferenceVideo: ref, presenterReferenceId: 1, productReferenceId: imagesN === 3 ? 3 : 2, language: 'zh-CN', dryRun: true, ...extra } };
    const result = await engine.replicateLive(c, job);
    const base = join(engine.directory(c, job), job.input.replicateMode === 'reference_video' ? 'replicate-reference-video.txt' : 'replicate-single.txt');
    return { job, result, prompt: result.needsScene ? '' : await readFile(base, 'utf8'), reproduction: result.needsScene ? null : JSON.parse(await readFile(join(engine.directory(c, job), 'reproduction.json'), 'utf8')) };
  };
  return { state, run, submitted: () => submitted, images, scenePath, scriptPath, engine };
}

// 生成恰好 n 个汉字的口播句（桩模型按目标字数写）。
function zhLine(n) {
  return '一台就能磨好咖啡豆和香料盖好盖子一按十几秒就磨好你看这个粉细不细'.match(/[\u4e00-\u9fff]/g).slice(0, n).join('');
}
const has = (re) => (asks) => asks.some(a => re.test(a));

test('motion 第一步：未给手写场景时只抽参考片目检帧并返回 needsScene，不写稿、不规划、不提交', async t => {
  const f = await fixture(t);
  const { result, job } = await f.run();
  assert.equal(result.needsScene, true);
  assert.equal(result.prepared, true);
  assert.equal(result.seconds, REF_SECONDS);
  assert.equal(result.ratio, '3:4');
  assert.equal(result.productFacts.name, '不锈钢研磨机');
  for (const fr of result.refCheckFrames) assert.ok((await stat(fr.path)).size > 0, fr.path + ' 应真实存在');
  assert.deepEqual(result.refCheckFrames.map(x => x.t).slice(0, 3), [1.2, 6, 10.8]);
  assert.equal(f.state.asks.some(a => /口播编剧|ai-transition|带货视频的若干代表帧|目标角色设定图/.test(a)), false);
  assert.equal(f.submitted(), 0);
  assert.equal(job.replicateRefCheck.frames.length, result.refCheckFrames.length);
});

test('motion 第二步：目检后手写 scene.json/script.json + 自定边界，dryRun 全闸通过且止于提交前', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const { job, result, prompt, reproduction } = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS });
  assert.equal(result.prepared, true);
  assert.equal(f.submitted(), 0);
  assert.deepEqual(reproduction.bounds, BOUNDS);
  assert.equal(reproduction.mode, 'motion');
  assert.equal(reproduction.parameters.ratio, '3:4');
  assert.equal(reproduction.parameters.duration, 12);
  assert.equal(reproduction.scriptSource, 'written');
  assert.deepEqual(reproduction.writtenScene.actions, ACTIONS);
  assert.deepEqual(reproduction.topology.keptCuts, []);
  assert.deepEqual(job.replicateLines.map(x => x.text), SCRIPT.lines.map(x => x.text));
  assert.deepEqual(job.replicateSellingPoints, ['一台全能']);
  assert.equal(f.state.modelScript, false, '给了手写台词不得再让模型写稿');
  assert.equal(job.dialogueReview.status, 'pass', '手写 replicateScript 同样过台词闸');
  const judgeAsk = f.state.asks.find(a => /请逐句评审/.test(a));
  assert.doesNotMatch(judgeAsk, /画面调性/, '复刻台词闸不带写手画面调性');
  assert.match(judgeAsk, /"picture":"He pours coffee beans/, '评审拿到的是手写分镜的本镜动作，不传原片画面');
  for (const must of ['通顺', '画面一致', '得体', '围绕商品', '全片整体分']) assert.match(judgeAsk, new RegExp(must));
  assert.doesNotMatch(judgeAsk, /每句都在介绍这件商品/, '围绕商品是全片标准，不逐句要求');
  assert.equal(has(/只重写评审点名的句子/)(f.state.asks), false, '评审通过不重写');
  assert.equal(has(/ai-transition-prompts skill/)(f.state.asks), false, '给了手写转场不得再让模型设计转场');
  assert.equal(has(/带货视频的若干代表帧|reference_video 全参考模式/)(f.state.asks), false, '不得让模型看原片规划动作');
  for (const line of SCRIPT.lines) assert.ok(prompt.includes(line.text), '台词逐字入提示词：' + line.text);
  for (const action of ACTIONS) assert.ok(prompt.includes(action), '动作入提示词：' + action);
  for (const must of ['Hasselblad medium-format', 'hinge pivot', PHYSICS, IDENTITY, ENV, 'action match cut', 'motor hum starts before the cut', 'never reuse the original soundtrack', 'says at a natural pace']) assert.match(prompt, new RegExp(must), '缺条款：' + must);
  assert.doesNotMatch(prompt, /SOURCE ACTION TOPOLOGY LOCK|Explicit source action topology|\[Video \d+\]|keep everything from/);
  assert.match(prompt, /\[Image 1\]/);
  assert.match(prompt, /\[Image 2\][^\n]*stainless/i);
  // 规则26：场景参考帧由 ffmpeg 抽出排在全部参考图之后，提示词一两句绑定「仅环境」并忽略人物物品
  assert.deepEqual({ image: job.sceneFrame.imageIndex, at: job.sceneFrame.at, source: job.sceneFrame.source }, { image: 3, at: 6, source: 'ffmpeg' });
  assert.ok((await stat(job.sceneFrame.path)).size > 0, '场景参考帧文件应真实存在');
  assert.match(prompt, /\[Image 3\] is the room set of the reference film, copied ONLY for the environment/);
  assert.match(prompt, /ignore the person, clothing, objects and products visible in \[Image 3\]/);
  assert.match(prompt, /the room comes ONLY from \[Image 3\] and the scene text below/);
  assert.doesNotMatch(prompt, /the model cannot see the reference video/);
  assert.equal(reproduction.sceneFrame.image, 3);
  assert.equal(job.warnings.some(w => /场景参考帧/.test(w)), false);
  assert.equal(prompt.includes('vision anchors'), false, '手写身份锚优先于视觉识别');
  assert.doesNotMatch(prompt, /grey heather cotton crew-neck tee/);
  assert.equal(job.warnings.some(w => /bgm|BGM/.test(w)), false);
});

test('motion：未给手写台词时由脚本模型按手写分镜画面写稿，仍不读取原片动作', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const { job, prompt, reproduction } = await f.run({ replicateScene: JSON.stringify(SCENE), replicateBounds: BOUNDS });
  assert.equal(reproduction.scriptSource, 'model');
  assert.equal(f.state.modelScript, true);
  assert.match(f.state.asks.find(a => /你是带货口播编剧/.test(a)), /围绕商品/, '编剧指令自带同一套台词标准，一次写对而不是写完再改');
  assert.deepEqual(job.replicateSellingPoints, ['模型写的卖点']);
  assert.match(f.state.asks.find(a => /你是带货口播编剧/.test(a)), /画面：He pours coffee beans/);
  assert.match(prompt, /Continue the same utterance started in Shot/);
});

test('复刻台词闸：评审点名的句子按同一标准重写一次，跨镜范围与其余台词不变', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const old = SCRIPT.lines[1].text;
  f.state.weak = { 2: true };f.state.rewrite = { 2: '不锈钢杯身，豆子直接倒进去。' };
  const { job, prompt, reproduction } = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS });
  assert.equal(job.dialogueReview.status, 'rewritten');assert.deepEqual(job.dialogueReview.rewrittenShots, [2]);
  assert.deepEqual(job.replicateLines.map(x => x.text), [SCRIPT.lines[0].text, f.state.rewrite[2], SCRIPT.lines[2].text, SCRIPT.lines[3].text]);
  assert.deepEqual(job.replicateLines.map(x => x.spanEndShot), [1, 2, 3, 4]);
  assert.deepEqual(job.replicateUtterances.map(x => [x.startShot, x.endShot]), [[1, 1], [2, 2], [3, 3], [4, 4]]);
  assert.match(prompt, /豆子直接倒进去/);assert.equal(prompt.includes(old), false, '原句不得残留');
  assert.equal(reproduction.scriptSource, 'written');assert.equal(f.submitted(), 0);
  const rewriteAsk = f.state.asks.find(a => /只重写评审点名的句子/.test(a)), judgeAsk = f.state.asks.find(a => /请逐句评审/.test(a));
  assert.match(judgeAsk, /"picture":"He seats the transparent lid[^"]*","dialogue":"不锈钢杯身，豆子直接倒。"/, '评审拿到本镜画面，画面一致一项照评');
  assert.match(rewriteAsk, /"picture":"He seats the transparent lid/);
  assert.match(rewriteAsk, /新台词须与本镜画面一致/);
  assert.match(rewriteAsk, /镜头2：3\.0 秒的说话窗口，上限 17 字/, '重写上限按该镜自身时长，与手写台词闸同窗');
});

test('复刻台词闸：replicateScriptReview=flag 只记评审结论，手写台词逐字保留', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  f.state.weak = { 2: true };f.state.rewrite = { 2: '不锈钢杯身，豆子直接倒进去。' };
  const { job, prompt, reproduction } = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS, replicateScriptReview: 'flag' });
  assert.deepEqual(job.replicateLines.map(x => x.text), SCRIPT.lines.map(x => x.text));
  assert.equal(job.dialogueReview.status, 'weak');
  assert.equal(job.dialogueReview.keptOriginal, true);
  assert.deepEqual(job.dialogueReview.flaggedShots, [2]);
  assert.equal(f.state.asks.some(a => /只重写评审点名的句子/.test(a)), false, 'flag 模式不发起重写');
  assert.equal(reproduction.scriptSource, 'written');
  for (const line of SCRIPT.lines) assert.ok(prompt.includes(line.text));
  try { await f.engine.approvePaidCall({ usageJob: job }, { kind: 'video', model: 'wan3.0-video-prime', purpose: 'offline test' }); }
  catch (error) { assert.equal(error.code, 'PAID_APPROVAL_REQUIRED'); }
  assert.match(job.pendingApproval.dialogueReview.note, /第 2 镜台词未达评审标准.*保留原台词未改写/);
});

test('复刻台词闸：重写稿缺句或超出密度上限时沿用原台词并记 warning', async t => {
  // 第 3 镜自身 3 秒（上限 17 字），跨镜说话窗口 6 秒：重写稿按前者算，否则会放过后面的整片提示词闸
  for (const [rewrite, needle] of [[{ 3: '' }, '未返回新台词'], [{ 3: '豆'.repeat(400) }, '400字>'], [{ 3: '豆'.repeat(20) }, '20字>']]) {
    const f = await fixture(t);
    f.state.bounds = BOUNDS;
    f.state.weak = { 3: true };f.state.rewrite = rewrite;
    const { job, prompt } = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS });
    assert.deepEqual(job.replicateLines.map(x => x.text), SCRIPT.lines.map(x => x.text));
    assert.equal(job.dialogueReview.status, 'weak');
    assert.ok(job.warnings.some(w => w.stage === 'dialogue_rewrite' && String(w.reason || '').includes(needle)), JSON.stringify(job.warnings));
    for (const line of SCRIPT.lines) assert.ok(prompt.includes(line.text));
  }
});

test('motion：服装图作为图3时商品编号随素材顺序映射', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const { prompt } = await f.run({ replicateScene: JSON.stringify(SCENE), replicateScript: JSON.stringify(SCRIPT), replicateBounds: BOUNDS, outfitReferenceId: 2, productReferenceId: 3 }, 3);
  assert.match(prompt, /\[Image 3\][^\n]*stainless/i);
  assert.doesNotMatch(prompt, /\[Image 2\][^\n]*stainless/i);
  assert.match(prompt, /\[Image 4\] is the room set/, '服装图占图3时场景参考帧顺延为图4');
});

test('motion：replicateSceneFrame 指定抽帧时间点；非法值停报；false 关闭时回到纯文字场景', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const custom = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS, replicateSceneFrame: 0.25 });
  assert.equal(custom.job.sceneFrame.at, 3);
  const secs = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS, replicateSceneFrame: 4.5 });
  assert.equal(secs.job.sceneFrame.at, 4.5);
  const off = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS, replicateSceneFrame: false });
  assert.equal(off.job.sceneFrame, undefined);
  assert.match(off.prompt, /the model cannot see the reference video; this text is the only environment source/);
  assert.doesNotMatch(off.prompt, /is the room set/);
  await assert.rejects(f.run({ replicateScene: f.scenePath, replicateBounds: BOUNDS, replicateSceneFrame: 20 }), /replicateSceneFrame 须为/);
  assert.equal(f.submitted(), 0);
});

test('motion：优化器删掉场景图绑定句时代码级回灌，闸门按 --scene-image 3 通过', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const engine = f.engine;
  engine.optimizeWan3Prompt = async (c, job) => job.nativePrompt.replace(/ \[Image 3\] is the room set[^.]*\.[^.]*\./, '');
  const { prompt } = await f.run({ replicateScene: f.scenePath, replicateScript: f.scriptPath, replicateBounds: BOUNDS });
  assert.match(prompt, /\[Image 3\] is the room set of the reference film/);
  assert.match(prompt, /ignore the person, clothing, objects and products visible in \[Image 3\]/);
});

test('motion：手写场景与分镜/动作数不符，或台词超密度时停报且不提交', async t => {
  const f = await fixture(t);
  await assert.rejects(f.run({ replicateScene: JSON.stringify({ ...SCENE, actions: ACTIONS.slice(0, 2) }), replicateBounds: BOUNDS }), /手写场景闸门 FAIL.*actions 须为 4 条/);
  await assert.rejects(f.run({ replicateScene: JSON.stringify(SCENE), replicateBounds: [0, 1, 12] }), /手写场景闸门 FAIL.*每镜时长须 ≥1.5s/);
  await assert.rejects(f.run({ replicateScene: JSON.stringify(SCENE), replicateBounds: [0, 3, 6, 9] }), /手写场景闸门 FAIL.*末值 9s/);
  await assert.rejects(f.run({ replicateScene: JSON.stringify(SCENE), replicateBounds: BOUNDS, replicateScript: JSON.stringify(['咖啡豆香料谷物它一台全能', '不锈钢杯身豆子直接倒', '盖上盖子启动就开始磨', '你看这个粉细不细真的特别特别细腻吗好得很']) }), /手写台词闸门 FAIL.*镜头4/);
  assert.equal(f.submitted(), 0);
});

test('motion：开启拆段时停报，且不调用任何模型', async t => {
  const f = await fixture(t);
  await assert.rejects(f.run({ multiGen: true }), /motion 模式/);
  assert.equal(f.state.asks.length, 0);
  assert.equal(f.submitted(), 0);
});

test('reference_video 显式选用时旧路径仍可用（共用代码回归）', async t => {
  const f = await fixture(t);
  f.state.bounds = referenceTopologyBounds(MOCK_CUTS.map(t => ({ t })), REF_SECONDS, null).bounds;
  const { result, prompt, reproduction } = await f.run({ replicateMode: 'reference_video' });
  f.state.bounds = null;
  assert.equal(result.prepared, true);
  assert.equal(reproduction.mode, 'reference_video');
  assert.equal(reproduction.parameters.ratio, 'adaptive');
  assert.equal(reproduction.scriptSource, 'model');
  assert.match(prompt, /SOURCE ACTION TOPOLOGY LOCK/);
  assert.equal(has(/带货视频的若干代表帧/)(f.state.asks), false);
});

// ---- replicatePrompt：手写五段式全文原样提交，不编译、不优化、不回灌 ----
async function promptFixture(t, patchPrompt = (x) => x) {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const rules = readFileSync(new URL('../skills/wan3-gate-rules/rules.md', import.meta.url), 'utf8');
  const text = patchPrompt(rules.split('### 示例 prompt.txt')[1].match(/```text\n([\s\S]*?)\n```/)[1] + '\n');
  const promptPath = join(dirname(f.scriptPath), 'prompt.txt');
  await writeFile(promptPath, text);
  const scriptPath = join(dirname(f.scriptPath), 'script-written.json');
  await writeFile(scriptPath, rules.split('### 示例 script.json')[1].match(/```json\n([\s\S]*?)\n```/)[1]);
  let optimized = 0;
  f.engine.optimizeWan3Prompt = async () => { optimized++; throw new Error('手写全文不得进优化器'); };
  const run = (extra = {}) => f.run({ replicatePrompt: promptPath, replicateScript: scriptPath, replicateBounds: BOUNDS, ...extra });
  return { ...f, text, promptPath, scriptPath, run, optimized: () => optimized };
}

test('motion：replicatePrompt 手写全文原样落盘，不编译不优化，全闸通过并止于提交前', async t => {
  const f = await promptFixture(t);
  const { job, result, prompt, reproduction } = await f.run();
  assert.equal(result.prepared, true);
  assert.equal(f.submitted(), 0);
  assert.equal(prompt, f.text, '落盘的提示词与手写全文逐字相同');
  assert.equal(f.optimized(), 0);
  assert.equal(has(/ai-transition-prompts skill|你是带货口播编剧|只重写评审点名的句子/)(f.state.asks), false, '不得让模型写转场、写稿或改词');
  assert.equal(job.replicateLines.filter(x => x.text).length, 4);
  assert.equal(job.dialogueReview, undefined, '手写全文模式不发起台词评审，提示词全文为准');
  assert.equal(job.writtenScene, undefined);
  assert.equal(reproduction.promptSha256, createHash('sha256').update(f.text).digest('hex'));
  assert.equal(job.sceneFrame.imageIndex, 3);
});

test('motion：replicatePrompt 超过 10000 字符、台词不一致或缺少 replicateScript 时停报且不提交', async t => {
  const long = await promptFixture(t, (x) => x + 'x'.repeat(10000));
  await assert.rejects(long.run(), /手写提示词长度闸门 FAIL：Wan3 prompt \d+字符超过本地安全上限10000/);
  assert.equal(long.submitted(), 0);
  const drift = await promptFixture(t, (x) => x.replace('解馋就选它！', '解馋就选它'));
  await assert.rejects(drift.run(), /新商品台词未逐字入剧情段/);
  await assert.rejects(drift.run({ replicateScript: undefined }), /replicatePrompt 模式须同时提供 replicateScript/);
  assert.equal(drift.submitted(), 0);
});

test('motion：模型写台词时注入经验池教训，job.lessonsApplied 记录命中条目', async t => {
  const f = await fixture(t);
  f.state.bounds = BOUNDS;
  const lesson = { id: 'local-jar-floats', tags: ['prop:jar'], keywords: ['罐'], symptom: '举起罐子时罐子悬浮漂移', fix: 'the hand keeps gripping the jar through the whole lift, never hovering', negatives: ['jar floating'], count: 1, jobs: ['old-job'], hits: 0, recurred: 0, status: 'active', categories: ['咖啡'] };
  await mkdir(join(dirname(f.scenePath), 'lessons'), { recursive: true });
  await writeFile(join(dirname(f.scenePath), 'lessons', 'lessons.json'), JSON.stringify({ version: 1, lessons: [lesson] }));
  const { job, prompt } = await f.run({ replicateScene: f.scenePath, replicateBounds: BOUNDS });
  assert.ok(f.state.modelScript, '本用例走模型写台词路径（未给 replicateScript）');
  const writerAsk = f.state.asks.find((a) => a.includes('你是带货口播编剧'));
  if (!writerAsk.includes(lesson.symptom)) console.log('DEBUG picked-ask tail:', JSON.stringify(writerAsk.slice(writerAsk.indexOf('【正确用法】'), writerAsk.indexOf('【正确用法】') + 500)), 'lessonsApplied:', JSON.stringify(job.lessonsApplied));
  assert.ok(writerAsk.includes('历史失败模式'), '写稿指令应带教训区块');
  assert.ok(writerAsk.includes(lesson.symptom));
  assert.ok(writerAsk.includes(lesson.fix), '修复条款逐字注入写稿指令');
  assert.ok(job.lessonsApplied.includes(lesson.id), '教训命中记录到 job.lessonsApplied');
  assert.ok(prompt.includes('KNOWN FAILURE MODES SEEN ON SIMILAR PRODUCTS'), '编译出的整片提示词含教训约束区块');
  assert.ok(prompt.includes(lesson.fix), '修复条款确定性进入提示词（不依赖写手自觉）');
  assert.ok(prompt.includes('jar floating'), '教训负面词进入提示词');
});
