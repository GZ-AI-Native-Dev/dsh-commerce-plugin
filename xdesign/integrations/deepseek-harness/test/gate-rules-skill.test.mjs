// wan3-gate-rules skill 回归：① rules.md 出处索引钉住的字面量必须仍在闸门源码里（改闸门必须同步 rules.md）；
// ② rules.md 的示例必须通过预检；③ 预检必须拦得住每类常见违规。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preflight, gateScript, sectionLengths } from '../skills/wan3-gate-rules/preflight.mjs';

const harness = fileURLToPath(new URL('../', import.meta.url));
const skill = join(harness, 'skills', 'wan3-gate-rules');
const rules = readFileSync(join(skill, 'rules.md'), 'utf8');
const SOURCES = {
  engine: join(harness, 'native-engine.mjs'),
  live: join(harness, 'replicate-live.mjs'),
  gate: resolve(harness, '../../../scripts/gate-video-prompt.mjs'),
  plan: resolve(harness, '../../src/lib/ugc-plan.ts'),
  skill: join(skill, 'preflight.mjs'),
};
const BOUNDS = [0, 3, 6, 9, 12];
const example = (title) => JSON.parse(rules.split(`### 示例 ${title}`)[1].match(/```json\n([\s\S]*?)\n```/)[1]);
const clone = (value) => structuredClone(value);
const check = (patch = {}) => preflight({ scene: clone(example('scene.json')), script: clone(example('script.json')), bounds: BOUNDS, seconds: 12, language: 'zh-CN', productName: '零食礼包', ...patch });

test('rules.md 出处索引：每条规则引用的字面量仍在闸门源码中', () => {
  const index = rules.split('## 9. 出处索引')[1];
  const rows = [...index.matchAll(/^\| (\w+) \| (engine|live|gate|plan|skill) \| (.+) \|$/gm)];
  assert.ok(rows.length >= 30, `出处索引行数 ${rows.length}`);
  const sources = Object.fromEntries(Object.entries(SOURCES).map(([key, path]) => [key, readFileSync(path, 'utf8')]));
  const missing = [];
  for (const [, id, source, cell] of rows) {
    const literals = [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    assert.ok(literals.length, `规则 ${id} 没有字面量`);
    for (const literal of literals) if (!sources[source].includes(literal)) missing.push(`${id} @ ${source}: ${literal}`);
  }
  assert.deepEqual(missing, [], '闸门规则已变，请同步更新 skills/wan3-gate-rules/rules.md');
  for (const id of ['A1', 'B3', 'B6', 'B7', 'C10', 'D6', 'E1', 'F2', 'G2', 'P1', 'P2', 'P3', 'P7']) assert.ok(rows.some((r) => r[1] === id), `出处索引缺 ${id}`);
});

test('rules.md 的示例通过预检，编译稿进入运行时闸门 PASS', () => {
  const result = check();
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
  assert.ok(gateScript, '应能定位 gate-video-prompt.mjs');
  assert.deepEqual(result.budget.map((b) => [b.shot, b.target, b.cap, b.used]), [[1, 9, 17, 6], [2, 9, 17, 10], [3, 9, 17, 8], [4, 9, 17, 5]]);
  assert.deepEqual(result.notes, []);
  for (const line of example('script.json').lines) assert.ok(result.prompt.includes(line.text));
});

test('预检拦住常见违规并指出规则位置', () => {
  const long = '豆'.repeat(20);
  const cases = [
    ['台词超出本镜时长', (s) => { s.script.lines[2].text = long; }, [/台词/, /镜头3: 中文20字>3s×5字\/s×1\.15/]],
    ['跨镜延续不增加预算', (s) => { s.script.lines[0].text = '豆'.repeat(20); s.script.lines[1].text = ''; }, [/镜头1: 中文20字>3s×5字\/s×1\.15（只按本镜 3\.00 秒算/]],
    ['第 1 镜空台词', (s) => { s.script.lines[0].text = ''; }, [/空台词只能紧跟有台词的镜头/]],
    ['上一句读得完却留空台词镜', (s) => { s.script.lines[1].text = ''; }, [/镜头2 空台词，但上一句 6 字在上一镜 3\.00 秒内读得完/]],
    ['走入画面', (s) => { s.scene.actions[0] = 'She walks into the frame holding the pouch'; }, [/复刻整片禁止无中生有的开场/]],
    ['正文里的画幅与整数秒数', (s) => { s.requirements = 'Total length 15 seconds, 720P.'; }, [/API 参数「15 seconds」出现在剧情段之外/, /API 参数「720P」/]],
    ['手写字段里的旁白字样', (s) => { s.requirements = 'Voiceover in a warm tone.'; }, [/口播\/旁白未放入剧情段对应节点/]],
    ['分屏', (s) => { s.scene.actions[0] = 'A split-screen of the pouch and her face'; }, [/禁止分屏/]],
    ['静音后期混音', (s) => { s.requirements = 'generate silent video, TTS added later'; }, [/出镜口播必须原生对口型/]],
    ['转场条数不足', (s) => { s.scene.transitions.pop(); }, [/转场数量 2\/3/]],
    ['切点条件空泛', (s) => { s.scene.transitions[0].condition = 'previous shot action settled'; }, [/条件过于空泛/]],
    ['口播策略没提音节', (s) => { s.scene.transitions[0].dialogue = 'cut here and continue'; }, [/口播策略须明确不截断音节/]],
    ['environment 过短', (s) => { s.scene.environment = 'kitchen'; }, [/environment 缺失或过短/]],
    ['动作条数与分镜不一致', (s) => { s.scene.actions.pop(); }, [/须为 4 条英文描述/]],
  ];
  for (const [label, patch, expected] of cases) {
    const state = { scene: clone(example('scene.json')), script: clone(example('script.json')), requirements: '' };
    patch(state);
    const { scene, script, requirements } = state;
    const result = check({ scene, script, requirements });
    assert.equal(result.ok, false, `${label} 应被拦下`);
    const text = result.errors.map((e) => `[${e.group}] ${e.message}`).join('\n');
    for (const re of expected) assert.match(text, re, `${label} 应报告 ${re}`);
  }
});

test('场景描述陈设偏少时给出提示', () => {
  const result = check({ scene: { ...clone(example('scene.json')), environment: 'A bright white kitchen with a large window; soft warm daylight' } });
  assert.equal(result.ok, true);
  assert.ok(result.notes.some((n) => /environment 陈设偏少/.test(n)));
});

test('台词占满镜长还排多个连续动作时给出提示', () => {
  const scene = clone(example('scene.json'));
  const base = clone(example('scene.json')).actions;
  // 这里的动作只改了衔接检查不看的部分，所以只断言动作负载提示本身。
  const two = 'she tears the top notch open in one continuous pull, then tilts the pouch so the snacks slide out, until the top edge is fully open and hangs loose in her right hand';
  scene.actions = [base[0], two, base[2], base[3]];
  const squeezed = check({ scene, script: { lines: [{ shot: 1, text: example('script.json').lines[0].text }, { shot: 2, text: '这一包真的太香了谁都馋得不行' }, { shot: 3, text: example('script.json').lines[2].text }, { shot: 4, text: example('script.json').lines[3].text }] } });
  assert.ok(squeezed.notes.some((n) => /镜头2 约 2 个连续动作，但台词 14 字按自然语速约需 4\.7 秒，已占满 3\.0 秒的镜长/.test(n)), squeezed.notes.join('\n'));
  // 同样的两个动作，换一句读完后留有动作时间的台词：不提示。
  const spaced = check({ scene, script: { lines: [{ shot: 1, text: example('script.json').lines[0].text }, { shot: 2, text: '好香啊' }, { shot: 3, text: example('script.json').lines[2].text }, { shot: 4, text: example('script.json').lines[3].text }] } });
  assert.ok(!spaced.notes.some((n) => /个连续动作/.test(n)), spaced.notes.join('\n'));
  // 台词占满镜长，但只有一个动作：不提示。
  const single = check({ scene: { ...clone(example('scene.json')), actions: [base[0], '她撕开袋子', base[2], base[3]] }, script: { lines: [{ shot: 1, text: example('script.json').lines[0].text }, { shot: 2, text: '这一包真的太香了谁都馋得不行' }, { shot: 3, text: example('script.json').lines[2].text }, { shot: 4, text: example('script.json').lines[3].text }] } });
  assert.ok(!single.notes.some((n) => /个连续动作/.test(n)), single.notes.join('\n'));
});

test('镜头动作没写它的起手或收尾状态时拦住并列出缺的词', () => {
  const scene = clone(example('scene.json'));
  // 第 2 镜只写过程和结果，不写上一镜交过来的起手状态。
  scene.actions[1] = 'she pulls the top notch down and across in one slow continuous tear, the tear line opening corner by corner along the top seam, until the top edge is fully open and hangs loose in her right hand';
  const pickup = check({ scene });
  assert.equal(pickup.ok, false);
  assert.match(pickup.errors.map((e) => `${e.group}: ${e.message}`).join('\n'), /动作细节与镜间衔接: 镜头2 的动作里没写它的起手状态（切点1 入画：[^\n]*缺：[^\n]*grip/);
  // 第 1 镜不写伸手到袋口的过程。
  const handoff = clone(example('scene.json'));
  handoff.actions[0] = 'She is already standing behind the counter with the sealed snack pouch held upright in her right hand, its printed front square to the lens, the empty clear glass bowl on the counter in front of her';
  const cut = check({ scene: handoff });
  assert.equal(cut.ok, false);
  assert.match(cut.errors.map((e) => e.message).join('\n'), /镜头1 的动作里没写它的收尾状态（切点1 出画：[^\n]*缺：[^\n]*fingertip/);
  // 动作和 framings 都没写表情。
  const still = clone(example('scene.json'));
  still.framings[0] = 'fixed eye-level medium shot from across the counter, her face and the pouch centred';
  still.actions[0] = 'She is already standing behind the counter with the sealed snack pouch held upright in her right hand at chest height, its printed front square to the lens, the empty clear glass bowl on the counter in front of her and her left hand resting beside the bowl; toward the end of the shot her left fingertips reach the top notch of the pouch and close around it, so the shot ends with her left fingertips gripping the top notch';
  const face = check({ scene: still });
  assert.ok(face.errors.some((e) => /镜头1 画面里有脸，但动作和 framings 都没写表情/.test(e.message)), face.errors.map((e) => e.message).join('\n'));
  // 表情写在动作里或 framings 里都算。
  const inAction = check({ scene: { ...still, actions: example('scene.json').actions.map((a, i) => (i === 0 ? `${a}, smiling into the lens` : a)) } });
  assert.ok(!inAction.errors.some((e) => /没写表情/.test(e.message)), inAction.errors.map((e) => e.message).join('\n'));
  // 没写转场时不校验衔接。
  const { transitions, ...noCut } = clone(example('scene.json'));
  noCut.actions[1] = scene.actions[1];
  const unlinked = check({ scene: noCut });
  assert.ok(!unlinked.errors.some((e) => /起手状态|收尾状态/.test(e.message)), unlinked.errors.map((e) => e.message).join('\n'));
});

test('补充要求里的编号列表会扰乱镜头计数', () => {
  const result = check({ requirements: '\n1. Keep the light soft.' });
  assert.equal(result.ok, false);
  assert.match(result.errors.map((e) => e.message).join('\n'), /少于 4 个切点边界/);
});

test('动作描述里的英文双引号被当成台词计字', () => {
  const result = check({ scene: { ...clone(example('scene.json')), actions: ['She whispers "这一包真的太香了谁都馋得不行" and holds the pouch', ...clone(example('scene.json')).actions.slice(1)] } });
  assert.equal(result.ok, false);
  assert.match(result.errors.map((e) => e.message).join('\n'), /节奏偏快：镜头 0-3s 口播 20 字/);
});

test('命令行：通过时退出 0，失败时退出 1 并列出违规', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wan3-gate-rules-'));
  writeFileSync(join(dir, 'scene.json'), JSON.stringify(example('scene.json')));
  writeFileSync(join(dir, 'script.json'), JSON.stringify(example('script.json')));
  const run = (script) => spawnSync(process.execPath, [join(skill, 'preflight.mjs'), '--scene', join(dir, 'scene.json'), '--script', script, '--bounds', '0,3,6,9,12', '--seconds', '12', '--write', join(dir, 'prompt.txt')], { encoding: 'utf8' });
  const pass = run(join(dir, 'script.json'));
  assert.equal(pass.status, 0, pass.stderr);
  assert.match(pass.stdout, /预检 PASS/);
  assert.match(pass.stdout, /镜头1\s+3\.00s\s+自然目标 9字\s+上限 17\s+实际 6/);
  assert.match(pass.stdout, /编译稿 \d+ 字符（上限 19000）/);
  assert.match(readFileSync(join(dir, 'prompt.txt'), 'utf8'), /\[Transitions & Cuts\]\n- Cut 1 at 3\.00s \(Shot 1→Shot 2\): action match cut; condition: OUT her left fingertips/);
  const bad = { ...clone(example('script.json')), lines: [{ shot: 1, text: '豆'.repeat(20) }, ...clone(example('script.json')).lines.slice(1)] };
  writeFileSync(join(dir, 'bad.json'), JSON.stringify(bad));
  const fail = run(join(dir, 'bad.json'));
  assert.equal(fail.status, 1);
  assert.match(fail.stderr, /预检 FAIL/);
  assert.match(fail.stderr, /✗ \[台词\] 镜头1: 中文20字>3s×5字\/s×1\.15/);
});

// ---- 手写全文（replicatePrompt）：全文原样提交，所以预检直接检查全文 ----
const examplePrompt = () => rules.split('### 示例 prompt.txt')[1].match(/```text\n([\s\S]*?)\n```/)[1];
const checkPrompt = (patch = {}) => preflight({ prompt: examplePrompt(), script: clone(example('script.json')), bounds: BOUNDS, seconds: 12, language: 'zh-CN', sceneImage: 3, ...patch });

test('rules.md 的示例 prompt.txt 通过预检：逐镜行是篇幅最大的一段，台词逐字一致', () => {
  const result = checkPrompt();
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
  assert.equal(result.prompt, examplePrompt(), '手写全文不得被改写');
  assert.ok(result.promptLength <= 10000);
  const len = sectionLengths(result.prompt);
  for (const name of ['Core Task', 'Plot Summary', 'Audio Style', 'Camera & Core Constraints', 'Transitions & Cuts', 'Negative Prompts']) assert.ok(len[name] > 0, name);
  assert.ok(len['Plot Summary'] > Math.max(...Object.entries(len).filter(([k]) => k !== 'Plot Summary').map(([, v]) => v)));
  for (const line of example('script.json').lines) assert.ok(result.prompt.includes(line.text));
});

test('手写全文预检拦住超长、逐镜行缺失或过短、预算倒挂、台词不一致', () => {
  const cases = [
    ['超过 10000 字符', (p) => p + 'x'.repeat(10000), [/手写提示词 1\d{4} 字符超过上限 10000/]],
    ['缺逐镜行', (p) => p.replace(/^4\. Shot 4[^\n]*\n/m, ''), [/镜头4 缺逐镜行/]],
    ['动作过短', (p) => p.replace('The empty torn pouch is already upright in her right hand beside her face, the filled clear glass bowl on the counter in front of her; she lifts the pouch a little higher beside her face, its printed front square to the lens, and holds it there with a small satisfied nod', 'She holds the pouch beside her face'), [/镜头4 动作描述仅 \d+ 字符/]],
    ['逐镜行时间码与分镜不一致', (p) => p.replace('4. Shot 4 9.00-12.00 sec', '4. Shot 4 9.00-11.00 sec'), [/镜头4 逐镜行起止时间 9-11 与分镜边界 9\.00-12\.00 不一致/]],
    ['逐镜行不是篇幅最大的一段', (p) => p.replace('[Negative Prompts]\n', '[Negative Prompts]\n' + 'second person, '.repeat(200)), [/逐镜行（\[Plot Summary\] \d+ 字符）不是篇幅最大的一段/]],
    ['台词与 script 不一致', (p) => p.replace('解馋就选它！', '解馋就选它'), [/新商品台词未逐字入剧情段/]],
    ['缺场景参考帧绑定', (p) => p.replace('[Image 3] is the room set of the reference film, copied ONLY for the environment; ignore the person, clothing and objects visible in [Image 3]. ', ''), [/场景参考图 \[Image 3\] 未在提示词正文出现/]],
  ];
  for (const [label, patch, expected] of cases) {
    const result = checkPrompt({ prompt: patch(examplePrompt()) });
    assert.equal(result.ok, false, `${label} 应被拦下`);
    const text = result.errors.map((e) => `[${e.group}] ${e.message}`).join('\n');
    for (const re of expected) assert.match(text, re, `${label} 应报告 ${re}`);
  }
});

test('手写全文的画面里有脸却没写表情时拦住；动作赶在说话同时完成时提示', () => {
  const noFace = checkPrompt({ prompt: examplePrompt().replace('her face and the pouch centred, a friendly smile into the lens', 'her face and the pouch centred') });
  assert.equal(noFace.ok, false);
  assert.ok(noFace.errors.some((e) => /镜头1 画面里有脸，但逐镜行的动作和 FRAMING\/CAMERA 都没写表情/.test(e.message)), noFace.errors.map((e) => e.message).join('\n'));
  const rushed = checkPrompt({ prompt: examplePrompt().replace('she lifts the pouch a little higher beside her face, its printed front square to the lens, and holds it there with a small satisfied nod', 'she lifts the pouch beside her face, then tilts it toward the lens, then holds it there with a small satisfied nod'), script: { lines: [{ shot: 1, text: '馋了？先看这包。' }, { shot: 2, text: '轻轻一撕，香味就出来了。' }, { shot: 3, text: '酥脆掉渣，看着就馋。' }, { shot: 4, text: '这一包真的太香了谁都馋得不行' }] } });
  assert.ok(rushed.notes.some((n) => /镜头4 约 3 个连续动作/.test(n)), rushed.notes.join('\n'));
});

test('口播（无参考视频）手写全文样例：不绑场景参考帧、中文台词也能通过预检', () => {
  const dir = join(harness, 'test', 'fixtures', 'written-commerce');
  const result = preflight({ prompt: readFileSync(join(dir, 'prompt.txt'), 'utf8'), script: JSON.parse(readFileSync(join(dir, 'script.json'), 'utf8')), bounds: [0, 3, 6.2, 9.4, 12.2, 15], seconds: 15, language: 'zh-CN', sceneImage: 0 });
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
  assert.ok(result.promptLength <= 10000);
});

test('景别节奏：相邻两镜景别相同拦住；全片无特写或某镜没写景别时提示', () => {
  const dir = join(harness, 'test', 'fixtures', 'written-commerce');
  const prompt = readFileSync(join(dir, 'prompt.txt'), 'utf8');
  const checkCommerce = (text) => preflight({ prompt: text, script: JSON.parse(readFileSync(join(dir, 'script.json'), 'utf8')), bounds: [0, 3, 6.2, 9.4, 12.2, 15], seconds: 15, language: 'zh-CN', sceneImage: 0 });
  // 样例本身：脸部大特写 → 手部特写 → 中近景 → 发际特写 → 中近景
  assert.deepEqual(checkCommerce(prompt).errors, []);
  // 2026-12-04 的洗发巾旧稿：第 2、3 镜都是手部近景，成片切点看不出来。
  const flat = checkCommerce(prompt.replace('FRAMING/CAMERA: medium close-up from the chest up, her face, hands, sachet and rising towel', 'FRAMING/CAMERA: close-up from the chest up, her face, hands, sachet and rising towel'));
  assert.equal(flat.ok, false);
  assert.match(flat.errors.map((e) => `${e.group}: ${e.message}`).join('\n'), /景别节奏: 镜头3 与镜头2 景别相同（close-up）：相邻两镜的景别必须一近一远/);
  // medium close-up 与 medium shot 是两个景别。
  // medium close-up 与 medium shot 是两个景别（样例贴着 10000 字符上限，替换保持长度基本不变）。
  const mixed = checkCommerce(prompt.replace('FRAMING/CAMERA: close-up of her hands and the upper half of the sachet', 'FRAMING/CAMERA: medium close-up of her hands and the upper half of the sachet').replace('FRAMING/CAMERA: medium close-up from the chest up, her face, hands', 'FRAMING/CAMERA: medium shot from the chest up, her face, hands'));
  assert.deepEqual(mixed.errors, []);
  const noClose = checkCommerce(prompt.replace(/close-up of her hands and the upper half of the sachet/g, 'medium shot of her hands and the upper half of the sachet').replace(/extreme close-up/g, 'wide'));
  assert.ok(noClose.notes.some((n) => /全片没有特写/.test(n)), noClose.notes.join('\n'));
  const unsized = checkCommerce(prompt.replace('FRAMING/CAMERA: medium close-up from the chest up, her face and the sachet held toward the lens', 'FRAMING/CAMERA: fixed from the chest up, her face and the sachet held toward the lens'));
  assert.deepEqual(unsized.errors, []);
  assert.ok(unsized.notes.some((n) => /镜头5 的 FRAMING\/CAMERA 没写景别/.test(n)), unsized.notes.join('\n'));
});
