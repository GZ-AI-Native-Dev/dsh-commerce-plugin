#!/usr/bin/env node
// 视频提示词闸门：提交任何视频生成任务前必须通过本脚本校验，纯本地文本检查，不发起任何 API 请求。
// 用法: node scripts/gate-video-prompt.mjs <prompt文件> [--strict] [--reference-images] [--confirm-file <path>]
//
// 模型感知设计（保证任何模型都能稳定运行）：
//   模型无关（任何视频模型都生效，来自 ai-transition-prompts skill 与业务规则）：
//     - 多分镜（≥2 个镜头节点）必须有 [转场与切点] 段，逐边界写明转场类型与切点条件
//     - 精修图片模式（--reference-images）必须有客户确认文件
//   wan3 专属（仅 --strict，来自 wan3-pe skill，owner wan3.0）：
//     - 五段结构（核心任务/剧情概要/音频风格/镜头与核心约束）
//     - 参数分离（时长/画幅/分辨率不进正文）
//     - 口播必须落在 [剧情概要] 并标注说话人+语言
//     - 分镜节点统一「分镜N xx-xx秒」
// 失败时输出违规清单并以非零码退出；修复方式是重新应用对应 skill，禁止绕过闸门。
import { readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const needConfirm = args.includes('--reference-images');
let confirmFile = null;
{
  const i = args.indexOf('--confirm-file');
  if (i >= 0 && args[i + 1]) confirmFile = args[i + 1];
}
const file = args.find(a => !a.startsWith('--') && a !== confirmFile) || 'test6/prompt.txt';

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
// 镜头节点（模型无关，全篇扫描，不依赖五段结构）：
// 信号1 编号列表项（N. xxx）；信号2 「分镜N」标记（按去重后的编号计数，避免 [转场与切点] 里的引用被重复计入）。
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

// ============ 模型无关：多分镜必须有 [转场与切点] 设计（ai-transition-prompts）============
if (shotCount >= 2) {
  const tr = section('转场与切点');
  if (!tr) {
    errors.push(`多分镜（${shotCount} 个节点）必须经 ai-transition-prompts skill 设计转场，输出 [转场与切点] 段（任何视频模型通用）`);
  } else {
    const boundaries = shotCount - 1;
    const lines = tr.split('\n').filter(l => l.trim()).length;
    if (lines < boundaries) errors.push(`[转场与切点] 只有 ${lines} 行有效内容，少于 ${boundaries} 个切点边界，须逐边界写明连接方式与切点条件`);
    if (!/(匹配|遮挡|甩镜|视线|声音|J-cut|L-cut|黑场|硬切|干净切换)/.test(tr)) errors.push('[转场与切点] 未写明转场类型（图形/动作匹配、视线、遮挡、甩镜、声音衔接等），禁止只写「丝滑、电影级」');
  }
}

// ============ wan3 专属（仅 --strict，wan3-pe）============
if (strict) {
  if (!has('[核心任务]')) errors.push('缺少 [核心任务] 段');
  if (!has('[剧情概要]')) errors.push('缺少 [剧情概要] 段');
  if (!has('[音频风格]')) errors.push('strict: 缺少 [音频风格] 段');
  if (!has('[镜头与核心约束]')) errors.push('strict: 缺少 [镜头与核心约束] 段');
  if (has('[负面提示]') && !/(用户要求排除|显式排除)/.test(text)) errors.push('[负面提示] 仅在用户显式要求排除内容时输出，请确认来源');

  // 约束7：参数分离（时长/画幅/分辨率不进正文；[剧情概要] 内分镜时间戳为创作内容，允许保留）
  const plot = section('剧情概要') || '';
  for (const re of [/\b\d{1,3}\s*秒(?!隙|级|代|拍|杀|速|回|放)\b/g, /\b16:9\b/g, /\b9:16\b/g, /\b21:9\b/g, /\b4:3\b/g, /\b3:4\b/g, /\b1:1\b/g, /\b1080P\b/gi, /\b720P\b/gi, /\b480P\b/gi, /\b\d+\s*(fps|帧\/秒)\b/gi]) {
    for (const m of text.matchAll(re)) {
      const hit = m[0];
      const outsidePlot = text.split(hit).length - 1 > plot.split(hit).length - 1;
      if (outsidePlot) errors.push(`API 参数「${hit}」出现在正文（wan3-pe 约束7：时长/画幅/分辨率只作 API 参数，不进正文）`);
    }
  }

  // 口播必须落在 [剧情概要] 并标注说话人+语言
  if (text.includes('旁白')) {
    const inPlot = (plot.match(/旁白/g) || []).length;
    const total = (text.match(/旁白/g) || []).length;
    if (inPlot < total) errors.push('口播/旁白未放入 [剧情概要] 对应节点（须标注说话人与语言）');
    if (!/中国(语|男|女)|英文|日|韩/.test(plot)) errors.push('[剧情概要] 的口播未标注语言');
  }

  // 分镜时间戳须以「分镜N xx-xx秒」开头
  const timestamped = nodes.filter(n => /\d+\s*[-~—]\s*\d+\s*秒/.test(n));
  if (timestamped.length && timestamped.length < nodes.length) {
    errors.push(`分镜时间戳不完整：${nodes.length} 个节点中仅 ${timestamped.length} 个带「xx-xx秒」，wan3-pe 要求统一以「分镜N xx-xx秒」开头`);
  }
  if (timestamped.length && !timestamped.every(n => /分镜\s*\d+/.test(n))) {
    errors.push('带时间戳的节点须以「分镜N xx-xx秒」开头（当前为「N. xx-xx秒」）');
  }
}

if (errors.length) {
  console.error(`[gate] FAIL（${file}${strict ? ', strict/wan3' : ''}）`);
  for (const e of errors) console.error('  ✗ ' + e);
  console.error('修复方式：重新应用对应 skill 生成提示词，禁止绕过闸门提交。');
  process.exit(1);
}
console.log(`[gate] PASS（${file}${strict ? ', strict/wan3' : ''}）`);
