#!/usr/bin/env node
// wan3 转场本地预检：不调用任何模型、不建任务，只把建任务后才会执行的确定性转场闸门提前跑一遍。
// 现有闸门在任务内部、几次模型调用之后才执行（每轮试错约两分钟），所以补这一支。
//
// 用法：
//   node preflight.mjs --bounds 0,4,8.5 --transitions transitions.json
//        [--actions actions.json] [--framings framings.json]
//        [--prompt prompt.txt] [--language zh-CN] [--emit]
//
// transitions.json: [{"at":4,"type":"crash zoom","outgoing":"...","incoming":"...",
//                     "continuity":"...","condition":"...","dialogue":"...","audio":""}]
// actions.json:     ["...", "..."]  或  [{"action":"..."}]   —— 逐镜动作（顺序 = bounds 顺序）
// framings.json:    ["...", "..."]  或  [{"framing":"..."}]  —— 逐镜机位/景别
// --emit: 额外打印可直接粘进 [Transitions & Cuts] 的成段文本
//
// 覆盖：transitionPlanErrors（条数/时间对齐/类型枚举/字段长度/遮挡完整覆盖/甩镜方向/
//       变焦方向/声音 audio）、actionLinkErrors（逐镜动作写了入画出画状态、有脸写表情）、
//       可选 wan3PromptLengthErrors。
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  actionLinkErrors,
  transitionPlanErrors,
  transitionPromptPlan,
  wan3PromptLengthErrors,
} from '../../replicate-live.mjs';

const read = (file) => readFileSync(file, 'utf8');
const load = (file) => JSON.parse(read(file));

function parseBounds(text) {
  const nums = String(text || '').split(',').map((x) => Number(x.trim()));
  if (nums.some((n) => !Number.isFinite(n))) throw new Error(`--bounds 不是数字列表：${text}`);
  for (let i = 1; i < nums.length; i += 1) if (!(nums[i] > nums[i - 1])) throw new Error(`--bounds 必须严格递增：${text}`);
  return nums;
}

/** 纯函数：给定已有 JSON 结构，返回 {ok, errors, notes, lines}。 */
export function transitionPreflight({ bounds, transitions, actions, framings, prompt } = {}) {
  const errors = [];
  const notes = [];
  if (!Array.isArray(bounds) || bounds.length < 2) errors.push('缺少 bounds（至少 0 与结束时刻）');
  if (!Array.isArray(transitions)) errors.push('缺少 transitions 数组');
  if (errors.length) return { ok: false, errors, notes, lines: [] };

  errors.push(...transitionPlanErrors(transitions, bounds));

  if (Array.isArray(actions) || Array.isArray(framings)) {
    const need = bounds.length - 1;
    if (Array.isArray(actions) && actions.length !== need) errors.push(`actions 条数 ${actions.length}/${need}（每个镜头一条）`);
    else {
      const { errors: linkErrors, notes: linkNotes } = actionLinkErrors({
        actions: (actions || []).map((x) => (typeof x === 'string' ? x : x?.action || '')),
        framings: (framings || []).map((x) => (typeof x === 'string' ? x : x?.framing || '')),
        transitions,
      });
      errors.push(...linkErrors);
      notes.push(...linkNotes);
    }
  }

  if (prompt) errors.push(...wan3PromptLengthErrors(prompt));

  const lines = transitionPromptPlan(transitions).map(
    (t, k) => `- Cut ${k + 1} at ${Number(t.at).toFixed(2)}s (Shot ${k + 1}→Shot ${k + 2}): ${t.type}; condition: ${t.condition}; no dissolve unless specified; only the specified transition.`,
  );
  return { ok: errors.length === 0, errors: [...new Set(errors)], notes, lines };
}

function main(argv) {
  const arg = (name, fallback) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback;
  };
  const file = arg('transitions');
  if (!file) {
    console.error('用法: node preflight.mjs --bounds 0,4,8.5 --transitions transitions.json [--actions a.json] [--framings f.json] [--prompt p.txt] [--emit]');
    process.exit(2);
  }
  for (const [flag, f] of [['transitions', file], ['actions', arg('actions')], ['framings', arg('framings')], ['prompt', arg('prompt')]]) {
    if (f && !existsSync(f)) {
      console.error(`[preflight] 找不到 --${flag} 文件：${f}`);
      process.exit(2);
    }
  }
  let result;
  try {
    result = transitionPreflight({
      bounds: parseBounds(arg('bounds')),
      transitions: load(file),
      actions: arg('actions') ? load(arg('actions')) : undefined,
      framings: arg('framings') ? load(arg('framings')) : undefined,
      prompt: arg('prompt') ? read(arg('prompt')) : undefined,
    });
  } catch (error) {
    console.error(`[preflight] ${error.message}`);
    process.exit(2);
  }
  for (const note of result.notes) console.log(`[note] ${note}`);
  if (!result.ok) {
    console.error(`[preflight] FAIL（${result.errors.length} 项）`);
    for (const e of result.errors) console.error(`  - ${e}`);
    console.error('\n只改稿，不删断言、不绕过。类型与写法见 SKILL.md。');
    process.exit(1);
  }
  if (argv.includes('--emit')) {
    console.log('\n=== [Transitions & Cuts] ===');
    for (const line of result.lines) console.log(line);
    console.log('=== end ===\n');
  }
  console.log('[preflight] PASS');
}

// 通过软链调用时 process.argv[1] 是链接路径、import.meta.url 是真身路径，必须比 realpath，
// 否则全局 skills 目录里的软链会静默什么都不做（exit 0 无输出）。
const invoked = (() => { try { return process.argv[1] ? realpathSync(process.argv[1]) : ''; } catch { return ''; } })();
const self = (() => { try { return realpathSync(fileURLToPath(import.meta.url)); } catch { return ''; } })();
if (invoked && invoked === self) main(process.argv.slice(2));