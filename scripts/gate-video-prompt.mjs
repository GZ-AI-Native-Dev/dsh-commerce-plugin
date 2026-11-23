#!/usr/bin/env node
// 视频提示词闸门：提交任何视频生成任务前必须通过本脚本校验，纯本地文本检查，不发起任何 API 请求。
// 用法: node scripts/gate-video-prompt.mjs <prompt文件> [--strict]
//   --strict  要求四段结构（核心任务/剧情概要/音频风格/镜头与核心约束），用于 wan3 口播广告类任务。
// 校验规则来自两个 skill：
//   /root/.config/opencode/skills/wan3-pe/SKILL.md          （五段结构、参数分离、口播位置）
//   /root/.config/opencode/skills/ai-transition-prompts/    （多分镜必须有转场与切点设计）
// 失败时输出违规清单并以非零码退出；修复方式是重新应用对应 skill，禁止绕过闸门。
import { readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const file = args.find(a => !a.startsWith('--')) || 'test6/prompt.txt';

let text;
try { text = await readFile(file, 'utf8'); } catch { console.error(`[gate] 提示词文件不存在: ${file}`); process.exit(2); }

const errors = [];
const has = s => text.includes(s);
const section = name => {
  const start = text.indexOf(`[${name}]`);
  if (start < 0) return null;
  const rest = text.slice(start + name.length + 2);
  const m = rest.search(/\n\[[^\]]+\]/);
  return m < 0 ? rest : rest.slice(0, m);
};

// ---- wan3-pe：结构 ----
if (!has('[核心任务]')) errors.push('缺少 [核心任务] 段');
if (!has('[剧情概要]')) errors.push('缺少 [剧情概要] 段');
if (strict && !has('[音频风格]')) errors.push('strict: 缺少 [音频风格] 段');
if (strict && !has('[镜头与核心约束]')) errors.push('strict: 缺少 [镜头与核心约束] 段');
if (has('[负面提示]') && !/-?(用户要求排除|显式排除)/.test(text)) errors.push('[负面提示] 仅在用户显式要求排除内容时输出，请确认来源');

// ---- wan3-pe 约束7：参数分离（时长/画幅/分辨率不进正文）----
const paramHits = [];
for (const re of [/\b\d{1,3}\s*秒(?!隙|级|代|拍|杀|速|回|放)\b/g, /\b16:9\b/g, /\b9:16\b/g, /\b21:9\b/g, /\b4:3\b/g, /\b3:4\b/g, /\b1:1\b/g, /\b1080P\b/gi, /\b720P\b/gi, /\b480P\b/gi, /\b\d+\s*(fps|帧\/秒)\b/gi]) {
  for (const m of text.matchAll(re)) paramHits.push(m[0]);
}
// [剧情概要] 内的分镜时间戳是创作内容，允许保留；其他位置出现即违规
const plot = section('剧情概要') || '';
for (const hit of new Set(paramHits)) {
  const outsidePlot = text.split(hit).length - 1 > plot.split(hit).length - 1;
  if (outsidePlot) errors.push(`API 参数「${hit}」出现在正文（wan3-pe 约束7：时长/画幅/分辨率只作 API 参数，不进正文）`);
}

// ---- wan3-pe：口播必须落在 [剧情概要] 并标注说话人 ----
if (text.includes('旁白')) {
  const inPlot = (plot.match(/旁白/g) || []).length;
  const total = (text.match(/旁白/g) || []).length;
  if (inPlot < total) errors.push('口播/旁白未放入 [剧情概要] 对应节点（须标注说话人与语言）');
  if (!/中国(语|男|女)|英文|日|韩/.test(plot)) errors.push('[剧情概要] 的口播未标注语言');
}

// ---- wan3-pe：分镜时间戳须以「分镜N xx-xx秒」开头 ----
const nodes = (plot.match(/^\s*\d+\..*$/gm) || []);
const timestamped = nodes.filter(n => /\d+\s*[-~—]\s*\d+\s*秒/.test(n));
if (timestamped.length && timestamped.length < nodes.length) {
  errors.push(`分镜时间戳不完整：${nodes.length} 个节点中仅 ${timestamped.length} 个带「xx-xx秒」，wan3-pe 要求统一以「分镜N xx-xx秒」开头`);
}
if (timestamped.length && !timestamped.every(n => /分镜\s*\d+/.test(n))) {
  errors.push('带时间戳的节点须以「分镜N xx-xx秒」开头（当前为「N. xx-xx秒」）');
}

// ---- ai-transition-prompts：多分镜必须有 [转场与切点] 设计 ----
if (nodes.length >= 2) {
  const tr = section('转场与切点');
  if (!tr) {
    errors.push(`多分镜（${nodes.length} 个节点）必须经 ai-transition-prompts skill 设计转场，输出 [转场与切点] 段`);
  } else {
    const boundaries = nodes.length - 1;
    const lines = tr.split('\n').filter(l => l.trim()).length;
    if (lines < boundaries) errors.push(`[转场与切点] 只有 ${lines} 行有效内容，少于 ${boundaries} 个切点边界，须逐边界写明连接方式与切点条件`);
    if (!/(匹配|遮挡|甩镜|视线|声音|J-cut|L-cut|黑场|硬切|干净切换)/.test(tr)) errors.push('[转场与切点] 未写明转场类型（图形/动作匹配、视线、遮挡、甩镜、声音衔接等），禁止只写「丝滑、电影级」');
  }
}

if (errors.length) {
  console.error(`[gate] FAIL（${file}）`);
  for (const e of errors) console.error('  ✗ ' + e);
  console.error('修复方式：重新应用对应 skill 生成提示词，禁止绕过闸门提交。');
  process.exit(1);
}
console.log(`[gate] PASS（${file}${strict ? ', strict' : ''}）`);
