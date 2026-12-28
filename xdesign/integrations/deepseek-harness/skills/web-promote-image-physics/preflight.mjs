#!/usr/bin/env node
// web promote 生图提示词的物理逻辑预检：纯本地、不调用任何模型、不计费。
// 用法:
//   node preflight.mjs --prompt prompt.txt --device desktop-web --orientation front [--source screenshot|original] [--negative neg.txt] [--brief brief.json] [--max-chars 200] [--json]
//   node preflight.mjs --text "Front-facing laptop, straight-on ..." [--device ...] [--orientation ...] [--source ...]
//   --prompt -  从 stdin 读取；--device 缺省读 brief.deviceContext，再缺省 desktop-web；--orientation 缺省 front。
//   --source 缺省 screenshot（需绑定目标网页截图）；original 表示无网站截图的原创插画，不强制 [Image 1]。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEVICES = ['desktop-web', 'remote-phone-control', 'mobile-app'];
export const ORIENTATIONS = ['front', 'angled'];
export const SOURCES = ['screenshot', 'original'];
export const DEFAULT_MAX_CHARS = 200;

const NEG = /\b(?:no|not|never|without|avoid|avoiding|forbid|forbidden|exclude|excluding|don'?t|doesn'?t|didn'?t|must not|should not|cannot|can'?t|nor|zero)\b|不要|不得|禁止|避免|不能|不可|不含|没有|无需|无须|并非|不是|不(?=[\u4e00-\u9fff])/i;
const DEVICE_WORD = /\b(?:device|laptop|notebook|monitor|desktop|computer|browser|window|screen|display|bezel|keyboard|hinge|stand|smartphone|phone|mobile|tablet|mock-?up|mockup)\b|设备|机身|电脑|笔记本|显示器|屏幕|浏览器|手机|键盘|边框|支架|转轴/i;

const ANGLE_RE = /\b(?:angled|tilted|tilting|tilt|diagonal|diagonally|three-quarter|3\/4|keystone|keystoned|oblique|slanted|skewed|isometric|top-down|overhead|bird'?s-eye|side view|angled view)\b|倾斜|斜放|斜着|斜角|斜侧|侧面|对角|俯视|俯拍|四分之三/gi;
const TILT_RE = /\b(?:angled|tilted|tilting|tilt|diagonal|diagonally|three-quarter|3\/4|keystone|keystoned|oblique|slanted|skewed|perspective|isometric|top-down|overhead|bird'?s-eye|side view|angled view)\b|倾斜|斜放|斜着|斜角|斜侧|侧面|对角|透视|俯视|俯拍|四分之三/gi;
const FRONT_RE = /\b(?:straight-on|front-facing|front facing|front view|front-on|front-on view|face-on|parallel to the camera|orthographic|square to the camera|directly from the front|viewed from the front|head-on)\b|正面|正视|平视|正对镜头|与镜头平行|正交/gi;
const FRONT_UI_RE = /\b(?:upright|front-facing|front facing|rectified|flat screen-aligned|screen-aligned layer|never perspective-stretch)\b|正向|正面|平直|校正|不随设备倾斜/gi;
const ALIGN_RE = /\b(?:horizontal|vertically?|level|rectangular|square corners?|right[- ]angle|parallel edges?)\b|水平|垂直|平直|矩形|四边/gi;
const CONSISTENT_RE = /\b(?:screen plane|same perspective|share(?:s|d)? (?:the )?(?:same )?(?:perspective|vanishing)|same vanishing point|consistent perspective|in the plane of the (?:screen|display)|follows the (?:screen|device) (?:plane|angle|perspective)|match(?:es)? the (?:screen|device) (?:plane|angle|perspective)|perspective of the screen|screen and bezel share|keystone consistent)\b|屏幕平面|同一透视|同一消失点|透视一致|随屏幕(?:平面|透视|角度)|与屏幕(?:同|一致)(?:透视|角度)/i;
const PROPORTION_RE = /\b(?:proportions?|proportional|aspect ratio|native ratio|native aspect|full[- ]viewport|edge to edge|fill(?:s|ing)? the (?:device )?screen|uniform(?:ly)? scal(?:e|ed)|undistorted|real viewport|native layout)\b|比例|等比|铺满|全视口|视口|不失真|原始布局|原始比例/gi;
const BAD_SCALE_RE = /\b(?:stretched|stretching|stretch|squashed|squashing|squash|widened|widening|shortened|shortening|anisotropic(?:ally)?|non-uniform|zoom(?:ed|ing)? into (?:a )?partial|oversized UI|miniature screenshot|tiny floating|floating mini screenshot)\b|拉伸|压扁|非等比|局部放大|悬浮小图|迷你截图/gi;
const FLOATING_RE = /\b(?:floating|floats?|levitat(?:e|es|ing|ion)|hovering|hover)\b|漂浮|悬浮|悬空/gi;
const IMPOSSIBLE_RE = /\b(?:morphing|morphs?|melting|melts?|penetrat(?:e|es|ing|ion)|defying gravity|defies gravity|teleport(?:s|ing|ed)?|warping|warps?|curved screen|bent screen|flexible screen|impossible geometry|non-euclidean)\b|变形|融化|穿透|瞬移|弯曲屏幕|非欧/gi;
const PHONE_RE = /\b(?:smartphone|smart phone|phone|iphone|android phone|mobile phone|mobile device|handset)\b|手机/gi;
const DESKTOP_RE = /\b(?:laptop|desktop|monitor|computer|browser window|browser|webpage|website)\b|电脑|笔记本|显示器|浏览器|网页/gi;
const SCREEN_RE = /\b(?:screen|display|laptop|monitor|computer|smartphone|phone|tablet|browser window|webpage|website|interface|ui|mock-?up|mockup)\b|屏幕|电脑|笔记本|手机|界面|网页|页面/gi;
const REFERENCE_RE = /\b(?:screenshot|reference image|target webpage|webpage|website|live page)\b|\[Image\s*\d+\]|截图|网页|页面|参考图/gi;
const CONTACT_RE = /\b(?:contact shadows?|resting on|rests on|supported by|sits on|set on|standing on)\b|接触阴影|承托|放置在|放在/i;
const NEGATIVE_IN_POSITIVE = /\b(?:no|never|without|do not|don'?t|avoid)\b|不要|不得|禁止|避免/gi;
const LEGACY_BLOCK_RE = /Screen-content rule|Screen-proportion rule|SCREEN_CONTENT_RULE|SCREEN_PROPORTION_RULE|\[Core Task\]|\[Plot Summary\]|\[Camera & Core Constraints\]/i;

function clauseBefore(source, start) {
  const from = Math.max(0, start - 240);
  const before = source.slice(from, start);
  let cut = -1;
  for (let i = before.length - 1; i >= 0; i -= 1) {
    if ('.;,，\n!?。；！？'.includes(before[i])) { cut = i; break; }
  }
  const lower = before.toLowerCase();
  for (const sep of [' but ', ' 但是', ' 但']) {
    const idx = lower.lastIndexOf(sep);
    if (idx > cut) cut = idx;
  }
  return before.slice(cut + 1);
}

export function findMentions(text, re, guard) {
  const source = String(text ?? '');
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const rx = new RegExp(re.source, flags);
  const out = [];
  for (const m of source.matchAll(rx)) {
    if (!m[0]) continue;
    const start = m.index;
    const end = start + m[0].length;
    if (guard && !guard({ source, start, end, match: m[0] })) continue;
    if (NEG.test(clauseBefore(source, start))) continue;
    out.push({ text: m[0], index: start });
  }
  return out;
}

function nearDevice(source, start, end, distance = 80) {
  return DEVICE_WORD.test(source.slice(Math.max(0, start - distance), Math.min(source.length, end + distance)));
}

function tiltMentionRelevant({ source, start, end, match }) {
  if (nearDevice(source, start, end, 80)) return true;
  if (/^perspective/i.test(match)) {
    const ctx = source.slice(Math.max(0, start - 80), Math.min(source.length, end + 80));
    return /\b(?:vary|varies|varied|various|varying|own|dynamic|dramatic|creative|freedom|layout|arbitrary|different)\b|视角|透视变化/i.test(ctx);
  }
  return false;
}

const norm = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

export function checkWebPromoteImagePrompt({
  prompt = '',
  negative = '',
  device = '',
  orientation = 'front',
  source = 'screenshot',
  brief = null,
  maxChars = DEFAULT_MAX_CHARS,
} = {}) {
  const text = String(prompt ?? '').replace(/\r/g, '');
  const errors = [];
  const notes = [];
  const addError = (group, code, message) => {
    if (!errors.some((e) => e.code === code && e.message === message)) errors.push({ group, code, message });
  };
  const addNote = (group, code, message) => {
    if (!notes.some((n) => n.code === code && n.message === message)) notes.push({ group, code, message });
  };

  const briefDevice = brief && typeof brief === 'object' ? String(brief.deviceContext || '') : '';
  const resolvedDevice = device || briefDevice || 'desktop-web';
  const resolvedOrientation = orientation || 'front';
  const resolvedSource = source || 'screenshot';
  if (!DEVICES.includes(resolvedDevice)) addError('设备语境', 'device-invalid', `device 须为 ${DEVICES.join(' / ')}，实得 ${resolvedDevice}`);
  if (!ORIENTATIONS.includes(resolvedOrientation)) addError('物理逻辑/朝向', 'orientation-invalid', `orientation 须为 ${ORIENTATIONS.join(' / ')}，实得 ${resolvedOrientation}`);
  if (!SOURCES.includes(resolvedSource)) addError('文案', 'source-invalid', `source 须为 ${SOURCES.join(' / ')}，实得 ${resolvedSource}`);
  const limit = Number.isFinite(Number(maxChars)) && Number(maxChars) > 0 ? Number(maxChars) : DEFAULT_MAX_CHARS;

  if (!text.trim()) {
    addError('提示词结构', 'prompt-empty', '提示词为空');
    return { ok: false, errors, notes, stats: { chars: 0, words: 0, device: resolvedDevice, orientation: resolvedOrientation, source: resolvedSource, maxChars: limit } };
  }

  const tiltMentionsAll = findMentions(text, TILT_RE);
  const tiltMentionsRelevant = findMentions(text, TILT_RE, tiltMentionRelevant);
  const frontViewMentions = findMentions(text, FRONT_RE);
  const frontUiMentions = findMentions(text, FRONT_UI_RE).filter((m) => nearDevice(text, m.index, m.index + m.text.length, 120) || /screen|ui|interface|webpage|page|display|页面|界面|屏幕/i.test(text.slice(Math.max(0, m.index - 60), m.index + m.text.length + 60)));
  const alignMentions = findMentions(text, ALIGN_RE);

  // 1. 物理逻辑/朝向
  if (resolvedOrientation === 'front') {
    if (tiltMentionsRelevant.length) {
      const tokens = [...new Set(tiltMentionsRelevant.map((m) => m.text.toLowerCase()))].join(', ');
      addError('物理逻辑/朝向', 'orientation-tilt', `front 模式出现会让设备/画面斜放的词：${tokens}；正面模式禁止倾斜/斜放/透视（除非改为 --orientation angled 并自洽描述屏幕透视）`);
    }
    if (tiltMentionsRelevant.length && frontUiMentions.length) {
      addError('物理逻辑/朝向', 'orientation-conflict', '同一提示词既要求设备/画面斜放或透视，又要求屏幕/页面正向平直；斜机身与正面平直页面在真实光学中不能同时成立，改用正面设备、让屏幕随屏幕透视，或后期合成');
    }
    if (!frontViewMentions.length) {
      addError('物理逻辑/朝向', 'orientation-missing-front', 'front 模式缺少显式正面机位约束：请写明 straight-on / front-facing / parallel to the camera（正面平视/正对镜头）');
    }
    if (!alignMentions.length) {
      addError('物理逻辑/朝向', 'orientation-missing-level', 'front 模式缺少水平/垂直/矩形对齐约束：请写明 level horizontal edges and vertical edges（四边水平垂直、规整矩形）');
    }
  } else if (resolvedOrientation === 'angled') {
    if (frontViewMentions.length || frontUiMentions.length) {
      addError('物理逻辑/朝向', 'angled-front-flat-ui', 'angled 模式下不能要求屏幕/页面正面平直（upright / front-facing / rectified）；屏幕内容必须跟随屏幕平面透视。斜机身+正面平直页面只能用后期单应矩阵合成');
    }
    if (!findMentions(text, CONSISTENT_RE).length) {
      addError('物理逻辑/朝向', 'angled-missing-consistency', 'angled 模式缺少透视一致性约束：请写明 screen plane / same perspective / share vanishing points（屏幕、边框、键盘与 UI 共用同一透视）');
    }
    if (!findMentions(text, ANGLE_RE).length) addNote('物理逻辑/朝向', 'angled-no-angle', '指定 angled 但提示词没有写设备斜放角度（angled / tilted / three-quarter）');
    if (frontUiMentions.length) {
      addError('物理逻辑/朝向', 'orientation-conflict', '同一提示词既要求设备斜放又要求屏幕/页面正向平直；改用屏幕随屏幕平面透视，或后期合成');
    }
  }

  // 艺术方向字段可保留，但不得与正面模式冲突
  if (brief && typeof brief === 'object') {
    const fields = [];
    const collect = (obj, prefix = '') => {
      if (!obj || typeof obj !== 'object') return;
      for (const key of ['styleNotes', 'concept', 'composition', 'lighting', 'keyVisual', 'styleName', 'visualStyle', 'typography', 'deviceRationale', 'valueRationale']) {
        if (typeof obj[key] === 'string' && obj[key].trim()) fields.push([`${prefix}${key}`, obj[key]]);
      }
    };
    collect(brief);
    if (Array.isArray(brief.artDirections)) brief.artDirections.forEach((d, i) => collect(d, `artDirections[${i}].`));
    if (brief.direction) collect(brief.direction, 'direction.');
    const tilts = [];
    for (const [name, fieldText] of fields) {
      const hits = findMentions(fieldText, TILT_RE, (ctx) => (/^perspective/i.test(ctx.match) ? tiltMentionRelevant(ctx) : true));
      if (hits.length) tilts.push(`${name}: ${[...new Set(hits.map((h) => h.text.toLowerCase()))].join(', ')}`);
    }
    if (tilts.length) {
      if (resolvedOrientation === 'front') addError('物理逻辑/朝向', 'brief-artdirection-tilt', `艺术方向字段含倾斜/透视词：${tilts.join('；')}。艺术方向可保留，但 front 模式必须改成正面构图（或切 angled 并自洽描述透视）`);
      else addNote('物理逻辑/朝向', 'brief-artdirection-angle', `艺术方向字段含倾斜/透视词，angled 模式下需确保屏幕随屏幕平面透视：${tilts.join('；')}`);
    }
    const headline = brief.headline
      || brief.direction?.headline
      || (Array.isArray(brief.artDirections) && brief.artDirections[0]?.headline)
      || (Array.isArray(brief.headlines) && brief.headlines[0])
      || '';
    if (headline && !norm(text).includes(norm(headline))) {
      addError('文案', 'copy-headline-missing', `brief 的 headline「${headline}」未逐字出现在提示词中`);
    }
  }

  // 2. 屏幕比例
  const screenMentions = findMentions(text, SCREEN_RE);
  if (screenMentions.length) {
    if (!findMentions(text, PROPORTION_RE).length) {
      addError('屏幕比例', 'screen-proportion-missing', '画面含屏幕/设备，但缺少 UI 原始比例与全视口约束：请写明 native aspect ratio / uniform scale / edge to edge（原始比例、等比、铺满）');
    }
    const badScale = findMentions(text, BAD_SCALE_RE);
    if (badScale.length) {
      const tokens = [...new Set(badScale.map((m) => m.text.toLowerCase()))].join(', ');
      addError('屏幕比例', 'screen-distortion', `提示词正向要求拉伸/压扁/局部放大/悬浮小图：${tokens}`);
    }
  }

  // 3. 设备语境
  const phoneMentions = findMentions(text, PHONE_RE);
  const desktopMentions = findMentions(text, DESKTOP_RE);
  if (resolvedDevice === 'desktop-web') {
    if (phoneMentions.length) addError('设备语境', 'device-phone-forbidden', 'desktop-web 模式不能出现手机/手机壳/移动设备元素');
    if (!desktopMentions.length) addNote('设备语境', 'device-desktop-missing', 'desktop-web 模式未写展示网页的桌面设备或浏览器窗口');
  } else if (resolvedDevice === 'remote-phone-control') {
    if (!phoneMentions.length) addError('设备语境', 'device-phone-missing', 'remote-phone-control 模式必须出现手机作为远程控制终端');
    if (!desktopMentions.length) addError('设备语境', 'device-desktop-missing', 'remote-phone-control 模式必须出现后方电脑/桌面屏幕');
  } else if (resolvedDevice === 'mobile-app') {
    if (!phoneMentions.length) addError('设备语境', 'device-phone-missing', 'mobile-app 模式必须以手机为视觉主体');
    if (desktopMentions.length) addNote('设备语境', 'device-desktop-distraction', 'mobile-app 模式正向提到了电脑/桌面设备，确认不会喧宾夺主');
  }

  // 4. 物理逻辑/物体
  const floats = findMentions(text, FLOATING_RE);
  if (floats.length) {
    const tokens = [...new Set(floats.map((m) => m.text.toLowerCase()))].join(', ');
    addError('物理逻辑/物体', 'physics-floating', `提示词正向要求漂浮/悬浮（${tokens}）：物体必须有承托与接触阴影，不得漂浮`);
  }
  const impossible = findMentions(text, IMPOSSIBLE_RE);
  if (impossible.length) {
    const tokens = [...new Set(impossible.map((m) => m.text.toLowerCase()))].join(', ');
    addError('物理逻辑/物体', 'physics-impossible', `提示词正向要求变形/穿透/弯曲屏幕等非物理效果：${tokens}`);
  }
  if (screenMentions.length && /desk|table|props?|objects?|keyboard|桌面|道具|键盘/i.test(text) && !CONTACT_RE.test(text) && !/no props|无道具/i.test(text)) {
    addNote('物理逻辑/物体', 'physics-contact-missing', '含桌面/道具/键盘但未写承托或接触阴影，易出现漂浮；可补充 resting on desk, contact shadow');
  }

  // 5. 来源绑定（原创插画模式不要求网站截图输入）
  if (resolvedSource === 'screenshot' && !findMentions(text, REFERENCE_RE).length) {
    addError('文案', 'reference-missing', '缺少目标网页截图/页面作为界面来源：请写明 [Image 1] / screenshot / reference image；无截图原创插画请用 --source original');
  }

  // 6. 提示词结构与长度
  const chars = text.trim().length;
  const words = (text.trim().match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*|[\u4e00-\u9fff]/g) || []).length;
  if (chars > limit) {
    addError('提示词结构', 'prompt-too-long', `提示词 ${chars} 字符超过上限 ${limit}：web promote 生图提示词独立简短，目标 ≤${DEFAULT_MAX_CHARS} 字，不要拼接视频/其他模式长规则`);
  } else if (chars > Math.min(160, Math.floor(limit * 0.85))) {
    addNote('提示词结构', 'prompt-long', `提示词 ${chars} 字符接近上限 ${limit}，可继续压缩风格词与重复约束`);
  }
  if (LEGACY_BLOCK_RE.test(text)) {
    addError('提示词结构', 'prompt-not-independent', '检测到视频模式长规则块或五段式标题：web promote 生图提示词必须独立重写，不拼接其他模式的规则');
  }
  const clauses = text.split(/[.\n;!?。；！？]/).map((s) => s.trim()).filter((s) => s.length >= 40);
  const counts = new Map();
  for (const clause of clauses) counts.set(clause.toLowerCase(), (counts.get(clause.toLowerCase()) || 0) + 1);
  const dupes = [...counts.entries()].filter(([, n]) => n > 1).map(([c]) => c.slice(0, 60));
  if (dupes.length) addNote('提示词结构', 'prompt-duplicate', `存在重复长句：${dupes.join('；')}`);
  const negCount = (text.match(NEGATIVE_IN_POSITIVE) || []).length;
  if (negCount >= 4) addNote('提示词结构', 'prompt-negatives', `正向提示词含 ${negCount} 处否定条款：若模型支持 negative_prompt，优先把排除项移过去；正向只写要什么`);
  if (/\b(?:Dribbble|Behance|showcase piece|portfolio piece)\b/i.test(text)) {
    addNote('提示词结构', 'prompt-showcase-cliche', 'Dribbble/Behance/showcase 类词容易诱导 3/4 斜放 mockup；front 模式建议删掉');
  }
  if (negative && LEGACY_BLOCK_RE.test(negative)) addNote('提示词结构', 'negative-legacy-block', 'negative 提示词里也出现了长规则块，建议只保留简短排除词');

  return { ok: errors.length === 0, errors, notes, stats: { chars, words, device: resolvedDevice, orientation: resolvedOrientation, source: resolvedSource, maxChars: limit } };
}

export const preflight = checkWebPromoteImagePrompt;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const next = argv[i + 1];
    if (key === '--json') args.json = true;
    else if (key === '--prompt' || key === '--text' || key === '--negative' || key === '--device' || key === '--orientation' || key === '--source' || key === '--brief' || key === '--max-chars') {
      if (next === undefined) throw new Error(`参数 ${key} 缺值`);
      args[key.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = next;
      i += 1;
    } else throw new Error(`未知参数: ${key}`);
  }
  return args;
}

function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (error) {
    console.error(String(error.message || error));
    process.exit(2);
  }
  const readInput = (value) => (value === '-' ? readFileSync(0, 'utf8') : readFileSync(value, 'utf8'));
  try {
    const prompt = args.text !== undefined ? args.text : args.prompt !== undefined ? readInput(args.prompt) : '';
    if (!String(prompt).trim()) {
      console.error('缺少 --prompt <file> / --prompt - / --text <文本>');
      process.exit(2);
    }
    const negative = args.negative ? readInput(args.negative) : '';
    const brief = args.brief ? JSON.parse(readInput(args.brief)) : null;
    const result = checkWebPromoteImagePrompt({
      prompt,
      negative,
      device: args.device || '',
      orientation: args.orientation || 'front',
      source: args.source || 'screenshot',
      brief,
      maxChars: args.maxChars !== undefined ? Number(args.maxChars) : DEFAULT_MAX_CHARS,
    });
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const { chars, words, device, orientation, source, maxChars } = result.stats;
      console.log(`Web promote 图片提示词物理逻辑预检 ${result.ok ? 'PASS' : 'FAIL'}`);
      console.log(`字符: ${chars} / ${maxChars}（词数 ${words}）；设备语境: ${device}；屏幕朝向: ${orientation}；来源: ${source}`);
      if (result.errors.length) {
        console.log('错误:');
        for (const e of result.errors) console.log(`  ✗ [${e.group}] ${e.message}`);
      }
      if (result.notes.length) {
        console.log('提示:');
        for (const n of result.notes) console.log(`  ⚠ [${n.group}] ${n.message}`);
      }
      if (!result.errors.length && !result.notes.length) console.log('无');
    }
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    console.error(`预检失败：${String(error?.message || error).slice(0, 300)}`);
    process.exit(2);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
