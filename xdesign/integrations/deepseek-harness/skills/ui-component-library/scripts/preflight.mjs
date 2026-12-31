#!/usr/bin/env node
// UI Design 模式闸门：校验来源授权、付费确认、引用完整性与项目 token 约束。
// 用法:
//   node preflight.mjs --capability landing-hero-bento [--style swiss-editorial] [--recipe landing-ai-saas] [--project project.json] [--json]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const GATES = ['free', 'confirm', 'manual'];

export function checkUiDesignPlan({ capability, style, recipe, project = {}, sources = [] } = {}) {
  const errors = [];
  const notes = [];
  const addError = (group, code, message) => {
    if (!errors.some((e) => e.code === code && e.message === message)) errors.push({ group, code, message });
  };
  const addNote = (group, code, message) => {
    if (!notes.some((n) => n.code === code && n.message === message)) notes.push({ group, code, message });
  };
  const sourceMap = new Map();
  for (const source of Array.isArray(sources) ? sources : []) {
    if (source && typeof source === 'object' && source.id) sourceMap.set(source.id, source);
  }

  const cap = capability && typeof capability === 'object' ? capability : null;
  const sty = style && typeof style === 'object' ? style : null;
  const rec = recipe && typeof recipe === 'object' ? recipe : null;
  if (!cap) addError('选型', 'capability-missing', '缺少能力卡');
  if (!sty) addError('选型', 'style-missing', '缺少风格卡');
  if (!rec) addError('计划', 'recipe-missing', '缺少复用配方');
  if (cap && sty && Array.isArray(cap.styles) && !cap.styles.includes(sty.id)) {
    addNote('选型', 'style-unlisted', `风格 ${sty.id} 未列入能力卡 ${cap.id} 的推荐 variants，确认组合是否合适`);
  }
  if (rec && cap && rec.capability && rec.capability !== cap.id && !(Array.isArray(cap.recipes) && cap.recipes.includes(rec.id))) {
    addError('计划', 'recipe-capability-mismatch', `配方 ${rec.id} 属于能力 ${rec.capability}，与所选能力 ${cap.id} 不匹配`);
  }

  const primarySourceId = rec?.primarySource || '';
  const compatibleIds = new Set([
    primarySourceId,
    ...(Array.isArray(rec?.compatibleSources) ? rec.compatibleSources : []),
  ].filter(Boolean));
  const systemPolicy = rec?.systemPolicy || 'strict';
  if (rec && !['strict', 'extendable'].includes(systemPolicy)) {
    addError('设计系统', 'system-policy-invalid', `配方 ${rec.id} 的 systemPolicy 须为 strict / extendable，实得 ${rec.systemPolicy}`);
  }
  if (rec && !primarySourceId) {
    addError('设计系统', 'primary-source-missing', `配方 ${rec.id} 缺少主套件 primarySource：同一页面必须选定一套主组件系统`);
  }
  if (rec && primarySourceId && !sourceMap.has(primarySourceId)) {
    addError('来源', 'source-unknown', `配方 ${rec.id} 的主套件 ${primarySourceId} 不存在`);
  }
  for (const id of compatibleIds) {
    if (!sourceMap.has(id)) addError('来源', 'source-unknown', `配方 ${rec.id} 的 compatibleSources 含不存在的来源 ${id}`);
  }

  const steps = Array.isArray(rec?.steps) ? rec.steps : [];
  if (rec && !steps.length) addError('计划', 'steps-empty', '配方没有可执行步骤');
  const referenced = new Set(Array.isArray(cap?.sources) ? cap.sources : []);
  let paidSteps = 0;
  let confirmSteps = 0;
  let manualSteps = 0;
  let supplementCount = 0;
  const officialGatedNoted = new Set();
  for (const [index, step] of steps.entries()) {
    const at = `${rec?.id || 'recipe'}.steps[${index}]`;
    if (!step || typeof step !== 'object') {
      addError('计划', 'step-invalid', `${at} 不是对象`);
      continue;
    }
    if (typeof step.action !== 'string' || !step.action.trim()) addError('计划', 'action-missing', `${at}.action 缺失`);
    if (!GATES.includes(step.gate)) addError('闸门', 'gate-invalid', `${at}.gate 须为 ${GATES.join(' / ')}，实得 ${step.gate}`);
    if (step.gate === 'manual') manualSteps += 1;
    if (!step.source) continue;
    referenced.add(step.source);
    const source = sourceMap.get(step.source);
    if (!source) {
      addError('来源', 'source-unknown', `${at} 引用了不存在的来源 ${step.source}`);
      continue;
    }
    if (source.verified !== true) {
      addError('来源', 'source-unverified', `${at} 来源 ${source.id} 尚未核实，不得进入安装计划`);
    }
    if (rec && source.kind !== 'inspiration' && !compatibleIds.has(step.source)) {
      const isSupplement = systemPolicy === 'extendable' && step.supplement === true;
      if (isSupplement) {
        supplementCount += 1;
        if (supplementCount > 1) {
          addError('设计系统', 'mixed-design-system', `${at} 超出单点补充上限：extendable 配方最多 1 个外部补充组件（已有 ${supplementCount} 个），其余组件须来自主套件或兼容扩展`);
        } else {
          addNote('设计系统', 'single-component-supplement', `${at} 外部单件补充 ${source.id}：仅用于缺失或新增的单个组件，须映射项目 token，不得引入第二套基础控件或排版/表格体系`);
        }
      } else {
        const hint = systemPolicy === 'strict'
          ? '当前配方为 strict（涉及字体排版、多个数据表格或基础控件），必须整套使用同一设计系统'
          : 'extendable 配方的外部组件步骤须显式标记 supplement:true，且全配方最多 1 个';
        addError('设计系统', 'mixed-design-system', `${at} 来源 ${step.source} 不在主套件 ${primarySourceId} 的兼容清单内；${hint}，禁止东拼西凑`);
      }
    }
    const official = source.official && typeof source.official === 'object' ? source.official : {};
    const channelForAction = /skill/.test(step.action) ? official.skill : /mcp/.test(step.action) ? official.mcp : null;
    const officialNeedsConfirm = Boolean(channelForAction && (channelForAction.auth === true || channelForAction.requiresPaid === true));
    const gatedChannels = Object.entries(official)
      .filter(([, channel]) => channel && typeof channel === 'object' && (channel.auth === true || channel.requiresPaid === true || channel.paid?.requiresPaid === true))
      .map(([type]) => type);
    if (gatedChannels.length && !officialGatedNoted.has(source.id)) {
      officialGatedNoted.add(source.id);
      addNote('授权', 'official-channel-gate', `来源 ${source.id} 的官方 ${gatedChannels.join('/')} 渠道含付费或需登录项：使用前展示费用/授权并等待用户确认`);
    }
    const needsConfirm = source.price === 'paid' || source.access?.auth === true || officialNeedsConfirm;
    if (needsConfirm) {
      paidSteps += 1;
      if (step.gate !== 'confirm') {
        addError('授权', 'paid-source-unconfirmed', `${at} 来源 ${source.id} 为付费/需授权，gate 必须为 confirm，展示说明并等待用户确认`);
      } else {
        confirmSteps += 1;
        addNote('授权', 'paid-confirm-required', `${at} 来源 ${source.id} 需用户确认授权/费用后再执行`);
      }
    } else if (source.price === 'freemium' && step.gate === 'free') {
      addNote('授权', 'freemium-scope', `${at} 来源 ${source.id} 为 freemium：仅使用免费部分，付费项需另行确认`);
    }
  }

  for (const sourceId of referenced) {
    if (!sourceMap.has(sourceId)) {
      addError('来源', 'source-unknown', `能力/配方引用了不存在的来源 ${sourceId}`);
    }
  }
  if (cap && cap.id && Array.isArray(cap.recipes) && rec && !cap.recipes.includes(rec.id)) {
    addNote('计划', 'recipe-unlisted', `配方 ${rec.id} 未列入能力卡 ${cap.id} 的 recipes`);
  }

  const acceptance = Array.isArray(rec?.acceptance) ? rec.acceptance : [];
  if (rec && !acceptance.length) addError('验收', 'acceptance-missing', '配方缺少验收标准');
  const rulesText = [...acceptance, ...(Array.isArray(cap?.constraints) ? cap.constraints : [])].join(' ');
  if (acceptance.length && !/reduced-motion|prefers-reduced-motion|动效/i.test(rulesText)) {
    addNote('验收', 'reduced-motion-missing', '验收项未提及 prefers-reduced-motion 降级');
  }

  const hardcoded = Array.isArray(project?.hardcodedColors)
    ? project.hardcodedColors.map((x) => String(x).trim()).filter(Boolean)
    : [];
  if (hardcoded.length) {
    addError('Token', 'hardcoded-colors', `检测到硬编码色值：${hardcoded.slice(0, 5).join(', ')}；先映射到项目 CSS 变量/token`);
  }
  if (Array.isArray(project?.tokens) && project.tokens.length === 0) {
    addNote('Token', 'project-tokens-empty', '项目未提供 token 列表，落地前先扫描项目主题变量');
  }

  return {
    ok: errors.length === 0,
    errors,
    notes,
    stats: {
      sources: referenced.size,
      steps: steps.length,
      paidSteps,
      confirmSteps,
      manualSteps,
      primarySource: primarySourceId || null,
      compatibleSources: compatibleIds.size,
      systemPolicy,
      supplements: supplementCount,
    },
  };
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--json') args.json = true;
    else if (key.startsWith('--')) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) throw new Error(`参数 ${key} 缺值`);
      args[key.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = next;
      i += 1;
    } else args._.push(key);
  }
  return args;
}

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    fail(String(error.message || error), 2);
  }
  const capabilityId = args.capability || args._[0];
  if (!capabilityId) fail('usage: node preflight.mjs --capability <id> [--style <id>] [--recipe <id>] [--project project.json] [--json]', 2);
  let result;
  try {
    const mod = await import('./ui-catalog.mjs');
    const project = args.project ? JSON.parse(readFileSync(resolve(args.project), 'utf8')) : {};
    result = mod.preflightSelection({
      capability: capabilityId,
      style: args.style || undefined,
      recipe: args.recipe || undefined,
      project,
    });
  } catch (error) {
    fail(String(error.message || error), 1);
  }
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`UI Design 闸门 ${result.ok ? 'PASS' : 'FAIL'}`);
    console.log(`能力: ${result.capability.id}；风格: ${result.style.id}；配方: ${result.recipe.id}`);
    console.log(`步骤: ${result.stats.steps}；付费/授权步骤: ${result.stats.paidSteps}；已确认: ${result.stats.confirmSteps}；人工参考: ${result.stats.manualSteps}`);
    for (const error of result.errors) console.log(`  ✗ [${error.group}] ${error.message}`);
    for (const note of result.notes) console.log(`  ⚠ [${note.group}] ${note.message}`);
    if (!result.errors.length && !result.notes.length) console.log('无问题');
  }
  process.exit(result.ok ? 0 : 1);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
