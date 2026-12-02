#!/usr/bin/env node
// 视频提示词闸门：提交任何视频生成任务前必须通过本脚本校验，纯本地文本检查，不发起任何 API 请求。
// 用法: node scripts/gate-video-prompt.mjs <prompt文件> [--strict] [--reference-images] [--confirm-file <path>] [--reference-video] [--scene-image <N>]
//
// 模型感知设计（保证任何模型都能稳定运行）：
//   模型无关（任何视频模型都生效，来自 ai-transition-prompts skill 与业务规则）：
//     - 多分镜（≥2 个镜头节点）必须有转场设计：独立 [转场与切点] 段，或逐镜内联转场标记，
//       逐边界写明转场类型与切点条件；禁止只写「丝滑、电影级运镜」
//     - 精修图片模式（--reference-images）必须有客户确认文件
//   reference_video 复刻（提示词含 [Video 1] 时自动启用，或显式 --reference-video；规则23）：
//     - 不得残留 v1 类指令：删开箱包装/道具、把原片动作改写成商品用法、镜头表压过原片动作、旧版宣传锁
//     - 镜头动作里的佩戴/使用类动作必须在显式源动作拓扑里有依据
//   wan3 专属（仅 --strict，来自 wan3-pe skill，owner wan3.0，五段为英文段名，兼容中文旧段名）：
//     - 五段结构 [Core Task]/[Plot Summary]/[Audio Style]/[Camera & Core Constraints]
//       （兼容 [核心任务]/[剧情概要]/[音频风格]/[镜头与核心约束]）
//     - 参数分离（画幅/分辨率/总时长不进正文；[Plot Summary] 内分镜时间戳为创作内容，允许保留）
//     - 口播必须落在剧情段并标注说话人+语言
//     - 分镜节点时间戳统一「分镜N xx-xx秒」或「Shot N xx-xx sec/(00:00-00:04)」
// 失败时输出违规清单并以非零码退出；修复方式是重新应用对应 skill，禁止绕过闸门。
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const singlePerson = args.includes('--single-person');
const lipsync = args.includes('--lipsync');
const wan3pe = args.includes('--wan3pe');
const refVideo = args.includes('--reference-video');
const needConfirm = args.includes('--reference-images');
let confirmFile = null;
{
  const i = args.indexOf('--confirm-file');
  if (i >= 0 && args[i + 1]) confirmFile = args[i + 1];
}
// --scene-image <N>：显式声明第 N 张参考图是 ffmpeg 抽出的场景帧（规则26），该槽位必须有「仅环境」绑定与忽略人物物品句
const sceneImageArg = Number(args[args.indexOf('--scene-image') + 1]) || null;
const file = args.find((a, i) => !a.startsWith('--') && a !== confirmFile && a !== String(sceneImageArg) && args[i - 1] !== '--scene-image') || 'test6/prompt.txt';

let text;
try { text = await readFile(file, 'utf8'); } catch { console.error(`[gate] 提示词文件不存在: ${file}`); process.exit(2); }

const errors = [];
const has = s => text.includes(s);
// 单人任务硬断言（2026-11-24 教训：分屏参考被复刻成同人双panel，画面出现两个人形，违反用户单人约束）
// 否定表述（NO split-screen / 负面段清单）不算违规：先剔除负面段与否定短语再检测
const spText = text.split(/\[Negative Prompts\]|负面提示/i)[0].replace(/no\s+(split[- ]screen|diptych|two panels|both panels)|禁止分屏|不要分屏/gi, '');
if (singlePerson && /split[- ]screen|diptych|two panels|both panels|two vertical panels|分屏|双\s*panel|左右两\s*panel/i.test(spText)) {
  errors.push('单人任务（--single-person）禁止分屏/diptych/双panel 等多人形构图（同一人复制进两个 panel 也算两个人形）；参考为分屏/多人时须降级为单人整幅，只复刻环境/光线/动作节奏');
}
// 段名取第一个存在的变体（英文规范段名优先，兼容中文旧段名）
const section = (...names) => {
  for (const name of names) {
    const start = text.indexOf(`[${name}]`);
    if (start < 0) continue;
    const rest = text.slice(start + name.length + 2);
    const m = rest.search(/\n\[[^\]]+\]/);
    return m < 0 ? rest : rest.slice(0, m);
  }
  return null;
};
const hasSection = (...names) => names.some(n => text.includes(`[${n}]`));
// 镜头节点（模型无关，全篇扫描，不依赖五段结构）：
// 信号1 编号列表项（N. xxx）；信号2 「分镜N」标记（按去重后的编号计数，避免转场段里的引用被重复计入）。
const numberedNodes = text.match(/^\s*\d+[.、]\s+.+$/gm) || [];
const fenjingNums = [...new Set((text.match(/分镜\s*(\d+)/g) || []).map(s => s.match(/\d+/)[0]))];
const nodes = numberedNodes;
const shotCount = Math.max(numberedNodes.length, fenjingNums.length);

// ============ 模型无关：客户确认硬闸门（AGENTS.md 规则4）============
if (needConfirm) {
  const path = confirmFile || file.replace(/[^/]*$/, 'customer-confirm.txt');
  try {
    const c = await readFile(path, 'utf8');
    if (!c.trim()) throw new Error('空文件');
  } catch {
    console.error(`[gate] FAIL（${file}）`);
    console.error('  ✗ 精修图片模式：缺少客户确认文件 ' + path);
    console.error('    精修后准备作为 wan3 输入参考图的图片，必须先交客户确认（在该文件记录确认），才能进行视频生成。');
    process.exit(1);
  }
}

// ============ 模型无关：多分镜必须有转场设计（ai-transition-prompts）============
if (shotCount >= 2) {
  const boundaries = shotCount - 1;
  const typeRe = /(匹配|遮挡|甩镜|视线|声音|J-cut|L-cut|黑场|硬切|干净切换|motivated|match|occlusion|whip|gaze|blackout|hard\s?cut)/i;
  const tr = section('转场与切点', 'Transitions & Cuts', 'Transitions');
  if (tr) {
    // 独立转场段：须逐边界写明（≥ 切点数行）且写明转场类型
    const lines = tr.split('\n').filter(l => l.trim()).length;
    if (lines < boundaries) errors.push(`[转场与切点] 只有 ${lines} 行有效内容，少于 ${boundaries} 个切点边界，须逐边界写明连接方式与切点条件`);
    if (!typeRe.test(tr)) errors.push('[转场与切点] 未写明转场类型（图形/动作匹配、视线、遮挡、甩镜、声音衔接、动机切、黑场、硬切等），禁止只写「丝滑、电影级」');
  } else {
    // 内联转场设计：逐镜头写明转场（Opening/接镜 标记或逐镜转场描述），数量须覆盖全部切点边界
    const inline = text.match(/Opening\s*\([^)]+\)|接镜[：:]|进入[：:]/g) || [];
    if (inline.length < boundaries) {
      errors.push(`多分镜（${shotCount} 个节点）必须有转场设计：输出 [转场与切点] 段或逐镜内联转场标记（现仅 ${inline.length} 处，需 ${boundaries} 个切点），且须写明转场类型与切点条件，禁止只写「丝滑、电影级运镜」`);
    } else if (!typeRe.test(text)) {
      errors.push('转场描述未写明转场类型（匹配/视线/遮挡/甩镜/声音 J-cut·L-cut/动机切/黑场/硬切等），禁止只写「丝滑、电影级」');
    }
  }
}

// ============ wan3 专属（仅 --strict，wan3-pe）============
if (strict) {
  if (!hasSection('Core Task', '核心任务')) errors.push('缺少 [Core Task] 段');
  if (!hasSection('Plot Summary', '剧情概要')) errors.push('缺少 [Plot Summary] 段');
  if (!hasSection('Audio Style', '音频风格')) errors.push('strict: 缺少 [Audio Style] 段');
  if (!hasSection('Camera & Core Constraints', '镜头与核心约束')) errors.push('strict: 缺少 [Camera & Core Constraints] 段');
  if (hasSection('Negative Prompts', '负面提示')) {
    const neg = section('Negative Prompts', '负面提示') || '';
    if (!neg.trim()) errors.push('[Negative Prompts] 段存在但为空，负向项须为非空清单且可追溯到排除要求');
  }

  // 约束：参数分离——画幅/分辨率任何位置都不进正文；总时长只允许以分镜时间戳形式出现在剧情段
  const plot = section('Plot Summary', '剧情概要') || '';
  for (const re of [/\b16:9\b/g, /\b9:16\b/g, /\b21:9\b/g, /\b4:3\b/g, /\b3:4\b/g, /\b1:1\b/g, /\b1080P\b/gi, /\b720P\b/gi, /\b480P\b/gi, /\b\d+\s*(fps|帧\/秒)\b/gi]) {
    for (const m of text.matchAll(re)) errors.push(`API 参数「${m[0]}」出现在正文（画幅/分辨率只作 API 参数，不进任何正文段落）`);
  }
  // Only bare integer durations are API parameters. Do not misread the fractional
  // tail in "0.5 seconds" or a decimal shot timestamp such as "5.00s" as "5 seconds".
  for (const re of [/(?<![\d.])\d{1,3}(?!\.\d)\s*(秒|sec(?:onds)?)\b/g]) {
    for (const m of text.matchAll(re)) {
      const hit = m[0];
      const outsidePlot = text.split(hit).length - 1 > plot.split(hit).length - 1;
      if (outsidePlot) errors.push(`API 参数「${hit}」出现在剧情段之外（总时长只作 API 参数；分镜时间戳只允许在剧情段内）`);
    }
  }

  // 口播必须落在剧情段并标注说话人+语言（「无口播/无旁白/No dialogue or voiceover」等否定句不触发）
  const noVoice = /无(口播|旁白)|no\s+(dialogue\s+or\s+)?(voiceover|narration)|not\s+(voicing|speaking)/i.test(text);
  if (!noVoice && (text.includes('旁白') || /voiceover|narration/i.test(text))) {
    const inPlot = (plot.match(/旁白/g) || []).length + (plot.match(/voiceover|narration/gi) || []).length;
    const total = (text.match(/旁白/g) || []).length + (text.match(/voiceover|narration/gi) || []).length;
    if (inPlot < total) errors.push('口播/旁白未放入剧情段对应节点（须标注说话人与语言）');
    if (!/中国(语|男|女)|英文|日|韩|中文|泰语|泰文|越南语|印尼语|马来语|Mandarin|English|日本語|한국어|Thai|Vietnamese|Indonesian|Malay/.test(plot)) errors.push('剧情段的口播未标注语言');
  }

  // 分镜时间戳须统一「分镜N xx-xx秒」或「Shot N xx-xx sec/(00:00-00:04)」开头
  const isTimestamped = n => /(\d+\s*[-~—]\s*\d+\s*秒)|(\d{1,2}:\d{2}\s*[-~—]\s*\d{1,2}:\d{2})|(\d+\s*[-~—]\s*\d+\s*sec)/.test(n);
  const timestamped = nodes.filter(isTimestamped);
  if (timestamped.length && timestamped.length < nodes.length) {
    errors.push(`分镜时间戳不完整：${nodes.length} 个节点中仅 ${timestamped.length} 个带时间戳，要求统一以「分镜N xx-xx秒」或「Shot N xx-xx sec」开头`);
  }
  if (timestamped.length && !timestamped.every(n => /分镜\s*\d+|Shot\s*\d+/i.test(n))) {
    errors.push('带时间戳的节点须以「分镜N」或「Shot N」开头（当前为无编号时间戳）');
  }
}

// wan3-pe skill 约束闸（2026-11-25 审计：生产路径曾跳过 skill 优化调用）：素材绑定须带采用范围、人物/商品分离绑定、风格/物理条款、五段+台词+转场（复用 strict 检查）
if (wan3pe) {
  const core = section('Core Task', '核心任务') || '';
  const imgs = (core.match(/Image \d/g) || []).length;
  if (imgs < 2) errors.push('wan3-pe: [Core Task] 素材绑定不足（须人物/商品各自单独绑定）');
  if (!/(face|hair|identity|appearance)[^.]{0,80}(only|ONLY|lock|referenc)|(only|ONLY)[^.]{0,40}(face|hair)/i.test(core)) errors.push('wan3-pe: 人物绑定缺采用范围（face/hair identity only 等）');
  if (!/(product|structure|material|color|dial|bezel|bracelet)/i.test(core)) errors.push('wan3-pe: 商品绑定缺采用范围（结构/材质/颜色等）');
  if (!/Hasselblad medium-format/.test(text)) errors.push('wan3-pe: 缺哈苏写实风格条款（规则14）');
  if (!/hinge pivot|physics/i.test(text)) errors.push('wan3-pe: 缺动作物理条款（规则14）');
}
// v1 教训闸（2026-11-26 腕表复刻：删包装 + 开箱改写成戴表 → 切点瞬移）：与插件/根管线同一个 lintSourceActionTopology
if (refVideo || /\[Video \d+\]/.test(text)) {
  try {
    // 源码布局在 scripts/，打包后随插件位于 runtime/（同级上层即 replicate-live.mjs）
    const candidates = ['../clipforge/integrations/deepseek-harness/replicate-live.mjs', '../replicate-live.mjs'];
    const target = candidates.find(rel => existsSync(fileURLToPath(new URL(rel, import.meta.url))));
    if (!target) throw new Error('replicate-live.mjs not found next to the gate script');
    const { lintSourceActionTopology } = await import(new URL(target, import.meta.url));
    errors.push(...lintSourceActionTopology(text));
  } catch (e) {
    errors.push(`动作拓扑闸无法加载（replicate-live.mjs）：${e.message}；加载失败视同 FAIL，不得提交`);
  }
}
// ============ 复刻/口播整片：禁止无中生有的开场走位与场景陈设（2026-11-30 教训）============
// 参考片首帧就是终帧构图；模型却自行加了「走入/建置广角再推近」，与参考片不符。
// 判定只针对 replicate/motion 整片提示词（UGC product-promotion + Shot 1 + [Image N]）。
const isReplicateFilm = /UGC product-promotion/i.test(text) && /\[Image \d+\]/.test(text) && /Shot\s*1\s+\d/.test(text);
if (isReplicateFilm) {
  const bodyOnly = text.split(/\[Negative Prompts\]|负面提示/i)[0];
  // 只检查肯定性描述：含否定词的句子先剔除，避免把「no walk-in」误判成走位
  const positive = bodyOnly
    .split(/(?<=[.。;；])\s+|\n+/)
    .filter((s) => !/\b(no|not|never|without|does not|do not|cannot|must not)\b|禁止|不得|不要/i.test(s))
    .join(' ');
  if (/(^|[^a-z])(walks? (in|into)|walked in|steps? (in|into)|stepped in|enters? the (frame|shot)|entered the frame|approaches? the (counter|mirror|vanity)|establishing (wide )?shot)([^a-z]|$)/i.test(positive)) {
    errors.push('复刻整片禁止无中生有的开场：不得写走入/步入/入画/走向台面/建置广角，参考片没有的走位/建置不得强加');
  }
  const anchor = /(film opens with|opens directly on|no added opening|already standing|already in frame|already at (her|his) mark|already in place at the counter)/i.test(bodyOnly);
  const noMove = /(no|never|without)[^.]{0,60}(walk|step|enter|approach|establishing|push[- ]?in|pull[- ]?back)/i.test(bodyOnly);
  const camFixed = /camera[^.]{0,80}(does not move|never moves|stays? fixed|is fixed|fixed distance)/i.test(bodyOnly);
  if (!anchor) errors.push('复刻整片须写明开场直接按镜头表/参考片开拍、无新增开场（no added opening / already in frame），否则模型会自行加建置开场');
  if (!noMove) errors.push('复刻整片须写明禁止走入/步入/建置/推拉（no walk-in, no establishing, no push-in/pull-back）');
  if (!camFixed) errors.push('复刻整片须写明机位固定（camera does not move / fixed distance）');
  // 场景参考图槽位：显式 --scene-image N，或正文中出现且未绑定人物/商品/服装的 [Image 3+]（规则26）
  const mentions = [...new Set([...bodyOnly.matchAll(/\[Image ([2-9])\]/g)].map((m) => Number(m[1])))];
  const roleBound = (n) => new RegExp(`\\[Image ${n}\\][^.\\n]{0,120}(product|presenter|outfit|tote|bag|worn by|multi-view sheet)`, 'i').test(bodyOnly) || new RegExp(`(product|outfit|presenter|character)[^.\\n]{0,80}\\[Image ${n}\\]`, 'i').test(bodyOnly);
  const sceneSlots = mentions.filter((n) => n === sceneImageArg || (n >= 3 && !roleBound(n)));
  for (const n of sceneSlots) {
    const bound = new RegExp(`\\[Image ${n}\\][^.\\n]{0,160}(set|scene|room|bathroom|environment|场景|房间|环境)`, 'i').test(bodyOnly);
    const ignore = new RegExp(`(ignore|never copy|not (a )?(person|product)|忽略|不得复制)[^.\\n]{0,100}(person|people|model|object|product|人物|物品)`, 'i').test(bodyOnly);
    if (!bound) errors.push(`场景参考图须显式绑定为环境（[Image ${n}] 是场景/房间/环境，只复制房间）`);
    if (!ignore) errors.push(`场景参考图绑定须写明忽略其中的人物与物品（ignore the person and objects in [Image ${n}]）`);
  }
}
// 口型硬断言（2026-11-24 教训：静音生成+后期混 TTS 口播，口型必然对不上）
if (lipsync) {
  if (/generate silent|model stays silent|post-production voiceover|生成静音|混参考原声|后期混.*口播|later mixes/i.test(text)) {
    errors.push('--lipsync: 出镜口播必须模型 audio:true 原生生成对口型对白（剧情段逐字台词绑定说话人）；禁止静音生成+后期混 TTS/参考原声');
  }
  const plotL = section('Plot Summary', '剧情概要') || '';
  if (!/(says?|speaks?)\b[^"\n]{0,40}[:：]\s*["“]|说\s*[:：]\s*["“]|道\s*[:：]\s*["“]/.test(plotL)) {
    errors.push('--lipsync: 剧情段须有绑定说话人的逐字台词（says: "…" / 说："…"）');
  }
}
// 口播密度 vs 镜头时长（节奏偏快教训）：中文≤5字/s、英文≤2.8词/s，容差1.15
{
  const plotP = section('Plot Summary', '剧情概要') || '';
  const shotEnds = new Map([...plotP.matchAll(/Shot\s*(\d+)\s*(\d+(?:\.\d+)?)\s*[-~—]\s*(\d+(?:\.\d+)?)\s*sec/gi)].map(m => [Number(m[1]), Number(m[3])]));
  for (const n of plotP.split(/\n(?=\d+\.\s)/)) {
    const tm = n.match(/Shot\s*\d+\s*(\d+(?:\.\d+)?)\s*[-~—]\s*(\d+(?:\.\d+)?)\s*sec|分镜\s*\d+\s*(\d+(?:\.\d+)?)\s*[-~—]\s*(\d+(?:\.\d+)?)\s*秒/);
    if (!tm) continue;
    const a = Number(tm[1] ?? tm[3]), b = Number(tm[2] ?? tm[4]);
    const through = n.match(/complete utterance continues naturally through Shot\s*(\d+)/i);
    // 新版复刻提示词给逐句绝对收声时间，优先按该真实语音窗计算密度；
    // 旧版 through Shot 仅作向后兼容。阈值不变，避免把跨切点完整句误测成首镜塞词。
    const explicitFinish = n.match(/finish it no later than\s*(\d+(?:\.\d+)?)\s*sec/i);
    const effectiveEnd = explicitFinish ? Number(explicitFinish[1]) : through && shotEnds.has(Number(through[1])) ? shotEnds.get(Number(through[1])) : b;
    const ds = effectiveEnd - a;
    if (ds <= 0) continue;
    const quotes = [...n.matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1]).join('');
    if (!quotes) continue;
    const zh = (quotes.match(/[一-鿿]/g) || []).length;
    if (zh > quotes.length * 0.3) {
      if (zh > ds * 5 * 1.15) errors.push(`节奏偏快：镜头 ${a}-${b}s 口播 ${zh} 字 > ${ds}s×5字/s×1.15，须加长镜头或拆句`);
    } else {
      const w = quotes.split(/\s+/).filter(Boolean).length;
      if (w > ds * 2.8 * 1.15) errors.push(`节奏偏快：镜头 ${a}-${b}s 口播 ${w} 词 > ${ds}s×2.8词/s×1.15，须加长镜头或拆句`);
    }
  }
}

if (errors.length) {
  console.error(`[gate] FAIL（${file}${strict ? ', strict/wan3' : ''}）`);
  for (const e of errors) console.error('  ✗ ' + e);
  console.error('修复方式：重新应用对应 skill 生成提示词，禁止绕过闸门提交。');
  process.exit(1);
}
console.log(`[gate] PASS（${file}${strict ? ', strict/wan3' : ''}）`);
