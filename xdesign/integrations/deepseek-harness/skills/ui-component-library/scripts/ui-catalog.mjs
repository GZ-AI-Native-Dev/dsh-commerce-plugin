#!/usr/bin/env node
// UI Design 模式目录：组件来源、能力卡、复用配方与风格卡的检索、选型、组合与校验。
// 用法:
//   node ui-catalog.mjs route <request> [--mode replicate|innovate] [--scope component|site|both]
//        [--work-id id[,id]] [--capability id] [--style id] [--recipe id] [--project project.json]
//        [--pages a,b] [--contract design-contract.json] [--out DESIGN.md] [--json]
//   node ui-catalog.mjs list [capabilities|styles|sources|recipes] [--q 关键词] [--json]
//   node ui-catalog.mjs search <关键词> [--json]
//   node ui-catalog.mjs show <id> [--json]
//   node ui-catalog.mjs pick <capability> [--style id] [--recipe id] [--json]
//   node ui-catalog.mjs compose <capability> [--style id] [--recipe id] [--json]
//        [--project project.json] [--tokens a,b] [--hardcoded-colors a,b] [--out DESIGN.md]
//   node ui-catalog.mjs check [--json]
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { checkUiDesignPlan, GATES } from './preflight.mjs';
import { findUiWorks, validateUiWorks } from './ui-works.mjs';
import { checkReplicaEvidence, compareReplicaEvidence, REPLICA_TOLERANCES, REPLICA_VIEWPORT_WIDTHS } from './ui-replica-evidence.mjs';

const readJson = (url) => JSON.parse(readFileSync(url, 'utf8'));

const componentLibrary = readJson(new URL('../references/sources.json', import.meta.url));
const capabilityLibrary = readJson(new URL('../references/capabilities.json', import.meta.url));
const styleLibrary = readJson(new URL('../../ui-design-style-library/references/styles.json', import.meta.url));
const inspirationLibrary = readJson(new URL('../../ui-design-style-library/references/inspiration-sources.json', import.meta.url));

const recipeDir = new URL('../references/recipes/', import.meta.url);
const recipeFiles = readdirSync(recipeDir).filter((name) => name.endsWith('.json')).sort();
const RECIPE_ITEMS = recipeFiles.map((name) => readJson(new URL(`../references/recipes/${name}`, import.meta.url)));

export const COMPONENT_SOURCES = componentLibrary.sources;
export const INSPIRATION_SOURCES = inspirationLibrary.sources;
export const SOURCES = [...COMPONENT_SOURCES, ...INSPIRATION_SOURCES];
export const CAPABILITIES = capabilityLibrary.capabilities;
export const STYLES = styleLibrary.styles;
export const GROUPS = styleLibrary.groups;
export const RECIPES = RECIPE_ITEMS;
const REFERENCE_POLICY = '来源目录用于发现资料，不是已经选定或验证过的作品；根据任务模式另行选择并核对具体参考。';
export const UI_MODES = ['replicate', 'innovate'];
export const REPLICATE_SCOPES = ['component', 'site', 'both'];
export const REPLICATE_POLICY = '只观察用户确认、可访问且获授权的具体作品；以实测版式、排版与交互作蓝本并映射到项目 token。用自有品牌、文案及素材，基础控件沿用同套设计系统。';
export const INNOVATE_POLICY = '创新模式：以资料库收录的组件作品与全站设计为灵感，面向实际需求综合重构，不锁定、不照搬某一个具体站点；大胆使用创意性组件建立记忆点，同时用成套组件系统承载按钮、输入框、表单、表格、导航、文档等基础控件，形成协调、美观、可延续到新页面的统一设计语言。组件/控件不要求来自同类业务站点（例如做 API 中转站不必找已有中转站作品），可以大胆采用有设计思路的成套组件与创意组件。';

const componentSourceMap = new Map(COMPONENT_SOURCES.map((item) => [item.id, item]));
const sourceMap = new Map(SOURCES.map((item) => [item.id, item]));
const capabilityMap = new Map(CAPABILITIES.map((item) => [item.id, item]));
const styleMap = new Map(STYLES.map((item) => [item.id, item]));
const groupMap = new Map(GROUPS.map((item) => [item.id, item]));
const recipeMap = new Map(RECIPES.map((item) => [item.id, item]));

const text = (value) => String(value ?? '').trim().toLowerCase();
const matchesQuery = (query, parts) => {
  const q = text(query);
  return !q || parts.flat().join(' ').toLowerCase().includes(q);
};

export function describeOfficialChannels(source) {
  const official = source?.official;
  if (!official || typeof official !== 'object') return [];
  return ['skill', 'mcp', 'cli', 'registry']
    .filter((type) => official[type] && typeof official[type] === 'object')
    .map((type) => ({ type, ...official[type] }));
}

const OFFICIAL_URL_KEYS = ['url', 'docs', 'index'];
const checkOfficialUrls = (value, at, add) => {
  if (!value || typeof value !== 'object') return;
  for (const key of OFFICIAL_URL_KEYS) {
    if (value[key] !== undefined && !/^https:\/\//.test(String(value[key]))) {
      add(`${at}.${key} 须为 https 地址`);
    }
  }
  if (value.paid) checkOfficialUrls(value.paid, `${at}.paid`, add);
};

const validateOfficial = (source, at, add) => {
  const official = source?.official;
  if (official === undefined) return;
  if (!official || typeof official !== 'object' || Array.isArray(official)) {
    add(`${at}.official 须为对象`);
    return;
  }
  for (const key of Object.keys(official)) {
    if (!['skill', 'mcp', 'cli', 'registry'].includes(key)) add(`${at}.official 含未知渠道 ${key}`);
  }
  if (official.skill) {
    if (typeof official.skill !== 'object') add(`${at}.official.skill 须为对象`);
    else {
      if (!official.skill.name) add(`${at}.official.skill.name 缺失`);
      if (!official.skill.docs && !official.skill.url) add(`${at}.official.skill 需有 docs 或 url`);
      checkOfficialUrls(official.skill, `${at}.official.skill`, add);
    }
  }
  if (official.mcp) {
    if (typeof official.mcp !== 'object') add(`${at}.official.mcp 须为对象`);
    else {
      if (!['stdio', 'http', 'shadcn'].includes(official.mcp.transport)) {
        add(`${at}.official.mcp.transport 须为 stdio/http/shadcn`);
      }
      if (official.mcp.transport === 'stdio' && !official.mcp.command) add(`${at}.official.mcp.command 缺失`);
      if (official.mcp.transport === 'http' && !/^https:\/\//.test(String(official.mcp.url || ''))) {
        add(`${at}.official.mcp.url 须为 https 地址`);
      }
      if (official.mcp.transport === 'shadcn' && !official.mcp.setup) add(`${at}.official.mcp.setup 缺失`);
      if (!official.mcp.docs) add(`${at}.official.mcp.docs 缺失`);
      checkOfficialUrls(official.mcp, `${at}.official.mcp`, add);
    }
  }
  if (official.cli) {
    if (typeof official.cli !== 'object') add(`${at}.official.cli 须为对象`);
    else {
      if (!official.cli.command && !official.cli.setup && !official.cli.install && !(official.cli.commands || []).length) {
        add(`${at}.official.cli 缺可执行命令`);
      }
      if (!official.cli.docs) add(`${at}.official.cli.docs 缺失`);
      checkOfficialUrls(official.cli, `${at}.official.cli`, add);
    }
  }
  if (official.registry) {
    if (typeof official.registry !== 'object') add(`${at}.official.registry 须为对象`);
    else {
      if (!official.registry.url && !official.registry.docs) add(`${at}.official.registry 需有 url 或 docs`);
      checkOfficialUrls(official.registry, `${at}.official.registry`, add);
    }
  }
  for (const channel of Object.values(official)) {
    if (!channel || typeof channel !== 'object') continue;
    for (const key of ['auth', 'requiresPaid']) {
      if (channel[key] !== undefined && typeof channel[key] !== 'boolean') {
        add(`${at}.official auth/requiresPaid 须为布尔值`);
      }
    }
  }
};

export function resolveSource(id) {
  return sourceMap.get(String(id ?? '').trim()) || null;
}

export function resolveComponentSource(id) {
  return componentSourceMap.get(String(id ?? '').trim()) || null;
}

export function resolveCapability(id) {
  return capabilityMap.get(String(id ?? '').trim()) || null;
}

export function resolveStyle(id) {
  return styleMap.get(String(id ?? '').trim()) || null;
}

export function resolveGroup(id) {
  return groupMap.get(String(id ?? '').trim()) || null;
}

export function resolveRecipe(id) {
  return recipeMap.get(String(id ?? '').trim()) || null;
}

export function listSources({ kind = '', price = '', query = '' } = {}) {
  return SOURCES.filter((source) => {
    if (kind && source.kind !== kind) return false;
    if (price && source.price !== price) return false;
    return matchesQuery(query, [
      source.id, source.name, source.url, source.kind, source.price, source.summary,
      source.strengths || [], source.caveats || [], JSON.stringify(source.official || {}),
    ]);
  });
}

export function listStyles({ group = '', query = '' } = {}) {
  return STYLES.filter((style) => {
    if (group && style.group !== group) return false;
    return matchesQuery(query, [
      style.id, style.name, style.nameEn, style.group,
      style.anatomy?.layout, style.anatomy?.type, style.anatomy?.surface, style.anatomy?.motion, style.anatomy?.palette,
      style.suitableFor || [], style.avoid || [], style.promptFragment, style.refs || [],
    ]);
  });
}

export function listCapabilities({ query = '' } = {}) {
  return CAPABILITIES.filter((capability) => matchesQuery(query, [
    capability.id, capability.title, capability.deliverable, capability.keywords || [],
    capability.variants || [], capability.sources || [], capability.styles || [], capability.constraints || [],
  ]));
}

export function listRecipes({ capability = '', query = '' } = {}) {
  return RECIPES.filter((recipe) => {
    if (capability && recipe.capability !== capability) return false;
    return matchesQuery(query, [
      recipe.id, recipe.title, recipe.capability, recipe.primarySource,
      recipe.compatibleSources || [], recipe.systemRule, recipe.styles || [],
      (recipe.steps || []).map((step) => `${step.action} ${step.source || ''} ${step.ref || ''}`),
    ]);
  });
}

export function searchLibrary(query) {
  const q = String(query ?? '').trim();
  if (!q) throw new Error('search 需要关键词');
  return {
    query: q,
    capabilities: listCapabilities({ query: q }),
    styles: listStyles({ query: q }),
    sources: listSources({ query: q }),
    recipes: listRecipes({ query: q }),
  };
}

const compactOfficialChannel = (channel) => {
  const out = { type: channel.type };
  for (const key of ['name', 'install', 'paidInstall', 'setup', 'command', 'url', 'docs', 'bundledWith', 'transport', 'requires']) {
    if (channel[key]) out[key] = channel[key];
  }
  if (channel.commands?.length) out.commands = channel.commands;
  if (channel.tools?.length) out.tools = channel.tools;
  if (channel.namespace) out.namespace = channel.namespace;
  if (channel.auth === true) out.auth = true;
  if (channel.requiresPaid === true) out.requiresPaid = true;
  if (channel.paid) out.paid = compactOfficialChannel({ type: 'registry-paid', ...channel.paid });
  return out;
};

const compactSource = (source) => ({
  id: source.id, name: source.name, url: source.url, kind: source.kind,
  price: source.price, license: source.license, summary: source.summary,
  officialChannels: describeOfficialChannels(source).map(compactOfficialChannel),
});

const compactStyle = (style) => ({
  id: style.id, group: style.group, name: style.name, nameEn: style.nameEn,
  suitableFor: style.suitableFor, avoid: style.avoid,
});

const compactCapability = (capability) => ({
  id: capability.id, title: capability.title, deliverable: capability.deliverable,
  keywords: capability.keywords, styles: capability.styles, recipes: capability.recipes,
  sources: capability.sources,
});

const compactRecipe = (recipe) => ({
  id: recipe.id, title: recipe.title, capability: recipe.capability,
  primarySource: recipe.primarySource, compatibleSources: recipe.compatibleSources,
  styles: recipe.styles, systemRule: recipe.systemRule,
});

function entity(value, resolver, label) {
  if (value && typeof value === 'object') return value;
  const found = resolver(value);
  if (!found) throw new Error(`未知${label}：${value}；可用 ui-catalog.mjs list / search 查看`);
  return found;
}

function pickDefaultStyle(capability, recipe, styleInput) {
  if (styleInput) return entity(styleInput, resolveStyle, '风格');
  const recipeStyle = recipe?.styles?.[0];
  if (recipeStyle) {
    const found = resolveStyle(recipeStyle);
    if (found) return found;
  }
  const capabilityStyle = capability.styles?.[0];
  if (capabilityStyle) {
    const found = resolveStyle(capabilityStyle);
    if (found) return found;
  }
  throw new Error(`能力 ${capability.id} 没有可用风格`);
}

export function pickUiSelection({ capability, style, recipe } = {}) {
  if (!capability) throw new Error('缺少 capability');
  const cap = entity(capability, resolveCapability, '能力');
  const rec = recipe
    ? entity(recipe, resolveRecipe, '配方')
    : entity(cap.recipes?.[0], resolveRecipe, '配方');
  const sty = pickDefaultStyle(cap, rec, style);
  const primary = resolveComponentSource(rec.primarySource);
  const compatible = (rec.compatibleSources || []).map((id) => componentSourceMap.get(id)).filter(Boolean);
  const stepSources = [...new Set((rec.steps || []).map((step) => step.source).filter(Boolean))]
    .map((id) => sourceMap.get(id)).filter(Boolean);
  const refs = (sty.refs || []).map((id) => sourceMap.get(id)).filter(Boolean);
  return {
    ok: true,
    capability: { ...compactCapability(cap), constraints: cap.constraints },
    style: {
      ...compactStyle(sty),
      anatomy: sty.anatomy,
      promptFragment: sty.promptFragment,
      refs: refs.map(compactSource),
    },
    recipe: { ...compactRecipe(rec), requires: rec.requires, acceptance: rec.acceptance },
    designSystem: {
      primarySource: rec.primarySource,
      compatibleSources: rec.compatibleSources,
      systemRule: rec.systemRule,
      primary: primary ? compactSource(primary) : null,
      compatible: compatible.map(compactSource),
    },
    stepSources: stepSources.map(compactSource),
  };
}

function buildBrief({ cap, sty, rec }) {
  const refs = (sty.refs || []).map((id) => sourceMap.get(id)).filter(Boolean);
  const stepSourceIds = [...new Set([
    rec.primarySource,
    ...(rec.compatibleSources || []),
    ...(rec.steps || []).map((step) => step.source).filter(Boolean),
  ].filter(Boolean))];
  const usedSources = stepSourceIds.map((id) => sourceMap.get(id)).filter(Boolean);
  const primary = resolveComponentSource(rec.primarySource);
  return {
    capability: {
      id: cap.id,
      title: cap.title,
      deliverable: cap.deliverable,
      variants: cap.variants,
      constraints: cap.constraints,
    },
    style: {
      id: sty.id,
      name: sty.name,
      nameEn: sty.nameEn,
      group: sty.group,
      anatomy: sty.anatomy,
      suitableFor: sty.suitableFor,
      avoid: sty.avoid,
      promptFragment: sty.promptFragment,
    },
    recipe: {
      id: rec.id,
      title: rec.title,
      primarySource: rec.primarySource,
      compatibleSources: rec.compatibleSources,
      systemRule: rec.systemRule,
      requires: rec.requires,
    },
    designSystem: {
      primarySource: rec.primarySource,
      primary: primary ? compactSource(primary) : null,
      compatibleSources: rec.compatibleSources,
      systemPolicy: rec.systemPolicy,
      systemRule: rec.systemRule,
      rule: rec.systemPolicy === 'extendable'
        ? '主套件 + 兼容扩展为骨架；只缺一个组件/新增一个独立组件时，可额外引入最多 1 个外部组件作单点补充（步骤标记 supplement:true），须映射项目 token，不得引入第二套基础控件或排版/表格体系。'
        : '涉及字体排版、多个数据表格或基础控件，全部组件成套取自 primarySource 与 compatibleSources 同生态扩展；禁止外部单件混拼。',
    },
    sources: usedSources,
    references: refs.map((source) => ({ ...compactSource(source), usage: '供检索的来源目录，非具体作品' })),
    referencePolicy: REFERENCE_POLICY,
    notes: rec.notes || [],
  };
}

function buildPlan({ rec }) {
  const primary = resolveComponentSource(rec.primarySource);
  return {
    recipeId: rec.id,
    title: rec.title,
    primarySource: rec.primarySource,
    primary: primary ? compactSource(primary) : null,
    compatibleSources: rec.compatibleSources,
    systemPolicy: rec.systemPolicy,
    systemRule: rec.systemRule,
    requires: rec.requires,
    styleTokens: null,
    steps: (rec.steps || []).map((step, index) => {
      const source = step.source ? sourceMap.get(step.source) : null;
      return {
        index: index + 1,
        action: step.action,
        source: source ? compactSource(source) : step.source || null,
        ref: step.ref || '',
        gate: step.gate,
        note: step.note || '',
        checks: step.checks || [],
      };
    }),
    acceptance: rec.acceptance,
    referencePolicy: REFERENCE_POLICY,
  };
}

function formatOfficialChannel(channel) {
  const parts = [];
  const channelLabel = channel.type === 'skill' ? `skill \`${channel.name || ''}\`` : channel.type.toUpperCase();
  parts.push(channel.transport ? `${channelLabel} (${channel.transport})` : channelLabel);
  if (channel.namespace) parts.push(channel.namespace);
  for (const [label, value] of [
    ['install', channel.install],
    ['Pro install', channel.paidInstall],
    ['setup', channel.setup],
    ['command', channel.command],
    ['url', channel.url],
    ['docs', channel.docs],
  ]) {
    if (value) parts.push(`${label}: \`${value}\``);
  }
  if (channel.commands?.length) parts.push(`commands: ${channel.commands.map((item) => `\`${item}\``).join('；')}`);
  if (channel.tools?.length) parts.push(`tools: ${channel.tools.join(', ')}`);
  if (channel.bundledWith) parts.push(`bundled with ${channel.bundledWith}`);
  if (channel.requires) parts.push(`要求: ${channel.requires}`);
  if (channel.auth === true || channel.requiresPaid === true) parts.push('需授权/付费确认');
  if (channel.paid) parts.push(`付费项 ${channel.paid.namespace || ''} ${channel.paid.url || ''}`.trim());
  return parts.join(' · ');
}

function buildDesignMd({ cap, sty, rec, brief, plan, preflight }) {
  const lines = [];
  lines.push(`# UI Design — ${cap.title} / ${sty.name}`);
  lines.push('');
  lines.push('## 选型');
  lines.push(`- 能力: \`${cap.id}\` (${cap.deliverable})`);
  lines.push(`- 风格: \`${sty.id}\` (${sty.nameEn}) · ${resolveGroup(sty.group)?.name || sty.group}`);
  lines.push(`- 配方: \`${rec.id}\` — ${rec.title}`);
  lines.push(`- 主套件: \`${rec.primarySource}\``);
  lines.push(`- 兼容扩展: ${(rec.compatibleSources || []).map((id) => `\`${id}\``).join('、')}`);
  lines.push(`- 成套策略: \`${rec.systemPolicy}\` — ${rec.systemPolicy === 'extendable' ? '允许最多 1 个外部单件组件补充' : '整套组件必须同源，禁止外部混拼'}`);
  lines.push(`- 设计系统约束: ${rec.systemRule}`);
  lines.push('');
  lines.push('## 设计原则');
  lines.push('- 基础控件、字体排版、多个数据表格、表单与导航必须整套来自主套件 `primarySource` 与 `compatibleSources` 同生态扩展。');
  lines.push('- 禁止在同一页面混用两套成套设计系统（例如 shadcn、HeroUI、BoardUI 不得混用）。');
  if (rec.systemPolicy === 'extendable') {
    lines.push('- 仅当项目只缺一个组件或新增一个独立展示/动效组件时，才允许引入最多 1 个外部组件作单点补充（步骤标记 `supplement: true`）；圆角、描边、字重、间距与颜色必须映射项目 token，不得引入第二套基础控件。');
  } else {
    lines.push('- 本配方涉及字体排版、数据表格或基础控件，属于 strict 成套场景：不得用外部组件库单点拼凑（只缺一个组件时的 `supplement: true` 单件补充仅适用于 extendable 配方，本配方不适用）。');
  }
  lines.push('- 颜色、圆角、间距、字号、动效时长全部映射到项目 CSS 变量 / token，不硬编码色值。');
  lines.push(`- 参考策略：${brief.referencePolicy}`);
  lines.push('- 避开风格卡的 `avoid` 场景；对比度达 WCAG AA，尊重 `prefers-reduced-motion`。');
  lines.push('');
  lines.push('## 风格解剖');
  for (const key of ['layout', 'type', 'surface', 'motion', 'palette']) {
    lines.push(`- ${key}: ${sty.anatomy?.[key] || ''}`);
  }
  lines.push(`- prompt fragment: ${sty.promptFragment}`);
  lines.push(`- 适合: ${(sty.suitableFor || []).join('、')}`);
  lines.push(`- 避免: ${(sty.avoid || []).join('、')}`);
  lines.push('');
  lines.push('## 执行步骤');
  for (const step of plan.steps) {
    const sourceLabel = step.source ? ` [${step.source.id}]` : '';
    const checks = step.checks?.length ? ` · checks: ${step.checks.join(', ')}` : '';
    const note = step.note ? ` · ${step.note}` : '';
    lines.push(`${step.index}. \`${step.action}\`${sourceLabel} ${step.ref} — gate: \`${step.gate}\`${checks}${note}`);
  }
  lines.push('');
  lines.push('## 来源（含授权闸门）');
  for (const source of brief.sources) {
    lines.push(`- ${source.name} (${source.url}) · ${source.price} · ${source.license}${source.id === rec.primarySource ? ' · 主套件' : ''}`);
  }
  lines.push('');
  if (plan.steps.some(({ action }) => action === 'reuse-project-components')) {
    lines.push('## 项目组件接入', '- 只读取项目现有组件与 token；本方案不执行库安装或客户端配置。');
  } else {
    lines.push('## 官方 skill / MCP / CLI 接入');
    for (const source of brief.sources) {
      const channels = describeOfficialChannels(source);
      if (!channels.length) {
        lines.push(`- **${source.name}** (\`${source.id}\`): 未核实到官方脚本渠道，查阅官网 ${source.url}`);
        continue;
      }
      lines.push(`- **${source.name}** (\`${source.id}\`)`);
      for (const channel of channels) lines.push(`  - ${formatOfficialChannel(channel)}`);
    }
  }
  lines.push('');
  lines.push('## 参考入口（待选作品）');
  lines.push(`- ${brief.referencePolicy}`);
  for (const source of brief.references) {
    lines.push(`- ${source.name}: ${source.url} — ${source.usage}`);
  }
  lines.push('');
  lines.push('## 验收');
  for (const item of rec.acceptance || []) lines.push(`- [ ] ${item}`);
  if (preflight.notes.length) {
    lines.push('');
    lines.push('## 闸门提示');
    for (const note of preflight.notes) lines.push(`- ⚠ [${note.group}] ${note.message}`);
  }
  if (!preflight.ok) {
    lines.push('');
    lines.push('## 闸门失败');
    for (const error of preflight.errors) lines.push(`- ✗ [${error.group}] ${error.message}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function preflightSelection({ capability, style, recipe, project = {}, sources = SOURCES } = {}) {
  const cap = entity(capability, resolveCapability, '能力');
  const rec = recipe
    ? entity(recipe, resolveRecipe, '配方')
    : entity(cap.recipes?.[0], resolveRecipe, '配方');
  const sty = pickDefaultStyle(cap, rec, style);
  const result = checkUiDesignPlan({ capability: cap, style: sty, recipe: rec, project, sources });
  return {
    ...result,
    capability: { id: cap.id, title: cap.title },
    style: { id: sty.id, name: sty.name, nameEn: sty.nameEn, group: sty.group },
    recipe: {
      id: rec.id,
      title: rec.title,
      primarySource: rec.primarySource,
      compatibleSources: rec.compatibleSources,
    },
  };
}

export function composeUiDesign({ capability, style, recipe, project = {}, sources = SOURCES } = {}) {
  if (!capability) throw new Error('缺少 capability');
  const cap = entity(capability, resolveCapability, '能力');
  const rec = recipe
    ? entity(recipe, resolveRecipe, '配方')
    : entity(cap.recipes?.[0], resolveRecipe, '配方');
  const sty = pickDefaultStyle(cap, rec, style);
  const preflight = checkUiDesignPlan({ capability: cap, style: sty, recipe: rec, project, sources });
  const brief = buildBrief({ cap, sty, rec });
  const plan = buildPlan({ rec });
  plan.styleTokens = {
    layout: sty.anatomy?.layout,
    type: sty.anatomy?.type,
    surface: sty.anatomy?.surface,
    motion: sty.anatomy?.motion,
    palette: sty.anatomy?.palette,
    mappingHint: '把 palette/surface/type 映射到项目 CSS 变量或主题 token，不直接写死第三方色值',
  };
  const designMd = buildDesignMd({ cap, sty, rec, brief, plan, preflight });
  return {
    ok: preflight.ok,
    capability: { id: cap.id, title: cap.title },
    style: { id: sty.id, name: sty.name, nameEn: sty.nameEn, group: sty.group },
    recipe: {
      id: rec.id,
      title: rec.title,
      primarySource: rec.primarySource,
      compatibleSources: rec.compatibleSources,
    },
    brief,
    plan,
    preflight,
    stats: preflight.stats,
    designMd,
  };
}

const ID_PATTERN = /^[a-z0-9-]+$/;
const SOURCE_KINDS = ['components', 'npm', 'registry', 'inspiration'];
const SOURCE_PRICES = ['free', 'freemium', 'paid', 'unknown'];

export function validateLibrary({
  sources = SOURCES,
  componentSources = COMPONENT_SOURCES,
  inspirationSources = INSPIRATION_SOURCES,
  capabilities = CAPABILITIES,
  styles = STYLES,
  groups = GROUPS,
  recipes = RECIPES,
} = {}) {
  const errors = [];
  const add = (message) => {
    if (!errors.includes(message)) errors.push(message);
  };
  const sourceIds = new Map();
  const allSources = [...componentSources, ...inspirationSources];
  if (sources.length !== allSources.length) add(`来源合并数量不一致：expect ${allSources.length}, got ${sources.length}`);
  for (const [i, source] of allSources.entries()) {
    const at = source?.id || `sources[${i}]`;
    if (!source || typeof source !== 'object') { add(`${at} 不是对象`); continue; }
    if (!ID_PATTERN.test(source.id || '')) add(`${at}.id 须为小写连字符`);
    if (sourceIds.has(source.id)) add(`来源标识重复：${source.id}`);
    else sourceIds.set(source.id, source);
    if (!source.name) add(`${at}.name 缺失`);
    if (!/^https:\/\//.test(source.url || '')) add(`${at}.url 须为 https 地址`);
    if (!SOURCE_KINDS.includes(source.kind)) add(`${at}.kind 非法：${source.kind}`);
    if (!SOURCE_PRICES.includes(source.price)) add(`${at}.price 非法：${source.price}`);
    if (!source.license) add(`${at}.license 缺失`);
    if (!source.access || typeof source.access !== 'object') add(`${at}.access 缺失`);
    validateOfficial(source, at, add);
    if (!source.summary) add(`${at}.summary 缺失`);
    if (!Array.isArray(source.strengths) || !source.strengths.length) add(`${at}.strengths 不能为空`);
    if (!Array.isArray(source.caveats)) add(`${at}.caveats 须为数组`);
    if (source.verified !== true) add(`${at} 尚未核实`);
    else if (!source.verifiedAt) add(`${at}.verifiedAt 缺失`);
  }
  if (componentSources.some((source) => source.kind === 'inspiration')) add('组件来源中不应出现 inspiration 类型');
  if (inspirationSources.some((source) => source.kind !== 'inspiration')) add('灵感来源 kind 必须为 inspiration');

  const groupIds = new Set();
  for (const [i, group] of groups.entries()) {
    if (!group?.id || !ID_PATTERN.test(group.id)) add(`groups[${i}].id 非法`);
    else if (groupIds.has(group.id)) add(`分组标识重复：${group.id}`);
    else groupIds.add(group.id);
    if (!group?.name) add(`groups[${i}].name 缺失`);
  }
  const styleIds = new Map();
  const usedGroups = new Set();
  for (const [i, style] of styles.entries()) {
    const at = style?.id || `styles[${i}]`;
    if (!style || typeof style !== 'object') { add(`${at} 不是对象`); continue; }
    if (!ID_PATTERN.test(style.id || '')) add(`${at}.id 须为小写连字符`);
    if (styleIds.has(style.id)) add(`风格标识重复：${style.id}`);
    else styleIds.set(style.id, style);
    if (!style.name || !style.nameEn) add(`${at} 缺少 name/nameEn`);
    if (!groupIds.has(style.group)) add(`${at}.group 未定义：${style.group}`);
    else usedGroups.add(style.group);
    for (const key of ['layout', 'type', 'surface', 'motion', 'palette']) {
      if (!style.anatomy?.[key]) add(`${at}.anatomy.${key} 缺失`);
    }
    for (const field of ['suitableFor', 'avoid', 'refs']) {
      if (!Array.isArray(style[field]) || !style[field].length) add(`${at}.${field} 不能为空`);
    }
    if (!style.promptFragment) add(`${at}.promptFragment 缺失`);
    for (const ref of style.refs || []) {
      const source = sourceIds.get(ref);
      if (!source) add(`${at}.refs 引用了不存在的来源 ${ref}`);
      else if (source.kind !== 'inspiration') add(`${at}.refs 只能引用灵感来源，实得 ${ref}`);
    }
  }
  for (const groupId of groupIds) if (!usedGroups.has(groupId)) add(`分组 ${groupId} 没有风格卡`);

  const capabilityIds = new Map();
  for (const [i, cap] of capabilities.entries()) {
    const at = cap?.id || `capabilities[${i}]`;
    if (!cap || typeof cap !== 'object') { add(`${at} 不是对象`); continue; }
    if (!ID_PATTERN.test(cap.id || '')) add(`${at}.id 须为小写连字符`);
    if (capabilityIds.has(cap.id)) add(`能力标识重复：${cap.id}`);
    else capabilityIds.set(cap.id, cap);
    for (const field of ['title', 'deliverable', 'keywords', 'variants', 'sources', 'recipes', 'styles', 'constraints']) {
      if (!cap[field] || (Array.isArray(cap[field]) && !cap[field].length)) add(`${at}.${field} 缺失或为空`);
    }
    for (const id of cap.sources || []) {
      const source = sourceIds.get(id);
      if (!source) add(`${at}.sources 含不存在的来源 ${id}`);
      else if (source.kind === 'inspiration') add(`${at}.sources 不应引用灵感来源 ${id}`);
    }
    for (const id of cap.styles || []) {
      if (!styleIds.has(id)) add(`${at}.styles 含不存在的风格 ${id}`);
    }
    for (const id of cap.recipes || []) {
      if (!recipes.some((recipe) => recipe.id === id)) add(`${at}.recipes 含不存在的配方 ${id}`);
    }
  }

  const recipeIds = new Map();
  for (const [i, rec] of recipes.entries()) {
    const at = rec?.id || `recipes[${i}]`;
    if (!rec || typeof rec !== 'object') { add(`${at} 不是对象`); continue; }
    if (rec.version !== 1) add(`${at}.version 须为 1`);
    if (!ID_PATTERN.test(rec.id || '')) add(`${at}.id 须为小写连字符`);
    if (recipeIds.has(rec.id)) add(`配方标识重复：${rec.id}`);
    else recipeIds.set(rec.id, rec);
    if (!rec.title) add(`${at}.title 缺失`);
    if (!capabilityIds.has(rec.capability)) add(`${at}.capability 未定义：${rec.capability}`);
    else {
      const cap = capabilityIds.get(rec.capability);
      if (!cap.recipes?.includes(rec.id)) add(`${at} 未列入能力 ${cap.id}.recipes`);
    }
    const primary = sourceIds.get(rec.primarySource);
    if (!rec.primarySource) add(`${at}.primarySource 缺失`);
    else if (!primary) add(`${at}.primarySource 不存在：${rec.primarySource}`);
    else if (primary.kind === 'inspiration') add(`${at}.primarySource 不能是灵感来源`);
    if (!Array.isArray(rec.compatibleSources) || !rec.compatibleSources.length) add(`${at}.compatibleSources 不能为空`);
    const compatible = new Set([rec.primarySource, ...(rec.compatibleSources || [])]);
    if (rec.primarySource && !compatible.has(rec.primarySource)) add(`${at}.compatibleSources 须包含 primarySource`);
    for (const id of compatible) {
      const source = sourceIds.get(id);
      if (!source) add(`${at}.compatibleSources 含不存在的来源 ${id}`);
      else if (source.kind === 'inspiration') add(`${at}.compatibleSources 不能含灵感来源 ${id}`);
    }
    if (!rec.systemRule) add(`${at}.systemRule 缺失`);
    if (!['strict', 'extendable'].includes(rec.systemPolicy)) {
      add(`${at}.systemPolicy 须为 strict / extendable，实得 ${rec.systemPolicy}`);
    }
    if (rec.systemPolicy === 'strict' && (rec.steps || []).some((step) => step?.supplement === true)) {
      add(`${at} 为 strict 成套场景，步骤不得标记 supplement:true`);
    }
    if (rec.systemPolicy === 'extendable') {
      const supplements = (rec.steps || []).filter((step) => step?.supplement === true && step.source && !new Set([rec.primarySource, ...(rec.compatibleSources || [])]).has(step.source));
      if (supplements.length > 1) add(`${at} 的外部单件补充超过 1 个（${supplements.length} 个）`);
    }
    for (const id of rec.styles || []) {
      if (!styleIds.has(id)) add(`${at}.styles 含不存在的风格 ${id}`);
    }
    if (!rec.requires || typeof rec.requires !== 'object') add(`${at}.requires 缺失`);
    else {
      if (!Array.isArray(rec.requires.stack) || !rec.requires.stack.length) add(`${at}.requires.stack 不能为空`);
      if (!Array.isArray(rec.requires.registries)) add(`${at}.requires.registries 须为数组`);
    }
    if (!Array.isArray(rec.steps) || !rec.steps.length) add(`${at}.steps 不能为空`);
    for (const [si, step] of (rec.steps || []).entries()) {
      const sat = `${at}.steps[${si}]`;
      if (!step || typeof step !== 'object') { add(`${sat} 不是对象`); continue; }
      if (!step.action) add(`${sat}.action 缺失`);
      if (!GATES.includes(step.gate)) add(`${sat}.gate 非法：${step.gate}`);
      if (!step.source) continue;
      const source = sourceIds.get(step.source);
      if (!source) add(`${sat} 引用了不存在的来源 ${step.source}`);
      else if (source.kind !== 'inspiration' && !compatible.has(step.source)) {
        add(`${sat} 来源 ${step.source} 不在主套件 ${rec.primarySource} 的 compatibleSources 内`);
      }
    }
    if (!Array.isArray(rec.acceptance) || !rec.acceptance.length) add(`${at}.acceptance 不能为空`);
  }
  for (const cap of capabilities) {
    if (!(cap.recipes || []).length) add(`能力 ${cap.id} 没有配方`);
  }

  if (!errors.length) {
    const sourceList = [...componentSources, ...inspirationSources];
    for (const rec of recipes) {
      const cap = capabilityIds.get(rec.capability);
      const sty = styleIds.get(rec.styles?.[0]);
      if (!cap || !sty) continue;
      const result = checkUiDesignPlan({ capability: cap, style: sty, recipe: rec, sources: sourceList });
      if (!result.ok) {
        add(`${rec.id} 预检失败：${result.errors.map((e) => `${e.code}:${e.message}`).join('；')}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      componentSources: componentSources.length,
      inspirationSources: inspirationSources.length,
      sources: allSources.length,
      capabilities: capabilities.length,
      groups: groupIds.size,
      styles: styles.length,
      recipes: recipes.length,
    },
  };
}

function findAny(id) {
  const key = String(id ?? '').trim();
  if (!key) return null;
  if (capabilityMap.has(key)) {
    const item = capabilityMap.get(key);
    return {
      type: 'capability',
      item,
      related: {
        recipes: listRecipes({ capability: key }),
        styles: (item.styles || []).map((sid) => styleMap.get(sid)).filter(Boolean),
        sources: (item.sources || []).map((sid) => sourceMap.get(sid)).filter(Boolean),
      },
    };
  }
  if (styleMap.has(key)) {
    const item = styleMap.get(key);
    return {
      type: 'style',
      item,
      related: {
        group: groupMap.get(item.group) || null,
        refs: (item.refs || []).map((sid) => sourceMap.get(sid)).filter(Boolean),
        capabilities: CAPABILITIES.filter((cap) => (cap.styles || []).includes(key)),
      },
    };
  }
  if (recipeMap.has(key)) {
    const item = recipeMap.get(key);
    return {
      type: 'recipe',
      item,
      related: {
        capability: capabilityMap.get(item.capability) || null,
        styles: (item.styles || []).map((sid) => styleMap.get(sid)).filter(Boolean),
        primarySource: componentSourceMap.get(item.primarySource) || null,
        compatibleSources: (item.compatibleSources || []).map((sid) => componentSourceMap.get(sid)).filter(Boolean),
        stepSources: (item.steps || []).map((step) => step.source).filter(Boolean)
          .filter((sid, i, arr) => arr.indexOf(sid) === i)
          .map((sid) => sourceMap.get(sid)).filter(Boolean),
      },
    };
  }
  if (sourceMap.has(key)) {
    const item = sourceMap.get(key);
    return {
      type: 'source',
      item,
      related: {
        capabilities: CAPABILITIES.filter((cap) => (cap.sources || []).includes(key)),
        recipes: RECIPES.filter((rec) => (rec.primarySource === key) || (rec.compatibleSources || []).includes(key)),
        styles: STYLES.filter((style) => (style.refs || []).includes(key)),
      },
    };
  }
  return null;
}

const MODE_PATTERNS = {
  replicate: /(复刻|仿制|仿照|照着|照搬|照抄|模仿|还原|复现|同款|克隆|抄一下|\b(?:clone|replicate|recreate|pixel[- ]?perfect|same as)\b|\bcopy (?:this|that|the) (?:web|site|page|component|design|layout)|做成(?:和|像).{0,12}(?:一样|同款))/i,
  innovate: /(创新|创意|原创|大胆|开创|全新|新设计|重新设计|从零|设计一套|设计一个|打造|融合|混搭|启发|灵感|creative|innovate|original|bold|fresh|from scratch|inspir)/i,
};

export function inferUiMode(request = '', explicit) {
  if (explicit && UI_MODES.includes(explicit)) {
    return { mode: explicit, routedBy: 'explicit', reason: `调用方指定 ${explicit} 模式` };
  }
  if (explicit) throw new Error(`未知 UI 模式：${explicit}`);
  const raw = String(request ?? '').replace(/https?:\/\/[^\s<>"'`，。；、“”‘’！？（）【】)\]]+/gi, '');
  const affirmative = raw.replace(/(?:不(?:要|用|必)?|别|禁止)\s*(?:直接|照着)?\s*(?:复刻|仿照|照抄|照搬|模仿|还原|复制|原创|创新)/gi, '')
    .replace(/(?:don['’]t|do not|never|no)\s+(?:directly\s+)?(?:copy|clone|replicate|recreate)\b/gi, '');
  const replicate = MODE_PATTERNS.replicate.test(affirmative);
  const innovate = MODE_PATTERNS.innovate.test(affirmative);
  if (replicate && /原创|创新|innovative|original|innovate/i.test(affirmative)) {
    return { mode: null, routedBy: 'ambiguous', reason: '需求同时明确提出复刻和创新，请确认以还原还是原创为目标' };
  }
  if (replicate) {
    return { mode: 'replicate', routedBy: 'keyword', reason: '需求含复刻/仿照/同款等明确复刻意图' };
  }
  if (innovate) {
    return { mode: 'innovate', routedBy: 'keyword', reason: '需求含创新/创意/原创/大胆等创新意图' };
  }
  return { mode: 'innovate', routedBy: 'default', reason: '未出现明确复刻意图，默认走创新模式' };
}

const CAPABILITY_SYNONYMS = {
  'landing-hero-bento': ['中转站', 'api中转', 'api 中转', '官网', '首页', '落地'],
  'pricing-table': ['充值', '定价', '价格', '套餐', '计费', 'balance', '额度', '购买', '中转站'],
  'marketing-sections': ['介绍', '特性', '功能', '营销', '宣传'],
  'testimonial-wall': ['评价', '客户', '案例'],
  'faq-footer': ['faq', '常见问题', '帮助'],
  'saas-dashboard-shell': ['中转站', 'api', '控制台', 'console', '仪表盘', '后台', '平台', '管理', '总览', '概览'],
  'data-table-filters': ['token', '用量', '统计', '日志', '记录', '请求', '调用记录', '文档', '中转站'],
  'settings-form': ['设置', '账户', '个人资料'],
  'auth-onboarding': ['登录', '注册', 'key', '密钥', '令牌', 'api key', 'apikey', '账号', '中转站'],
  'ai-chat-workbench': ['api 调试', 'playground', '调试', '测试台', '对话'],
  'ai-prompt-composer': ['prompt', '提示词'],
  'ai-empty-loading-states': ['空状态', '加载'],
  'tool-call-timeline': ['工具调用', '时间线', '执行'],
  'background-effects': ['背景', '光效', '氛围'],
  'micro-interactions': ['微交互', 'hover'],
  'component-motion': ['动效', '动画', '转场'],
};

export function inferCapabilities({ request = '', limit = 6, fallback = 'landing-hero-bento' } = {}) {
  const raw = text(request);
  const ranked = CAPABILITIES.map((cap) => {
    let score = 0;
    for (const keyword of [...(cap.keywords || []), ...(CAPABILITY_SYNONYMS[cap.id] || [])]) {
      const term = text(keyword);
      if (term && raw.includes(term)) score += term.length >= 2 ? 3 : 1;
    }
    if (raw.includes(cap.id)) score += 5;
    if (raw.includes(text(cap.title))) score += 4;
    return { cap, score };
  }).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || CAPABILITIES.indexOf(a.cap) - CAPABILITIES.indexOf(b.cap));
  if (!ranked.length) return [resolveCapability(fallback)].filter(Boolean);
  return ranked.slice(0, limit).map((item) => item.cap);
}

const scopeLabel = (scope) => ({ component: '组件设计', site: '全站设计', both: '组件 + 全站' }[scope] || scope);
const splitList = (value) => (Array.isArray(value) ? value : String(value ?? '').split(/[,，\n]/))
  .map((item) => String(item).trim()).filter(Boolean);

export function selectReplicateWorks({ request = '', scope = 'both', capability, style, records, workSources = [], limit = 6, diverse = false } = {}) {
  if (!REPLICATE_SCOPES.includes(scope)) throw new Error(`scope 须为 ${REPLICATE_SCOPES.join(' / ')}`);
  const capabilityIds = capability ? [entity(capability, resolveCapability, '能力').id] : [];
  const taskQuery = diverse && /(?:api\s*中转|api\s*(?:relay|proxy|gateway))/i.test(request)
    ? `${request}；接口文档、表格筛选、比较、导航` : request;
  const options = { request: taskQuery, records, sources: [...SOURCES, ...workSources], capabilityIds, styleId: style, limit, diverse };
  return (scope === 'both' ? ['site', 'component'] : [scope]).flatMap((kind) => findUiWorks({ ...options, scope: kind }));
}

const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const identifyWorks = (works) => works.map(({ id, url, scope, sourceId }) => [id, url, scope, sourceId]);
const requiredScopes = (scope) => scope === 'both' ? ['site', 'component'] : [scope];

function resolveWorkIds(args = {}) {
  const ids = new Set();
  if (args.workId) ids.add(String(args.workId).trim());
  for (const id of splitList(args.workIds || [])) ids.add(id);
  if (Array.isArray(args.works)) for (const item of args.works) {
    if (typeof item === 'string') ids.add(item.trim());
    else if (item?.id) ids.add(String(item.id).trim());
  }
  return [...ids].filter(Boolean);
}

function buildReplicateMd({ works, replicate, preflight, cap, sty, rec }) {
  const lines = [];
  lines.push('');
  lines.push('## 复刻模式（replicate）');
  lines.push(`- 复刻范围: ${scopeLabel(replicate.scope)}`);
  lines.push(`- 能力/风格/配方: \`${cap.id}\` / \`${sty.id}\` / \`${rec.id}\``);
  lines.push('- 复刻策略: ' + REPLICATE_POLICY);
  lines.push('- 复刻作品:');
  for (const work of works) {
    lines.push(`  - [${work.scope}] ${work.name} (${work.url}) — ${work.whyMatched}`);
  }
  lines.push('- 复刻步骤:');
  for (const [index, step] of replicate.steps.entries()) lines.push(`  ${index + 1}. ${step}`);
  lines.push('', '### 参考规格：逐作品 / 视口 / 状态');
  for (const capture of replicate.specification) {
    const { workId, viewport, screenshot, measurements, appearance, interactions, noInteraction } = capture;
    lines.push(`- ${workId} · ${viewport.width}×${viewport.height} · 截图 ${screenshot}`, `  - 静态目标: ${JSON.stringify(measurements)}`);
    if (appearance) lines.push(`  - CSS 样式: ${JSON.stringify(appearance)}`);
    for (const item of interactions || []) lines.push(`  - ${item.name}: ${JSON.stringify({ trigger: item.trigger, durationMs: item.durationMs, delayMs: item.delayMs, easing: item.easing, reducedMotion: item.reducedMotion, samples: item.samples })}`);
    if (noInteraction) lines.push(`  - 未观察到交互: ${noInteraction.note}`);
  }
  lines.push('', '### 人工视觉验收（不包含在结构化检查中）', ...replicate.checkpoints.map((item) => `- [ ] ${item}`));
  if (replicate.warnings.length) {
    lines.push('- 注意:');
    for (const warning of replicate.warnings) lines.push(`  - ${warning}`);
  }
  if (!preflight.ok) {
    lines.push('- 闸门未通过:');
    for (const error of preflight.errors) lines.push(`  - ✗ [${error.group}] ${error.message}`);
  }
  lines.push('');
  return lines.join('\n');
}

function buildReplicateResult({ args, routeInfo, scope, works }) {
  const cap = args.capability
    ? entity(args.capability, resolveCapability, '能力')
    : inferCapabilities({ request: args.request || '' })[0];
  const rec = args.recipe ? entity(args.recipe, resolveRecipe, '配方') : entity(cap.recipes?.[0], resolveRecipe, '配方');
  const sty = pickDefaultStyle(cap, rec, args.style);
  if (args.project?.primarySource && args.project.primarySource !== rec.primarySource) throw new Error('复刻配方与项目现有主套件不一致');
  const implementationRecipe = { ...rec, steps: rec.steps.filter((step) => step.action !== 'scaffold' && !resolveSource(step.source)?.kind?.includes('inspiration')) };
  const base = composeUiDesign({ capability: cap, style: sty, recipe: implementationRecipe, project: args.project || {} });
  base.plan.styleTokens = { mappingHint: '以确认作品的取证值为准，不用风格卡覆盖参考。' };
  const compatible = new Set([rec.primarySource, ...(rec.compatibleSources || [])]);
  const issues = [];
  for (const work of works) {
    if (work.scope === 'component' && !compatible.has(work.sourceId)) {
      issues.push({ group: '设计系统', code: 'reference-only', message: `${work.name} 只作视觉样板，用项目主套件 ${rec.primarySource} 重建，不安装另一套基础控件。` });
    }
  }
  const preflight = { ...base.preflight, notes: [...base.preflight.notes, ...issues] };
  const baseline = checkReplicaEvidence({ works, evidence: args.evidence });
  const verification = args.implementation === undefined ? null
    : compareReplicaEvidence({ works, evidence: args.evidence, implementation: args.implementation });
  const replicate = {
    mode: 'replicate',
    scope,
    scopeLabel: scopeLabel(scope),
    works,
    policy: REPLICATE_POLICY,
    steps: [
      `确认复刻对象为${scopeLabel(scope)}：${works.map((work) => work.name).join('、')}`,
      '直接抓取所选作品，复刻其版式比例、网格与留白、字体层级、色彩、表面质感、动效节奏与组件组合',
      '把第三方色板、字体、圆角、阴影与动效时长映射到项目 CSS 变量/token，不硬编码第三方色值',
      '把 Logo、文案与图片/插画替换为项目自身内容，不复刻业务数据与受保护素材',
      '基础控件仍按成套规则来自主套件与兼容扩展；只取视觉与版式，不引入第二套设计系统',
      '按 DESIGN.md 的官方渠道命令接入后，在浏览器验收 375px、对比度、键盘、空/加载态与 prefers-reduced-motion',
    ],
    warnings: scope === 'component'
      ? ['组件复刻只替换该组件/组件组的视觉表现，圆角、描边、字重、间距与颜色必须映射项目 token，不得借此引入第二套基础控件体系。']
      : [],
    systemCheck: { ok: preflight.ok, notes: issues },
    baseline,
    roles: works.map((work) => ({ workId: work.id, role: work.scope === 'site' ? 'site-backbone' : 'component-reference' })),
    specification: baseline.ok ? args.evidence : [],
    evidenceSpec: {
      viewportWidths: REPLICA_VIEWPORT_WIDTHS,
      captureFields: ['workId', 'url（两侧均填写确认的参考 URL）', 'viewport:{width,height}', 'screenshot', 'measurements:{target:{x,y,width,height,...}}', 'appearance?:{target:{CSS 属性:实测字符串}}（仅填写可比较的检查点，排除有意品牌差异）'],
      interactionFields: ['name', 'trigger:{type,target,deltaY?,key?}', 'durationMs', 'delayMs', 'easing', 'reducedMotion: reduced|unchanged|not-applicable', 'samples:{start,intermediate,end}（每项 {atMs,measurements}）'],
      noInteraction: { observed: true, note: '仅在实际检查后填写；没有访问或测量就保留未验证。' },
      instruction: '按用户确认的视图、断点和安全触发取证；全站覆盖代表性页面与导航路线，组件覆盖相关实际状态。禁止自动提交表单或采集未经授权的页面。',
    },
    tolerances: REPLICA_TOLERANCES,
    checkpoints: ['桌面 1440 与移动 375，同一视口高度、缩放和主题；必要时补查断点两侧', '同视图检查字体、颜色、边框、阴影、折叠和溢出；保留截图对照', '核验关键状态与触控、键盘、交互焦点及减少动态效果', '记录自有品牌与文案带来的有意差异，逐区对照；不以整页像素差代替人工验收'],
  };
  if (!baseline.ok || !preflight.ok) return {
    ok: preflight.ok && args.evidence === undefined, action: 'route', mode: 'replicate',
    stage: 'reference-evidence', scope, works, replicate, preflight, baseline, verification,
  };
  const md = buildReplicateMd({ works, replicate, preflight, cap, sty, rec });
  return {
    ...base,
    ok: preflight.ok && (!verification || verification.status === 'pass'),
    action: 'route',
    mode: 'replicate',
    routedBy: routeInfo.routedBy,
    reason: routeInfo.reason,
    stage: verification ? 'verification' : 'plan',
    scope,
    works,
    replicate,
    baseline,
    verification,
    preflight,
    stats: preflight.stats,
    designMd: `# UI Design · ${cap.title}\n\n- 主套件：${rec.primarySource}（${rec.systemPolicy}）\n- ${base.plan.styleTokens.mappingHint}\n${md}`,
  };
}

const PARTS = {
  buttons: ['Button', ['primary', 'secondary', 'icon', 'destructive'], '焦点、禁用与等待反馈一致'],
  inputs: ['FieldControl', ['input', 'select', 'search', 'switch'], '统一高度、间距与焦点环'],
  forms: ['FormSection', ['default', 'inline'], '统一校验、提交与取消'],
  tables: ['DataTable', ['default', 'compact'], '统一筛选、分页、排序与空态'],
  navigation: ['Navigation', ['sidebar', 'tabs', 'breadcrumbs'], '当前项、折叠与键盘路径一致'],
  overlays: ['Overlay', ['dialog', 'drawer', 'menu', 'toast'], '保留焦点管理与关闭反馈'],
  docs: ['DocSection', ['reference', 'example'], '统一代码块、锚点和排版层级'],
  feedback: ['FeedbackState', ['empty', 'loading', 'error', 'success'], '状态明确且可访问'],
  motion: ['MotionPreset', ['feedback', 'reveal', 'reduced'], '映射动效 token，遵循 prefers-reduced-motion'],
  signature: ['SignaturePattern', ['default', 'compact'], '用同套 primitives 和 token 实现原创交互'],
};
const hasText = (value) => typeof value === 'string' && Boolean(value.trim());
const validBinding = (part, source) => part?.source === source && hasText(part.id) && hasText(part.rule)
  && Array.isArray(part.variants) && part.variants.length > 0 && part.variants.every(hasText)
  && (part.status === 'planned' || (part.status === 'bound' && hasText(part.path)));

function bindComponents(system, previous, supplied = {}) {
  if (!supplied || typeof supplied !== 'object' || Array.isArray(supplied)
    || Object.keys(supplied).some((key) => !Object.hasOwn(PARTS, key))) throw new Error('未知项目组件绑定');
  const parts = Object.fromEntries(Object.entries(PARTS).map(([key, [id, variants, rule]]) => {
    const prior = previous ? previous.parts[key] : { id, variants, rule, source: system.primarySource, status: 'planned' };
    if (!validBinding(prior, system.primarySource)) throw new Error(`契约组件绑定无效：${key}`);
    if (!Object.hasOwn(supplied, key)) return [key, prior];
    const update = supplied[key];
    const part = { ...prior, ...update, status: 'bound' };
    if (!validBinding(part, system.primarySource)) throw new Error(`组件须绑定到主套件且提供实际路径：${key}`);
    if (prior.status === 'bound' && ['id', 'path', 'variants', 'rule'].some((field) => JSON.stringify(prior[field]) !== JSON.stringify(part[field]))) throw new Error(`不能改写已绑定组件：${key}`);
    return [key, part];
  }));
  return { ...system, parts };
}

function normalizePages(input = []) {
  return input.map((page) => {
    const name = typeof page === 'string' ? page.trim() : String(page?.name || '').trim();
    if (!name) throw new Error('页面必须提供名称');
    const capability = page?.capability ? entity(page.capability, resolveCapability, '能力') : inferCapabilities({ request: name })[0];
    const id = page?.id || (ID_PATTERN.test(text(name)) ? text(name) : `page-${fingerprint(text(name)).slice(0, 12)}`);
    if (!ID_PATTERN.test(id)) throw new Error(`页面 ID 无效：${id}`);
    return { id, name, capability: capability.id };
  });
}

function buildInnovationMd({ innovation, designContract, pages, contractApplied }) {
  const lines = [];
  lines.push('');
  lines.push('## 创新模式（innovate）');
  lines.push('- 路由依据: ' + innovation.reason);
  lines.push('- 创新策略: ' + INNOVATE_POLICY);
  const { direction, inspiration } = innovation;
  lines.push(`- 推荐方向: ${direction.name} — ${innovation.recommendation}`);
  lines.push(`- 信息架构: ${direction.structure}`);
  lines.push(`- 创意组件: ${direction.signature}`);
  lines.push(`- 取舍: ${direction.tradeoff}`);
  for (const transfer of direction.transfers) {
    const work = inspiration.references.find(({ id }) => id === transfer.workId);
    lines.push(`- ${work.name} (${work.url}) → ${transfer.observation}；任务：${transfer.task}；重组：${transfer.adaptation}；验收：${transfer.check}`);
  }
  lines.push('- 续作验收: ' + designContract.acceptance.join('；'));
  lines.push('- 成套组件契约:');
  for (const [part, item] of Object.entries(designContract.components.parts)) {
    if (!item) continue;
    lines.push(`  - ${part}: \`${item.id}\` (${item.status === 'bound' ? item.path : '待绑定'}) · ${item.variants.join(' / ')} — ${item.rule}`);
  }
  lines.push('- 页面蓝图:');
  for (const [index, page] of pages.entries()) {
    lines.push(`  ${index + 1}. ${page.name} — 能力 \`${page.capability}\`，复用设计契约中的按钮/表单/表格/导航/文档组件与 token${page.appended ? '（续作新页面）' : ''}`);
  }
  if (contractApplied) lines.push('- 契约续作: 本次新增页面沿用既有设计契约，不另起设计系统或控件思路');
  lines.push('- 多页面延续规则:');
  for (const rule of designContract.extensionRules) lines.push(`  - ${rule}`);
  lines.push('');
  lines.push('## 设计契约（design-contract.json，后续新页面必须沿用）');
  lines.push('```json');
  lines.push(JSON.stringify(designContract, null, 2));
  lines.push('```');
  lines.push('');
  return lines.join('\n');
}

function validateDirection(direction, references, scope) {
  const byId = new Map(references.map((work) => [work.id, work]));
  if (!['name', 'structure', 'signature', 'tradeoff'].every((key) => hasText(direction?.[key]))
    || !Array.isArray(direction.transfers) || direction.transfers.length < 2) throw new Error('每条方向需含名称、信息架构、创意组件、取舍与至少两条跨域迁移');
  const used = direction.transfers.map((item) => {
    const work = byId.get(item?.workId);
    if (!work || !['observation', 'task', 'adaptation', 'check'].every((key) => hasText(item[key]))) throw new Error('迁移记录须引用候选作品，并写明实看观察、用户任务、重组方式与验收');
    return work;
  });
  if (new Set(used.map((work) => text(work.industry))).size < 2) throw new Error('每条方向须跨至少两个领域，不得以单个作品为骨架');
  if (requiredScopes(scope).some((kind) => !used.some((work) => work.scope === kind))) throw new Error('原创方向必须引用已确认范围内的作品');
}

function readDirections(directions, references, scope) {
  if (!Array.isArray(directions) || directions.length !== 2) throw new Error('需要两条不同的原创方向');
  for (const direction of directions) validateDirection(direction, references, scope);
  if (['name', 'structure', 'signature'].some((key) => text(directions[0][key]) === text(directions[1][key]))) throw new Error('两条方向的信息架构与创意组件不能相同');
  return directions;
}

function buildInnovationResult({ args, routeInfo, shortlist }) {
  const request = args.request;
  const contract = args.contract ?? null;
  let directions, selected;
  if (contract) {
    if (contract.schemaVersion !== 2 || contract.mode !== 'innovate' || !REPLICATE_SCOPES.includes(contract.scope)
      || !resolveCapability(contract.capabilityId) || !resolveStyle(contract.styleId) || !resolveRecipe(contract.recipeId) || !Array.isArray(contract.pages)
      || !contract.components?.parts || !contract.tokens?.names || !Array.isArray(contract.extensionRules) || !Array.isArray(contract.acceptance)
      || !contract.layout || !contract.motion || !contract.direction || !Array.isArray(contract.references)
      || !contract.references.every((ref) => hasText(ref?.id) && hasText(ref.name) && hasText(ref.industry) && /^https:\/\//.test(ref.url))) throw new Error('设计契约无效；请使用既有项目导出的 v2 契约');
    validateDirection(contract.direction, contract.references, contract.scope);
    if ((args.style && args.style !== contract.styleId) || (args.recipe && args.recipe !== contract.recipeId)) throw new Error('新增页面不能改写既有风格或主套件配方');
    selected = contract.direction;
  } else {
    const research = {
      references: shortlist,
      instruction: '打开具体作品，按发现、阅读、对比、排错、筛选等任务观察；撰写两条信息架构不同的原创方向，做可用的创意组件，不把任何一个站点当骨架。标明观察、重组、取舍、可操作的验收。',
      directionFields: { name: '名称', structure: '信息架构与导航', signature: '有实际用途的原创组件与反馈', tradeoff: '对用户的收益和成本', transfers: ['workId', 'observation', 'task', 'adaptation', 'check'] },
    };
    const sufficient = new Set(shortlist.map((ref) => ref.industry)).size >= 2 && requiredScopes(args.scope).every((kind) => shortlist.some((ref) => ref.scope === kind));
    if (!sufficient) return { ok: true, action: 'route', mode: 'innovate', scope: args.scope, stage: 'need-works', research };
    if (!args.directions) return { ok: true, action: 'route', mode: 'innovate', scope: args.scope, stage: 'design-directions', research };
    directions = readDirections(args.directions, shortlist, args.scope);
    if (![0, 1].includes(args.selectedDirection)) throw new Error('请在 selectedDirection 中给出推荐方向索引 0 或 1');
    if (typeof args.recommendation !== 'string' || !args.recommendation.trim()) throw new Error('需说明为什么推荐这一原创方向');
    selected = directions[args.selectedDirection];
  }
  const inferred = inferCapabilities({ request });
  const apiRelay = /(?:api\s*中转|api\s*(?:relay|proxy|gateway))/i.test(request);
  const defaultCap = apiRelay && args.scope !== 'component' ? 'saas-dashboard-shell' : inferred[0];
  const cap = entity(contract?.capabilityId || args.capability || defaultCap, resolveCapability, '能力');
  const matched = [cap, ...inferred.filter((item) => item.id !== cap.id)];
  const existingRecipe = args.project?.primarySource && cap.recipes?.find((id) => resolveRecipe(id)?.primarySource === args.project.primarySource);
  const recipe = entity(contract?.recipeId || args.recipe || existingRecipe || cap.recipes?.[0], resolveRecipe, '配方');
  if (args.project?.primarySource && args.project.primarySource !== recipe.primarySource) throw new Error('所选配方与项目现有主套件不一致，请改用对应配方');
  if (contract && (contract.designSystem?.primarySource !== recipe.primarySource || contract.designSystem?.systemPolicy !== recipe.systemPolicy
    || JSON.stringify(contract.designSystem?.compatibleSources) !== JSON.stringify(recipe.compatibleSources))) throw new Error('契约与原配方的设计系统不一致');
  const reuse = Boolean(contract || args.project?.primarySource);
  const rec = { ...recipe, steps: reuse
    ? [
      { action: 'reuse-project-components', ref: '先读取项目中的实际组件路径、变体、状态与 token，不重复安装', gate: 'free' },
      { action: 'scaffold', ref: contract ? '只实现本次确认范围，不改动既有页面或组件系统' : selected.structure, gate: 'free' },
      { action: 'verify', ref: '核对共享界面与本次改动', checks: ['contrast', 'keyboard', 'responsive-375', 'reduced-motion'], gate: 'free' },
    ]
    : recipe.steps.map((step) => step.action === 'scaffold' ? { ...step, ref: args.scope === 'component' ? selected.signature : selected.structure } : step) };
  const base = composeUiDesign({ capability: cap, style: contract?.styleId || args.style, recipe: rec, project: args.project || {} });
  const sty = entity(base.style.id, resolveStyle, '风格');
  const { primarySource, compatibleSources, systemPolicy, systemRule } = rec;
  const designSystem = { primarySource, compatibleSources, systemPolicy, systemRule };
  const components = bindComponents(designSystem, contract?.components, args.bindings);
  const requested = normalizePages(typeof args.pages === 'string' ? splitList(args.pages) : args.pages);
  const oldPages = normalizePages(contract?.pages);
  const knownPages = new Map(oldPages.map((page) => [page.id, page]));
  if (knownPages.size !== oldPages.length) throw new Error('契约有重复页面 ID');
  if (args.scope === 'component' && requested.length) throw new Error('组件范围不可新增页面；请确认全站或组件 + 全站范围');
  const pages = [];
  const requestedPages = requested.length || contract || args.scope === 'component'
    ? requested : matched.map((item) => ({ id: item.id, name: item.title, capability: item.id }));
  for (const page of requestedPages) {
    const existing = knownPages.get(page.id);
    if (existing) {
      if (existing.name !== page.name || existing.capability !== page.capability) throw new Error(`页面 ID ${page.id} 与既有定义冲突`);
      continue;
    }
    knownPages.set(page.id, page);
    pages.push({ ...page, deliverable: resolveCapability(page.capability).deliverable, primarySource,
      components: Object.fromEntries(Object.entries(components.parts).map(([key, part]) => [key, part.id])), appended: Boolean(contract) });
  }
  if (contract && !pages.length && !args.bindings) {
    return { ok: true, action: 'route', mode: 'innovate', scope: args.scope, stage: 'confirm-pages', designContract: contract,
      needsUserConfirmation: { field: 'pages', question: requested.length ? '这些页面已在契约中，请提供要新增的页面。' : '请提供要新增的页面名称或 {id, name, capability}。' } };
  }
  const used = new Set(selected.transfers.map((item) => item.workId));
  const references = contract?.references || shortlist.filter((work) => used.has(work.id));
  const innovation = {
    mode: 'innovate', reason: routeInfo.reason, policy: INNOVATE_POLICY, direction: selected,
    directions, selectedDirection: args.selectedDirection, recommendation: contract?.recommendation || args.recommendation,
    matchedCapabilities: matched.map(compactCapability),
    inspiration: { references },
  };
  const tokenNames = Object.fromEntries(Object.entries({ palette: '--color-surface', type: '--font-ui', radius: '--radius-control',
    spacing: '--space-controls', elevation: '--shadow-overlay', duration: '--motion-feedback', easing: '--ease-feedback' })
    .map(([key, fallback]) => [key, args.project?.tokenMap?.[key] ?? fallback]));
  if (!contract && Object.values(tokenNames).some((value) => typeof value !== 'string' || !/^--[\w-]+$/.test(value))) throw new Error('tokenMap 必须使用 CSS 自定义属性名');
  if (contract && Object.entries(args.project?.tokenMap || {}).some(([key, value]) => contract.tokens.names?.[key] !== value)) throw new Error('新增页面不能重定义已有 token');
  const designContract = {
    ...(contract || {
      schemaVersion: 2, name: args.project?.name || cap.title, mode: 'innovate', scope: args.scope,
      capabilityId: cap.id, recipeId: rec.id, styleId: sty.id, designSystem, direction: selected, references,
      recommendation: args.recommendation,
      tokens: { names: tokenNames, style: sty.anatomy, projectNames: args.project?.tokens || [] },
      layout: { structure: selected.structure, breakpointCheck: 375 },
      motion: { reducedMotion: '保留信息和状态反馈，取消非必要动效', states: ['hover', 'focus-visible', 'disabled', 'loading', 'empty', 'error'] },
      acceptance: ['375px 不横溢', '键盘路径与焦点', 'WCAG AA 对比度', '减少动态效果', ...selected.transfers.map((item) => item.check)],
      extensionRules: ['新增页面先查实际组件路径、变体与 token，禁止第二套基础控件', '新创意组件以主套件原语组合，验收后登记路径，不改写既有绑定'],
    }),
    components,
    pages: [...knownPages.values()],
  };
  const md = buildInnovationMd({ innovation, designContract, pages, contractApplied: Boolean(contract) });
  return {
    ...base,
    ok: base.preflight.ok,
    action: 'route',
    mode: 'innovate',
    routedBy: routeInfo.routedBy,
    reason: routeInfo.reason,
    stage: 'plan',
    matchedCapabilities: matched.map(compactCapability),
    innovation,
    pages,
    designContract,
    contractApplied: Boolean(contract),
    designMd: base.designMd + md,
  };
}

export function routeUiDesign(args = {}) {
  const request = String(args.request || args.q || '').trim();
  try {
    const routeInfo = inferUiMode(request, args.mode || (args.contract ? 'innovate' : undefined));
    if (!routeInfo.mode) return { ok: true, action: 'route', stage: 'confirm-mode', needsUserConfirmation: { field: 'mode', question: routeInfo.reason, options: UI_MODES } };
    if (args.contract && routeInfo.mode !== 'innovate') throw new Error('创新契约只能用于创新模式续作');
    const contractScope = args.contract?.scope;
    const scope = args.scope || (contractScope === 'component' && args.pages?.length ? undefined : contractScope);
    if (scope && !REPLICATE_SCOPES.includes(scope)) throw new Error('未知设计范围');
    if (!scope) return {
      ok: true, action: 'route', ...routeInfo, stage: 'confirm-scope',
      needsUserConfirmation: {
        field: 'scope', question: '请确认本次范围：组件设计、全站设计，还是组件 + 全站？',
        options: [
          { value: 'component', label: '组件设计', description: '按钮、表格、卡片与交互等局部设计' },
          { value: 'site', label: '全站设计', description: '页面结构、导航、跨页面及响应式设计' },
          { value: 'both', label: '组件 + 全站', description: '全站骨架与关键组件同时设计' },
        ],
      },
    };
    if (args.contract) return buildInnovationResult({ args: { ...args, request, scope }, routeInfo, shortlist: [] });
    const validation = validateUiWorks(args.records ?? [], [...SOURCES, ...(args.workSources || [])]);
    if (!validation.ok) throw new Error(validation.errors.join('；'));
    const shortlist = selectReplicateWorks({ request, scope, capability: args.capability, style: args.style, records: args.records, workSources: args.workSources, diverse: routeInfo.mode === 'innovate' });
    if (routeInfo.mode === 'replicate') {
      const selectionKey = fingerprint([request, scope, identifyWorks(shortlist)]);
      const workIds = resolveWorkIds(args);
      const works = workIds.map((id) => shortlist.find((work) => work.id === id)).filter(Boolean);
      const missingScopes = requiredScopes(scope).filter((kind) => !shortlist.some((work) => work.scope === kind));
      if (missingScopes.length) return { ok: true, action: 'route', mode: 'replicate', scope, stage: 'need-works', candidates: shortlist, missingScopes, message: '没有对应的具体作品，请提供作品链接或已归档条目；来源目录不能充当作品。' };
      const siteWorks = works.filter((work) => work.scope === 'site');
      const complete = works.length === workIds.length && requiredScopes(scope).every((kind) => works.some((work) => work.scope === kind))
        && new Set(siteWorks.map((work) => new URL(work.url).origin)).size <= 1;
      const referenceKey = fingerprint([selectionKey, identifyWorks(works)]);
      const changed = (args.referenceKey && args.referenceKey !== referenceKey) || ((args.evidence || args.implementation) && args.referenceKey !== referenceKey);
      if (!complete || args.selectionKey !== selectionKey || changed) return {
        ok: !workIds.length, action: 'route', mode: 'replicate', scope, stage: 'confirm-work', selectionKey,
        needsUserConfirmation: {
          field: 'workIds', candidates: shortlist,
          question: scope === 'both' ? '请分别确认站级骨架和至少一个组件覆盖作品。' : `请确认作为${scopeLabel(scope)}蓝本的具体作品。`,
        },
      };
      return { ...buildReplicateResult({ args: { ...args, request }, routeInfo, scope, works }), selectionKey, referenceKey };
    }
    return buildInnovationResult({ args: { ...args, request }, routeInfo, shortlist });
  } catch (error) {
    return { ok: false, action: 'route', error: String(error?.message || error) };
  }
}

function parseTemplates(selection) {
  const { capability, style, recipe } = selection;
  return {
    capability: compactCapability(capability),
    style: compactStyle(style),
    recipe: compactRecipe(recipe),
  };
}

export function handleUiDesign(args = {}) {
  const action = String(args.action || '').trim();
  try {
    if (action === 'route') {
      return routeUiDesign(args);
    }
    if (action === 'sources') {
      if (args.id) {
        const source = resolveSource(args.id);
        if (!source) return { ok: false, error: `未知来源：${args.id}；可用 action=sources 查看列表` };
        const officialGated = describeOfficialChannels(source).some((channel) => channel.auth === true || channel.requiresPaid === true || channel.paid?.requiresPaid === true);
        return {
          ok: true,
          action,
          source,
          related: findAny(source.id).related,
          gateNote: source.kind === 'inspiration'
            ? '来源目录用于发现作品，不代表复用授权。使用需登录的官方渠道前请先征得用户同意。'
            : source.price === 'paid' || source.access?.auth || officialGated
              ? '付费/需授权来源：实际使用前必须说明费用与授权并等待用户确认；官方渠道中的付费/登录项同样需逐项确认。'
              : '仅使用免费部分；freemium 付费项需另行确认。',
        };
      }
      const sources = listSources({ kind: args.kind || '', price: args.price || '', query: args.q || '' });
      return {
        ok: true,
        action,
        total: sources.length,
        sources: args.full ? sources : sources.map(compactSource),
      };
    }
    if (action === 'capabilities') {
      if (args.id) {
        const cap = resolveCapability(args.id);
        if (!cap) return { ok: false, error: `未知能力：${args.id}；可用 action=capabilities 查看列表` };
        return {
          ok: true,
          action,
          capability: cap,
          recipes: listRecipes({ capability: cap.id }).map((rec) => ({ ...compactRecipe(rec), steps: rec.steps })),
          styles: (cap.styles || []).map((sid) => styleMap.get(sid)).filter(Boolean).map((sty) => ({
            ...compactStyle(sty), anatomy: sty.anatomy, promptFragment: sty.promptFragment,
          })),
          sources: (cap.sources || []).map((sid) => sourceMap.get(sid)).filter(Boolean).map(compactSource),
        };
      }
      const caps = listCapabilities({ query: args.q || '' });
      return { ok: true, action, total: caps.length, capabilities: caps.map(compactCapability) };
    }
    if (action === 'search') {
      const q = String(args.q || args.query || '').trim();
      if (!q) return { ok: false, error: 'search 需要 q 关键词' };
      const result = searchLibrary(q);
      return {
        ok: true,
        action,
        query: q,
        capabilities: result.capabilities.map(compactCapability),
        styles: result.styles.map(compactStyle),
        sources: result.sources.map(compactSource),
        recipes: result.recipes.map(compactRecipe),
      };
    }
    if (action === 'brief') {
      if (!args.capability) return { ok: false, error: 'brief 需要 capability' };
      const cap = entity(args.capability, resolveCapability, '能力');
      const rec = args.recipe
        ? entity(args.recipe, resolveRecipe, '配方')
        : entity(cap.recipes?.[0], resolveRecipe, '配方');
      const sty = pickDefaultStyle(cap, rec, args.style);
      const preflight = checkUiDesignPlan({ capability: cap, style: sty, recipe: rec, project: args.project || {}, sources: SOURCES });
      const brief = buildBrief({ cap, sty, rec });
      return {
        ok: preflight.ok,
        action,
        capability: { id: cap.id, title: cap.title },
        style: { id: sty.id, name: sty.name, nameEn: sty.nameEn, group: sty.group },
        recipe: { id: rec.id, title: rec.title, primarySource: rec.primarySource, compatibleSources: rec.compatibleSources },
        brief,
        preflight,
        stats: preflight.stats,
      };
    }
    if (action === 'plan') {
      if (!args.capability) return { ok: false, error: 'plan 需要 capability' };
      const result = composeUiDesign({
        capability: args.capability,
        style: args.style || undefined,
        recipe: args.recipe || undefined,
        project: args.project || {},
      });
      return {
        ok: result.ok,
        action,
        capability: result.capability,
        style: result.style,
        recipe: result.recipe,
        brief: result.brief,
        plan: result.plan,
        preflight: result.preflight,
        stats: result.stats,
        designMd: result.designMd,
      };
    }
    if (action === 'gate') {
      if (!args.capability) {
        const validation = validateLibrary();
        return { ok: validation.ok, action, mode: 'library', validation };
      }
      const preflight = preflightSelection({
        capability: args.capability,
        style: args.style || undefined,
        recipe: args.recipe || undefined,
        project: args.project || {},
      });
      return {
        ok: preflight.ok,
        action,
        mode: 'selection',
        capability: preflight.capability,
        style: preflight.style,
        recipe: preflight.recipe,
        preflight,
        stats: preflight.stats,
      };
    }
    return { ok: false, error: `未知 action：${action || '(空)'}；可用 route / sources / capabilities / search / brief / plan / gate` };
  } catch (error) {
    return { ok: false, action, error: String(error?.message || error) };
  }
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--json') args.json = true;
    else if (key === '--full') args.full = true;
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

function readProject(args) {
  let project = {};
  if (args.project) {
    if (existsSync(args.project)) project = readJson(resolve(args.project));
    else project = { name: args.project };
  }
  if (args.tokens !== undefined) project.tokens = String(args.tokens).split(/[,，]\s*/).map((x) => x.trim()).filter(Boolean);
  if (args.hardcodedColors !== undefined) {
    project.hardcodedColors = String(args.hardcodedColors).split(/[,，]\s*/).map((x) => x.trim()).filter(Boolean);
  }
  return project;
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    fail(String(error.message || error), 2);
  }
  const command = args._[0];
  if (!command) fail('usage: node ui-catalog.mjs route <request> [--mode replicate|innovate] [--scope component|site|both] [--work-id id] [--json] | list | search <q> | show <id> | pick <capability> | compose <capability> | check', 2);

  if (command === 'list') {
    const kind = args._[1] || 'capabilities';
    let items;
    if (kind === 'capabilities') items = listCapabilities({ query: args.q || '' }).map(compactCapability);
    else if (kind === 'styles') items = listStyles({ group: args.group || '', query: args.q || '' });
    else if (kind === 'sources') items = listSources({ kind: args.kind || '', price: args.price || '', query: args.q || '' }).map(compactSource);
    else if (kind === 'recipes') items = listRecipes({ capability: args.capability || '', query: args.q || '' }).map(compactRecipe);
    else fail(`未知列表类型：${kind}；可用 capabilities / styles / sources / recipes`, 2);
    if (args.json) console.log(JSON.stringify(items, null, 2));
    else {
      for (const item of items) {
        if (kind === 'styles') console.log(`${item.id.padEnd(24)} ${String(item.group).padEnd(14)} ${item.name} / ${item.nameEn}`);
        else if (kind === 'sources') console.log(`${item.id.padEnd(18)} ${String(item.kind).padEnd(12)} ${String(item.price).padEnd(9)} ${item.name} — ${item.url}`);
        else if (kind === 'recipes') console.log(`${item.id.padEnd(24)} ${String(item.primarySource).padEnd(14)} ${item.title}`);
        else console.log(`${item.id.padEnd(28)} ${String(item.deliverable).padEnd(12)} ${item.title}`);
      }
      console.error(`共 ${items.length} 项`);
    }
    process.exit(0);
  }

  if (command === 'search') {
    const q = args._.slice(1).join(' ') || args.q;
    if (!q) fail('usage: node ui-catalog.mjs search <关键词> [--json]', 2);
    const result = searchLibrary(q);
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else {
      const print = (label, items) => {
        console.log(`[${label}] ${items.length}`);
        for (const item of items) console.log(`  ${item.id} — ${item.title || item.name || item.nameEn}`);
      };
      print('能力', result.capabilities);
      print('风格', result.styles);
      print('来源', result.sources);
      print('配方', result.recipes);
    }
    process.exit(0);
  }

  if (command === 'show') {
    const id = args._[1] || args.id;
    const found = findAny(id);
    if (!found) fail(`未知标识 "${id || ''}"；可用 ui-catalog.mjs list / search 查看`, id ? 1 : 2);
    if (args.json) console.log(JSON.stringify(found, null, 2));
    else {
      console.log(JSON.stringify(found, null, 2));
    }
    process.exit(0);
  }

  if (command === 'route') {
    const request = args._.slice(1).join(' ') || args.request || args.q || '';
    const inputs = {};
    try {
      for (const key of ['contract', 'records', 'workSources', 'evidence', 'implementation', 'directions', 'bindings']) {
        if (args[key]) inputs[key] = readJson(resolve(args[key]));
      }
    } catch (error) { fail(`JSON 输入读取失败：${error.message}`, 2); }
    const result = routeUiDesign({
      action: 'route',
      request,
      mode: args.mode,
      scope: args.scope,
      workId: args.workId,
      workIds: args.workIds,
      capability: args.capability,
      style: args.style,
      recipe: args.recipe,
      project: readProject(args),
      pages: args.pages,
      selectionKey: args.selectionKey,
      referenceKey: args.referenceKey,
      selectedDirection: args.selectedDirection === undefined ? undefined : Number(args.selectedDirection),
      recommendation: args.recommendation,
      ...inputs,
    });
    if (args.out && result.ok && result.designMd) writeFileSync(resolve(args.out), result.designMd);
    if (args.contractOut && result.ok && result.stage === 'plan' && result.designContract) writeFileSync(resolve(args.contractOut), `${JSON.stringify(result.designContract, null, 2)}\n`);
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else if (result.stage === 'confirm-scope') {
      console.log(`路由: ${result.mode}（${result.reason}）`);
      console.log(result.needsUserConfirmation.question);
      for (const option of result.needsUserConfirmation.options) console.log(`  · ${option.value} — ${option.label}: ${option.description}`);
    } else if (result.stage === 'confirm-work') {
      console.log(`路由: ${result.mode} · 范围 ${result.scope}`);
      console.log(result.needsUserConfirmation.question);
      console.log(`selectionKey: ${result.selectionKey}`);
      for (const candidate of result.needsUserConfirmation.candidates) {
        console.log(`  · [${candidate.scope}] ${candidate.id} ${candidate.name} ${candidate.url} — ${candidate.whyMatched}`);
      }
    } else if (result.stage === 'verification') {
      console.log(`已取证检查点：${result.verification.status}；${result.verification.limitations}`);
      for (const finding of result.verification.findings) console.log(`  · ${finding.workId || ''} ${finding.viewportWidth || ''} ${finding.interaction || ''} ${finding.metric || ''} ${finding.message}`);
    } else if (result.stage === 'reference-evidence') {
      console.log(`referenceKey: ${result.referenceKey}`);
      for (const finding of result.baseline.findings) console.log(`  · ${finding.workId || ''} ${finding.viewportWidth || ''} ${finding.message}`);
      for (const error of result.preflight?.errors || []) console.log(`  · ${error.message}`);
      console.log('请用 --json 查看 replicate.evidenceSpec。');
    } else if (result.research) {
      console.log(result.message || result.research.instruction);
      for (const ref of result.research.references) console.log(`  · [${ref.scope}] ${ref.name} — ${ref.url} (${ref.whyMatched})`);
    } else if (result.needsUserConfirmation) {
      console.log(result.needsUserConfirmation.question);
    } else if (result.designMd) {
      console.log(result.designMd);
    } else {
      console.log(result.message || result.error || result.stage);
    }
    process.exit(result.ok ? 0 : 1);
  }

  if (command === 'pick') {
    const capability = args._[1] || args.capability;
    if (!capability) fail('usage: node ui-catalog.mjs pick <capability> [--style id] [--recipe id] [--json]', 2);
    let result;
    try {
      result = pickUiSelection({ capability, style: args.style || undefined, recipe: args.recipe || undefined });
    } catch (error) {
      fail(String(error.message || error), 1);
    }
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`${result.capability.id} → ${result.recipe.id} · 主套件 ${result.designSystem.primarySource} · 风格 ${result.style.id}`);
      console.log(`兼容扩展: ${result.designSystem.compatibleSources.join(', ')}`);
      console.log(result.designSystem.systemRule);
      for (const step of result.recipe.steps) {
        console.log(`  · ${step.action}${step.source ? ` [${step.source}]` : ''} ${step.ref} (${step.gate})`);
      }
    }
    process.exit(0);
  }

  if (command === 'compose') {
    const capability = args._[1] || args.capability;
    if (!capability) fail('usage: node ui-catalog.mjs compose <capability> [--style id] [--recipe id] [--out DESIGN.md] [--json]', 2);
    const project = readProject(args);
    let result;
    try {
      result = composeUiDesign({
        capability,
        style: args.style || undefined,
        recipe: args.recipe || undefined,
        project,
      });
    } catch (error) {
      fail(String(error.message || error), 1);
    }
    if (args.out && result.ok) writeFileSync(resolve(args.out), result.designMd);
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`UI Design 方案 ${result.ok ? 'PASS' : 'FAIL'} [${result.capability.id} · ${result.style.id} · ${result.recipe.id}]`);
      console.log(`主套件: ${result.recipe.primarySource}；兼容: ${result.recipe.compatibleSources.join(', ')}`);
      console.log(result.designMd);
      for (const error of result.preflight.errors) console.log(`  ✗ [${error.group}] ${error.message}`);
      for (const note of result.preflight.notes) console.log(`  ⚠ [${note.group}] ${note.message}`);
    }
    process.exit(result.ok ? 0 : 1);
  }

  if (command === 'check') {
    const validation = validateLibrary();
    if (args.json) console.log(JSON.stringify(validation, null, 2));
    else if (validation.ok) {
      const { sources, componentSources, inspirationSources, capabilities, groups, styles, recipes } = validation.stats;
      console.log(`ok: ${sources} 来源（组件 ${componentSources} / 灵感 ${inspirationSources}）/ ${capabilities} 能力 / ${styles} 风格（${groups} 组）/ ${recipes} 配方，全部预检通过`);
    } else for (const error of validation.errors) console.error(`error: ${error}`);
    process.exit(validation.ok ? 0 : 1);
  }

  fail(`未知命令: ${command}`, 2);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
