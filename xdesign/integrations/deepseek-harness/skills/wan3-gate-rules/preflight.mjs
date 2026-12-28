#!/usr/bin/env node
// 手写复刻稿（motion 路径）的本地预检：不调用任何模型、不建任务，把建任务后才会执行的确定性闸门提前跑一遍。
// 现有闸门只在任务内部、多次模型调用之后才执行（每轮试错约两分钟并消耗模型调用），所以补这一支。
// 用法一（推荐，replicatePrompt：自己写好的五段式提示词全文，插件原样提交，不编译不优化）:
//   node preflight.mjs --prompt prompt.txt --script script.json --bounds 0,3,5.4
//        (--reference 原片.mp4 | --seconds 15.07) [--language en-US] [--no-scene-image | --scene-image 3]
// 用法二（旧的编译路径，replicateScene：插件按手写场景表编译，提示词会超过 10000 字符，不再推荐）:
//   node preflight.mjs --scene scene.json --script script.json --bounds 0,2.1,4.4
//        (--reference 原片.mp4 | --seconds 15.07) [--language zh-CN] [--product-name 商品名] [--presenter 描述]
//        [--outfit 服装描述] [--requirements 补充要求] [--no-scene-image | --scene-image 3] [--write 编译稿.txt]
// 覆盖: 分镜边界、手写台词两道闸 + 提示词全部 lint + 运行时 gate-video-prompt；旧路径另覆盖手写场景、转场方案两道闸。
// 不覆盖: 旧路径的 wan3-pe 优化器（模型重排，丢条款时代码自动回灌）与台词评审模型。
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeEngine } from '../../engine.mjs';
import { GENERIC_PHYSICS, WAN3_PROMPT_LEAN_LIMIT, actionLinkErrors, buildSingleGenPrompt, contentWords, densityCheck, lintReplicateAudioIsolation, lintSingleGenPrompt, normalizeTransitionPrompt, transitionPlanErrors, transitionPromptPlan, wan3PromptLengthErrors, writtenPromptErrors, writtenPromptRows } from '../../replicate-live.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// 源码布局：仓库根 scripts/gate-video-prompt.mjs；插件布局：包内 runtime/gate-video-prompt.mjs
export const gateScript = ['../../../../../scripts/gate-video-prompt.mjs', '../../runtime/gate-video-prompt.mjs'].map((rel) => resolve(here, rel)).find((p) => existsSync(p));
const NATURAL = { zh: 3, en: 2 };

const parseTexts = (script, count) => Array.isArray(script)
  ? script.map((x) => String(x ?? '').trim())
  : script && Array.isArray(script.lines)
    ? Array.from({ length: count }, (_, i) => String(script.lines.find((x) => Number(x?.shot) === i + 1)?.text ?? '').trim())
    : null;

// C12 动作负载：台词按时长有预算，动作没有。台词占满镜长时还排着多个连续动作，模型只能跳过过程直接摆结果
// （2026-12-04 面膜第 2 镜：3.2 秒里说完 7 个词，还要撕开、倒出、放袋）。只提示，不拦。
// 只按显式衔接词数（then / , and / ; and / before / after），逗号后直接换动词的写法数不到，所以动作数是下限。
const ACTION_LINKS = /\bthen\b|[;,]\s*and\b|\bbefore\b|\bafter\b|然后|接着|；/g;
const MIN_ACTION_SEC = 0.5;
const FACE_IN_FRAME = /face|head|\beyes?\b|selfie|chest|waist|shoulder|profile|portrait|脸|胸|腰|肩/i;
const EXPRESSION = /smil|grin|laugh|\beyes?\b(?!-level)|\bbrows?\b|forehead|wrinkle|gaz|glanc|expression|emotion|nods?\b|blink|delight|excit|surpris|focus|relax|proud|confident|playful|satisf|looking|looks|look(s|ed)? (at|up|down|into|to)|pout|frown|smirk|笑|眼|眉|表情|情绪|视线|目光|点头/i;

export function actionLoadNotes({ actions, texts, bounds, language = 'zh-CN' }) {
  const zh = /^zh/i.test(language);
  const rate = zh ? NATURAL.zh : NATURAL.en;
  const count = (text) => (zh ? (text.match(/[\u4e00-\u9fff]/g) || []).length : text.split(/\s+/).filter(Boolean).length);
  const unit = zh ? '字' : '词';
  const notes = [];
  (actions || []).forEach((action, i) => {
    const text = String(texts?.[i] ?? '').trim();
    if (!text) return;
    const beats = 1 + (String(action).match(ACTION_LINKS) || []).length;
    if (beats < 2) return;
    const dur = bounds[i + 1] - bounds[i];
    const used = count(text);
    const speech = used / rate;
    // 台词读完后不足 MIN_ACTION_SEC：后一个动作只能与台词同时或被跳过。阈值来自单次案例，只提示。
    if (dur - speech >= MIN_ACTION_SEC) return;
    notes.push(`镜头${i + 1} 约 ${beats} 个连续动作，但${speech > dur ? `台词 ${used} ${unit}按自然语速约需 ${speech.toFixed(1)} 秒，已占满 ${dur.toFixed(1)} 秒的镜长` : `台词后只剩 ${(dur - speech).toFixed(1)} 秒`}：后一个动作只能赶在说话的同时完成，模型多半跳过过程直接摆出结果——拆成两镜，或减少动作`);
  });
  return notes;
}

// 手写全文里各段的字符数：预算大头应在 [Plot Summary] 的逐镜行
export function sectionLengths(prompt) {
  return Object.fromEntries([...String(prompt || '').matchAll(/\[([^\]\n]+)\]([\s\S]*?)(?=\n\[[^\]\n]+\]|$)/g)].map((m) => [m[1], m[2].trim().length]));
}
// 景别节奏：相邻两镜景别相同时，切点在成片里几乎看不出来，整片像同一机位的一组静止画面
// （2026-12-04 洗发巾中文口播：中景→手部近景→手部近景→中近景→中景）。
// medium close-up 要排在 close-up 前判，否则被当成 close-up；medium shot 与 medium close-up 算两个景别。
const SHOT_SIZES = [['extreme', /extreme close-up|macro/i], ['medium close-up', /medium close-up/i], ['medium shot', /medium shot|waist-up|three-quarter/i], ['close-up', /close-up|close shot/i], ['wide', /wide|full[- ]body|full shot/i]];
const shotSize = (framing) => (SHOT_SIZES.find(([, re]) => re.test(framing)) || [null])[0];

export function shotScaleErrors(rows) {
  const errors = [], notes = [];
  const sizes = rows.map((r) => (r.missing ? null : shotSize(String(r.framing || ''))));
  rows.forEach((r, i) => { if (!r.missing && !sizes[i]) notes.push(`镜头${r.i} 的 FRAMING/CAMERA 没写景别（extreme close-up / close-up / medium close-up / medium shot / wide）`); });
  for (let i = 1; i < sizes.length; i++) if (sizes[i] && sizes[i] === sizes[i - 1]) errors.push(`镜头${rows[i].i} 与镜头${rows[i - 1].i} 景别相同（${sizes[i]}）：相邻两镜的景别必须一近一远，切点才看得出切换`);
  if (sizes.some(Boolean) && !sizes.some((s) => s === 'extreme' || s === 'close-up')) notes.push('全片没有特写（close-up 或更近）：至少给脸或商品一个占满画面的镜头');
  return { errors, notes };
}
const PROMPT_SECTIONS = ['Core Task', 'Plot Summary', 'Audio Style', 'Camera & Core Constraints', 'Transitions & Cuts', 'Negative Prompts'];

export function preflight({ scene, script, bounds, seconds, language = 'zh-CN', productName = '', presenter = '', outfit = '', requirements = '', sceneImage = 3, prompt: givenPrompt }) {
  const errors = [];
  const notes = [];
  const add = (group, list) => (Array.isArray(list) ? list : [list]).filter(Boolean).forEach((message) => { if (!errors.some((e) => e.message === message)) errors.push({ group, message }); });
  const zh = /^zh/i.test(language);
    const count = (text) => (zh ? (text.match(/[\u4e00-\u9fff]/g) || []).length : text.split(/\s+/).filter(Boolean).length);

  const n = (Array.isArray(bounds) ? bounds.length : 0) - 1;
  if (scene) add('分镜边界与场景', new NativeEngine({ runtime: async () => ({}) }).writtenSceneErrors(scene, bounds, seconds));
  if (n < 1) return { ok: false, errors, notes, budget: [], promptLength: 0 };

  const texts = givenPrompt || (scene && typeof scene === 'object') ? parseTexts(script, n) : null;
  const budget = [];
  if (!texts) add('台词', '台词须为逐镜字符串数组，或 {"lines":[{"shot":1,"text":"…"}]} 形式');
  else {
    if (texts.length !== n) add('台词', `须逐镜 ${n} 条台词（跨镜连读的延续镜给空串），实得 ${texts.length}`);
    texts.slice(0, n).forEach((text, i) => {
      const dur = bounds[i + 1] - bounds[i];
      const cap = Math.floor(dur * (zh ? 5 : 2.8) * 1.15);
      const used = text ? count(text) : 0;
      budget.push({ shot: i + 1, dur: Number(dur.toFixed(2)), target: Math.floor(dur * (zh ? NATURAL.zh : NATURAL.en)), cap, used, ok: Boolean(text) || (i > 0 && Boolean(texts[i - 1])) });
      if (text) {
        const d = densityCheck(text, dur, language);
        // 手写台词闸与整片提示词闸都按本镜自身时长算；延续到下一镜不增加预算。
        if (d) add('台词', `镜头${i + 1}: ${d}（只按本镜 ${dur.toFixed(2)} 秒算，延续到下一镜不增加预算）`);
        if (!zh && !/^[a-z]/i.test(text)) notes.push(`镜头${i + 1} 台词以非英文开头，语言与密度判定可能不一致`);
      } else if (i === 0 || !texts[i - 1]) add('台词', `镜头${i + 1} 空台词只能紧跟有台词的镜头`);
      else {
        // 空台词编译成「继续说上一句、嘴持续动」；上一句其实读得完时，模型只能自行填词。
        const prevDur = bounds[i] - bounds[i - 1];
        const prevUsed = count(texts[i - 1]);
        if (prevUsed <= prevDur * (zh ? NATURAL.zh : NATURAL.en)) add('台词', `镜头${i + 1} 空台词，但上一句 ${prevUsed} ${zh ? '字' : '词'}在上一镜 ${prevDur.toFixed(2)} 秒内读得完（自然 ${zh ? NATURAL.zh : NATURAL.en} ${zh ? '字' : '词'}/秒）；编译稿会要求继续说上一句，模型会自行填词——读得完的句子后面不要留空台词镜`);
      }
    });
  }

  const written = Array.isArray(scene?.transitions);
  let transitions;
  if (written) {
    add('转场方案', transitionPlanErrors(scene.transitions, bounds));
    transitions = transitionPromptPlan(scene.transitions);
  } else {
    // 没写转场时，建任务后由转场模型设计；这里用占位方案把其余检查跑完。
    transitions = transitionPromptPlan(bounds.slice(1, -1).map((at) => ({ at, type: 'clean hard cut', outgoing: 'placeholder outgoing action phase', incoming: 'placeholder incoming action phase', continuity: 'placeholder continuity anchor', condition: 'placeholder cut condition', dialogue: 'natural pause between sentences' })));
    if (!givenPrompt) notes.push('scene.transitions 未写：建任务后由转场模型设计（手写时先加载 ai-transition-prompts）');
  }
  if (scene && typeof scene === 'object') {
    if (typeof scene.environment === 'string' && scene.environment.split(/[,;；]/).map((x) => x.trim()).filter(Boolean).length < 5) notes.push('environment 陈设偏少（少于 5 项）：对照抽帧逐项写出可见陈设，不写帧里没有的东西');
    if (scene.outfit) notes.push('scene.outfit 不会被读取：服装走入参 outfitDescription');
    if (scene.camera) notes.push('scene.camera 不会被读取：机位约束由固定条款注入，逐镜机位写在 framings');
    notes.push(...actionLoadNotes({ actions: scene.actions, texts, bounds, language }));
    const link = actionLinkErrors({ actions: scene.actions, framings: scene.framings, transitions: written ? scene.transitions : undefined });
    add('动作细节与镜间衔接', link.errors);
    notes.push(...link.notes);
  }
  if (givenPrompt) {
    // 手写全文：动作负载、表情、预算都直接看 [Plot Summary] 的逐镜行
    const rows = writtenPromptRows(givenPrompt, Array.from({ length: n }, (_, i) => ({ i: i + 1 })));
    const actions = rows.map((r) => r.action || ''), framings = rows.map((r) => r.framing || '');
    notes.push(...actionLoadNotes({ actions, texts, bounds, language }));
    const scale = shotScaleErrors(rows);
    add('景别节奏', scale.errors);
    notes.push(...scale.notes);
    rows.forEach((r) => {
      if (!r.missing && FACE_IN_FRAME.test(r.framing) && !EXPRESSION.test(`${r.action} ${r.framing}`)) errors.push({ group: '动作细节与镜间衔接', message: `镜头${r.i} 画面里有脸，但逐镜行的动作和 FRAMING/CAMERA 都没写表情、情绪或视线` });
      if (String(r.framing || '').length > String(r.action || '').length) notes.push(`镜头${r.i} 画面描述（FRAMING/CAMERA）比动作描述还长：预算大头应给动作细节`);
    });
    for (let i = 1; i < rows.length; i++) {
      const own = contentWords(String(rows[i].action || '').slice(0, 200)), prev = contentWords(String(rows[i - 1].action || '').slice(-260));
      if (own.size && prev.size && [...prev].filter((w) => own.has(w)).length < 2) notes.push(`镜头${i + 1} 逐镜行的开头与上一镜的结尾没有共同的手或道具：确认起手状态接得上（上一镜收尾时手和道具在哪，本镜开头用同样的词）`);
    }
    const len = sectionLengths(givenPrompt), total = String(givenPrompt).length, fixed = total - (len['Plot Summary'] || 0) - (len['Transitions & Cuts'] || 0);
    if ((len['Plot Summary'] || 0) < Math.max(0, ...PROMPT_SECTIONS.filter((k) => k !== 'Plot Summary').map((k) => len[k] || 0))) errors.push({ group: '提示词预算', message: `逐镜行（[Plot Summary] ${len['Plot Summary'] || 0} 字符）不是篇幅最大的一段：动作细节必须占预算大头，压缩 ${PROMPT_SECTIONS.filter((k) => (len[k] || 0) > (len['Plot Summary'] || 0)).join(' / ')} 里的场景、材质形容词和排除清单` });
  }

  const outfitText = outfit || 'exactly the outfit worn by the target character in Image 1, locking every visible garment, colour, material and accessory; never copy clothing from the reference film';
  const shots = bounds.slice(0, -1).map((t, i) => ({ i: i + 1, t0: t, t1: bounds[i + 1], line: texts?.[i] || '', continuationOf: i, action: scene?.actions?.[i] || '', framing: scene?.framings?.[i] || '' }));
  let prompt = givenPrompt || buildSingleGenPrompt({ shots, language, product: { title: productName }, presenter, requirements, transitions, environment: scene?.environment, outfit: outfitText, physics: `${String(scene?.physics || '').trim()} ${GENERIC_PHYSICS}`.trim(), identityAnchors: scene?.identityAnchors, map: { person: 1, product: 2 }, sceneImage });
  if (!givenPrompt) prompt = normalizeTransitionPrompt(prompt);
  add('提示词长度', wan3PromptLengthErrors(prompt, givenPrompt ? WAN3_PROMPT_LEAN_LIMIT : undefined));
  add('手写提示词结构', givenPrompt ? writtenPromptErrors(prompt, shots) : []);
  add('整片提示词闸', lintSingleGenPrompt(prompt, { shots, language, environment: scene?.environment, outfit: outfitText, sceneImage, written: Boolean(givenPrompt) }));
  add('音频隔离闸', lintReplicateAudioIsolation({ prompt, lines: texts || [], media: Array.from({ length: sceneImage ? 3 : 2 }, () => ({ type: 'reference_image' })), refHasAudio: false, bgmPath: '' }).errs);

  if (gateScript) {
    const file = join(mkdtempSync(join(tmpdir(), 'wan3-gate-')), 'prompt.txt');
    writeFileSync(file, prompt);
    const run = spawnSync(process.execPath, [gateScript, file, '--strict', '--wan3pe', '--lipsync', '--single-person', ...(sceneImage ? ['--scene-image', String(sceneImage)] : [])], { encoding: 'utf8' });
    add('gate-video-prompt', `${run.stdout || ''}${run.stderr || ''}`.split('\n').filter((line) => line.includes('✗')).map((line) => line.replace(/^\s*✗\s*/, '')));
    if (run.status !== 0 && !`${run.stdout}${run.stderr}`.includes('✗')) add('gate-video-prompt', `闸门脚本异常退出（${run.status}）：${String(run.stderr).slice(0, 200)}`);
  } else add('gate-video-prompt', '找不到 gate-video-prompt.mjs（源码布局在 scripts/，插件布局在 runtime/）');
  return { ok: !errors.length, errors, notes, budget, promptLength: prompt.length, prompt };
}

const HELP = '用法:\n  node preflight.mjs --prompt prompt.txt --script script.json --bounds 0,3,5.4 (--reference 原片.mp4 | --seconds 15.07) [--language en-US] [--no-scene-image | --scene-image 3]\n  node preflight.mjs --scene scene.json --script script.json --bounds 0,2.1,4.4 (--reference 原片.mp4 | --seconds 15.07) [--language zh-CN] [--product-name 名] [--presenter 描述] [--outfit 描述] [--requirements 文本] [--no-scene-image | --scene-image 3] [--write 编译稿.txt]';
const flags = new Set(['--no-scene-image', '--help', '-h']);
const values = new Set(['--prompt', '--scene', '--script', '--bounds', '--reference', '--seconds', '--language', '--product-name', '--presenter', '--outfit', '--requirements', '--scene-image', '--write']);
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const key = process.argv[i];
  if (flags.has(key)) args[key.slice(2)] = true;
  else if (values.has(key) && process.argv[i + 1] !== undefined) args[key.slice(2)] = process.argv[++i];
  else { console.error(`未知或缺少取值的参数: ${key}\n${HELP}`); process.exit(2); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (args.help || !(args.prompt || args.scene) || !args.script || !args.bounds) { console.error(HELP); process.exit(2); }
  const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
  let seconds = Number(args.seconds);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    if (!args.reference) { console.error('须提供 --reference 原片.mp4 或 --seconds 参考片时长'); process.exit(2); }
    seconds = Number(JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', args.reference], { encoding: 'utf8' })).format?.duration);
  }
  const result = preflight({
    scene: args.scene ? readJson(args.scene) : undefined, prompt: args.prompt ? readFileSync(args.prompt, 'utf8') : undefined, script: readJson(args.script), seconds,
    bounds: String(args.bounds).split(',').map(Number),
    language: args.language || 'zh-CN', productName: args['product-name'] || '', presenter: args.presenter || '', outfit: args.outfit || '', requirements: args.requirements || '',
    sceneImage: args['no-scene-image'] ? 0 : Number(args['scene-image']) || 3,
  });
  const pad = (x, w) => String(x).padEnd(w) + ' ';
  console.log(`逐镜台词预算（${/^zh/i.test(args.language || 'zh-CN') ? '自然 3 字/秒，上限 5.75 字/秒' : '自然 2 词/秒，上限 3.22 词/秒'}，只按本镜时长算）`);
  for (const b of result.budget) console.log(`${pad(`镜头${b.shot}`, 7)}${pad(b.dur.toFixed(2) + 's', 9)}${pad(`自然目标 ${b.target}${/^zh/i.test(args.language || 'zh-CN') ? '字' : '词'}`, 14)}${pad(`上限 ${b.cap}`, 9)}${pad(`实际 ${b.used}`, 9)}${b.ok ? 'ok' : '空台词位置不合法'}`);
  if (args.prompt) {
    const len = sectionLengths(result.prompt);
    for (const k of PROMPT_SECTIONS) console.log(`${pad(k, 26)}${pad(String(len[k] ?? 0), 7)}${result.promptLength ? Math.round((len[k] || 0) / result.promptLength * 100) + '%' : ''}`);
  }
  console.log(`${args.prompt ? '手写提示词' : '编译稿'} ${result.promptLength} 字符（上限 ${args.prompt ? WAN3_PROMPT_LEAN_LIMIT : 19000}）`);
  for (const note of result.notes) console.log(`注意: ${note}`);
  if (args.write && result.prompt) writeFileSync(args.write, result.prompt);
  if (!result.ok) {
    console.error(`\n预检 FAIL（${result.errors.length} 处）`);
    for (const { group, message } of result.errors) console.error(`  ✗ [${group}] ${message}`);
    console.error('修复方式：按 rules.md 修改手写稿后重跑，不得删断言或绕过。');
    process.exit(1);
  }
  if (!args.prompt) console.log('注意: 编译路径的提示词会超过 10000 字符；提交请按 rules.md 的 P 节改写成手写全文，用 replicatePrompt 提交。');
  console.log('\n预检 PASS：确定性闸门全部通过，可以创建任务。');
}
