// UI Design registry, preflight, and staged MCP/CLI workflow regressions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SOURCES,
  COMPONENT_SOURCES,
  INSPIRATION_SOURCES,
  CAPABILITIES,
  STYLES,
  GROUPS,
  RECIPES,
  resolveSource,
  resolveStyle,
  resolveCapability,
  listSources,
  listStyles,
  listCapabilities,
  searchLibrary,
  pickUiSelection,
  composeUiDesign,
  preflightSelection,
  validateLibrary,
  handleUiDesign,
  describeOfficialChannels,
  routeUiDesign,
  inferUiMode,
  inferCapabilities,
  selectReplicateWorks,
  UI_MODES,
  REPLICATE_SCOPES,
} from '../skills/ui-component-library/scripts/ui-catalog.mjs';
import { toolDefinitions } from '../jobs.mjs';

const harness = fileURLToPath(new URL('../', import.meta.url));
const componentSkill = join(harness, 'skills', 'ui-component-library');
const styleSkill = join(harness, 'skills', 'ui-design-style-library');
const principlesSkill = join(harness, 'skills', 'ui-design-principles');
const cli = join(componentSkill, 'scripts', 'ui-catalog.mjs');
const preflightCli = join(componentSkill, 'scripts', 'preflight.mjs');
const principlesMd = readFileSync(join(principlesSkill, 'SKILL.md'), 'utf8');
const componentMd = readFileSync(join(componentSkill, 'SKILL.md'), 'utf8');
const styleMd = readFileSync(join(styleSkill, 'SKILL.md'), 'utf8');

test('UI design 资料库：31 来源 / 16 能力 / 24 风格 / 10 配方，引用与预检全部通过', () => {
  assert.equal(COMPONENT_SOURCES.length, 14);
  assert.equal(INSPIRATION_SOURCES.length, 17);
  assert.equal(SOURCES.length, 31);
  assert.equal(CAPABILITIES.length, 16);
  assert.equal(STYLES.length, 24);
  assert.equal(GROUPS.length, 10);
  assert.equal(RECIPES.length, 10);
  assert.deepEqual(validateLibrary(), {
    ok: true,
    errors: [],
    stats: {
      componentSources: 14,
      inspirationSources: 17,
      sources: 31,
      capabilities: 16,
      groups: 10,
      styles: 24,
      recipes: 10,
    },
  });
  for (const source of SOURCES) {
    assert.match(source.url, /^https:\/\//, source.id);
    assert.equal(source.verified, true, source.id);
    assert.ok(source.verifiedAt, source.id);
  }
  for (const id of ['shadcn-ui', 'heroui', 'watermelon-ui', 'beui', 'react-bits', 'magic-ui', 'aceternity', 'libraries-dev', 'bencho', 'animate-ui', 'boardui', 'kokonut-ui', 'tailark', '21st-dev']) {
    assert.ok(resolveSource(id), `缺少组件来源 ${id}`);
  }
  assert.equal(resolveSource('libraries-dev').url, 'https://libraries.dev/');
  assert.equal(resolveSource('watermelon-ui').url, 'https://ui.watermelon.sh');
  assert.equal(resolveSource('beui').price, 'paid');
  assert.equal(listSources({ kind: 'inspiration' }).length, 17);
  assert.equal(listSources({ price: 'paid' }).every((source) => source.price === 'paid'), true);
  assert.equal(resolveStyle('swiss-editorial').refs.every((id) => INSPIRATION_SOURCES.some((s) => s.id === id)), true);
  const inspirationUrls = new Map(INSPIRATION_SOURCES.map((source) => [source.id, source.url]));
  assert.equal(inspirationUrls.get('mobbin'), 'https://mobbin.com');
  assert.equal(inspirationUrls.get('sitesee'), 'https://sitesee.co');
  assert.equal(inspirationUrls.get('design-spells'), 'https://www.designspells.com');
});

test('官方渠道：14 个组件源均有已核实的 skill/MCP/CLI/registry 元数据与可执行命令', () => {
  for (const source of COMPONENT_SOURCES) {
    assert.equal(typeof source.official, 'object', `${source.id} 缺少 official`);
    assert.ok(describeOfficialChannels(source).length > 0, `${source.id} 缺少官方渠道`);
  }
  const skillInstall = (id) => resolveSource(id).official.skill?.install;
  for (const [id, expected] of [
    ['shadcn-ui', 'npx skills add shadcn/ui'],
    ['heroui', 'npx skills add heroui-inc/heroui'],
    ['beui', 'npx skills add starc007/ui-components --skill beui'],
    ['react-bits', 'npx skills add DavidHDev/react-bits --skill react-bits'],
    ['libraries-dev', 'npx skills add Jakubantalik/Libraries.dev'],
    ['animate-ui', 'npx skills add imskyleen/animate-ui'],
    ['boardui', 'npx boardui@latest skill'],
  ]) {
    assert.equal(skillInstall(id), expected, `${id} 官方 skill 安装命令`);
  }
  assert.equal(resolveSource('shadcn-ui').official.mcp.command, 'npx shadcn@latest mcp');
  assert.equal(resolveSource('shadcn-ui').official.mcp.setup, 'npx shadcn@latest mcp init --client claude');
  assert.equal(resolveSource('heroui').official.mcp.command, 'npx -y @heroui/react-mcp@latest');
  assert.equal(resolveSource('watermelon-ui').official.mcp.url, 'https://mcp.watermelon.sh/mcp');
  assert.equal(resolveSource('beui').official.mcp.url, 'https://mcp.beui.dev/mcp');
  assert.equal(resolveSource('beui').official.registry.namespace, '@beui');
  assert.equal(resolveSource('react-bits').official.skill.url, 'https://reactbits.dev/skills/react-bits/SKILL.md');
  assert.equal(resolveSource('magic-ui').official.mcp.command, 'npx -y @magicuidesign/mcp@latest');
  assert.equal(resolveSource('magic-ui').official.cli.command, 'npx shadcn@latest add @magicui/<name>');
  assert.equal(resolveSource('aceternity').official.mcp.transport, 'shadcn');
  assert.equal(resolveSource('aceternity').official.registry.namespace, '@aceternity');
  assert.equal(resolveSource('libraries-dev').official.skill.paidInstall, 'npx libraries-dev skill --pro');
  assert.equal(resolveSource('bencho').official.skill.bundledWith, 'mcp');
  assert.equal(resolveSource('bencho').official.mcp.requiresPaid, true);
  assert.equal(resolveSource('bencho').official.registry.index, 'https://bencho.dev/r/registry.json');
  assert.ok(resolveSource('animate-ui').official.cli.commands.includes('npx @animate-ui/cli audit'));
  assert.equal(resolveSource('boardui').official.mcp.url, 'https://www.boardui.com/mcp');
  assert.equal(resolveSource('kokonut-ui').official.mcp.url, 'https://kokonutui.com/mcp');
  assert.equal(resolveSource('kokonut-ui').official.skill.bundledWith, 'mcp');
  assert.equal(resolveSource('tailark').official.registry.namespace, '@tailark-oss');
  assert.equal(resolveSource('tailark').official.registry.paid.namespace, '@tailark');
  assert.equal(resolveSource('tailark').official.registry.paid.requiresPaid, true);
  assert.equal(resolveSource('21st-dev').official.mcp.url, 'https://21st.dev/api/mcp');
  assert.equal(resolveSource('21st-dev').official.skill.url, 'https://21st.dev/.well-known/skills/21st/SKILL.md');
  assert.equal(resolveSource('21st-dev').official.mcp.auth, true);
  assert.deepEqual(listSources({ query: 'mcp.beui.dev' }).map((source) => source.id), ['beui']);
  assert.ok(listSources({ query: '@tailark-oss' }).some((source) => source.id === 'tailark'));

  const showBencho = handleUiDesign({ action: 'sources', id: 'bencho' });
  assert.equal(showBencho.ok, true);
  assert.match(showBencho.gateNote, /付费|授权/);
  assert.ok(showBencho.source.official.mcp.tools.includes('get_skill'));
  const compact = handleUiDesign({ action: 'sources' });
  assert.equal(compact.total, 31);
  assert.ok(compact.sources[0].officialChannels.some((channel) => channel.type === 'skill'));
  assert.ok(compact.sources.some((source) => source.id === '21st-dev' && source.officialChannels.some((channel) => channel.setup)));

  const badSources = structuredClone(COMPONENT_SOURCES);
  badSources[0].official.mcp = { transport: 'http', docs: 'http://insecure.example' };
  const invalid = validateLibrary({ sources: [...badSources, ...INSPIRATION_SOURCES], componentSources: badSources });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.some((error) => error.includes('official.mcp.url')));
  assert.ok(invalid.errors.some((error) => error.includes('official.mcp.docs')));
});

test('复用配方：成套策略显式声明，主套件与兼容扩展一致', () => {
  const policies = new Map(RECIPES.map((recipe) => [recipe.id, recipe.systemPolicy]));
  assert.equal(policies.get('landing-ai-saas'), 'strict');
  assert.equal(policies.get('dashboard-analytics'), 'strict');
  assert.equal(policies.get('admin-data-table'), 'strict');
  assert.equal(policies.get('settings-account'), 'strict');
  assert.equal(policies.get('background-effects'), 'extendable');
  assert.equal(policies.get('component-motion'), 'extendable');
  for (const recipe of RECIPES) {
    assert.ok(['strict', 'extendable'].includes(recipe.systemPolicy), recipe.id);
    assert.ok(recipe.primarySource, recipe.id);
    assert.ok(recipe.compatibleSources.includes(recipe.primarySource), recipe.id);
    assert.equal(recipe.steps[0].action, 'use-official-skill', `${recipe.id} 首步应使用官方 skill`);
    assert.equal(recipe.steps[0].source, recipe.primarySource, `${recipe.id} 官方 skill 应来自主套件`);
    const compatible = new Set(recipe.compatibleSources);
    for (const step of recipe.steps) {
      if (!step.source) continue;
      const source = resolveSource(step.source);
      assert.ok(source, `${recipe.id} 未知来源 ${step.source}`);
      if (source.kind !== 'inspiration') assert.ok(compatible.has(step.source), `${recipe.id} 跨体系来源 ${step.source}`);
      if (source.price === 'paid' || source.access?.auth) assert.equal(step.gate, 'confirm', `${recipe.id} 付费来源未确认`);
    }
  }
});

test('compose：每个能力都能生成 brief / plan / DESIGN.md 且通过预检', () => {
  for (const capability of CAPABILITIES) {
    const result = composeUiDesign({ capability: capability.id });
    assert.equal(result.ok, true, `${capability.id}: ${JSON.stringify(result.preflight.errors)}`);
    assert.equal(result.plan.recipeId, result.recipe.id);
    assert.ok(result.brief.designSystem.primarySource);
    assert.ok(result.brief.designSystem.rule.length > 0);
    assert.ok(result.designMd.includes('# UI Design'));
    assert.ok(result.plan.steps.length > 0);
    assert.ok(result.plan.acceptance.length > 0);
    assert.equal(result.plan.steps[0].action, 'use-official-skill');
    assert.ok(result.plan.steps[0].source.officialChannels.length > 0);
    assert.ok(result.designMd.includes('## 官方 skill / MCP / CLI 接入'));
    assertNeutralReferences(result);
    assert.deepEqual(result.brief.references.map(({ id }) => id), resolveStyle(result.style.id).refs);
    assert.ok(result.plan.steps.every((step) => step.gate && Array.isArray(step.checks)));
  }
  const direct = composeUiDesign({ capability: 'landing-hero-bento', style: 'swiss-editorial' });
  assert.equal(direct.ok, true);
  assert.equal(direct.recipe.primarySource, 'shadcn-ui');
  assert.ok(direct.designMd.includes('https://ui.shadcn.com'));
  assert.ok(direct.designMd.includes('npx skills add shadcn/ui'));
  assert.ok(direct.designMd.includes('npx shadcn@latest mcp init --client claude'));
  assert.ok(direct.designMd.includes('npx -y @magicuidesign/mcp@latest'));
  assert.ok(direct.designMd.includes('npx skills add Jakubantalik/Libraries.dev'));
  assert.ok(direct.designMd.includes('成套策略'));
  assert.ok(direct.designMd.includes('supplement'));
  assert.match(direct.designMd, /只缺一个组件/);
  assertNeutralReferences(direct);

  const dashboard = composeUiDesign({ capability: 'saas-dashboard-shell' });
  assert.equal(dashboard.ok, true);
  assert.ok(dashboard.designMd.includes('npx boardui@latest skill'));
  assert.ok(dashboard.designMd.includes('https://www.boardui.com/mcp'));
  const settings = composeUiDesign({ capability: 'settings-form' });
  assert.ok(settings.designMd.includes('npx skills add heroui-inc/heroui'));
  assert.ok(settings.designMd.includes('npx -y @heroui/react-mcp@latest'));
  const background = composeUiDesign({ capability: 'background-effects' });
  assert.ok(background.designMd.includes('npx skills add DavidHDev/react-bits --skill react-bits'));
  const motion = composeUiDesign({ capability: 'component-motion' });
  assert.ok(motion.designMd.includes('npx skills add imskyleen/animate-ui'));
  assert.ok(motion.designMd.includes('npx @animate-ui/cli audit'));
  const chat = composeUiDesign({ capability: 'ai-chat-workbench' });
  assert.ok(chat.designMd.includes('https://kokonutui.com/mcp'));
  assert.ok(chat.designMd.includes('npx shadcn@latest add @kokonutui/<name>'));
});

test('设计系统闸门：strict 禁止外部组件，extendable 最多 1 个单件补充', () => {
  const cap = resolveCapability('landing-hero-bento');
  const style = resolveStyle('swiss-editorial');
  const base = structuredClone(RECIPES.find((recipe) => recipe.id === 'landing-ai-saas'));

  const strictMixed = structuredClone(base);
  strictMixed.steps.push({ action: 'install-component', source: 'heroui', ref: 'premium stat card', gate: 'free' });
  const mixed = preflightSelection({ capability: cap, style, recipe: strictMixed });
  assert.equal(mixed.ok, false);
  assert.ok(mixed.errors.some((error) => error.code === 'mixed-design-system'));
  assert.match(mixed.errors.find((error) => error.code === 'mixed-design-system').message, /strict/);

  const strictSupplement = structuredClone(base);
  strictSupplement.steps.push({ action: 'install-component', source: 'heroui', ref: 'one card', gate: 'free', supplement: true });
  const strictFlag = preflightSelection({ capability: cap, style, recipe: strictSupplement });
  assert.equal(strictFlag.ok, false);
  assert.ok(strictFlag.errors.some((error) => error.code === 'mixed-design-system'));

  const bgCap = resolveCapability('background-effects');
  const bgStyle = resolveStyle('dark-aurora');
  const bgBase = structuredClone(RECIPES.find((recipe) => recipe.id === 'background-effects'));
  const withSupplement = structuredClone(bgBase);
  withSupplement.steps.push({ action: 'install-component', source: 'heroui', ref: 'one premium visual widget', gate: 'free', supplement: true });
  const single = preflightSelection({ capability: bgCap, style: bgStyle, recipe: withSupplement });
  assert.equal(single.ok, true, JSON.stringify(single.errors));
  assert.equal(single.stats.supplements, 1);
  assert.ok(single.notes.some((note) => note.code === 'single-component-supplement'));
  assert.match(single.notes.find((note) => note.code === 'single-component-supplement').message, /最多 1 个|不超过 1 个|单件/);

  const twoSupplements = structuredClone(withSupplement);
  twoSupplements.steps.push({ action: 'install-component', source: 'watermelon-ui', ref: 'another external widget', gate: 'free', supplement: true });
  const exceeded = preflightSelection({ capability: bgCap, style: bgStyle, recipe: twoSupplements });
  assert.equal(exceeded.ok, false);
  assert.ok(exceeded.errors.some((error) => error.code === 'mixed-design-system'));
  assert.match(exceeded.errors.find((error) => error.code === 'mixed-design-system').message, /超出单点补充上限/);

  const noFlag = structuredClone(bgBase);
  noFlag.steps.push({ action: 'install-component', source: 'heroui', ref: 'unflagged external widget', gate: 'free' });
  const unflagged = preflightSelection({ capability: bgCap, style: bgStyle, recipe: noFlag });
  assert.equal(unflagged.ok, false);
  assert.match(unflagged.errors.find((error) => error.code === 'mixed-design-system').message, /supplement:true/);
});

test('授权、核实与 token 闸门：付费未确认、未核实、硬编码色值都被拦截', () => {
  const cap = resolveCapability('landing-hero-bento');
  const style = resolveStyle('swiss-editorial');
  const base = structuredClone(RECIPES.find((recipe) => recipe.id === 'landing-ai-saas'));

  const paid = structuredClone(base);
  paid.compatibleSources = [...paid.compatibleSources, 'beui'];
  paid.steps.push({ action: 'install-cli', source: 'beui', ref: 'pro effects', gate: 'free' });
  const paidResult = preflightSelection({ capability: cap, style, recipe: paid });
  assert.equal(paidResult.ok, false);
  assert.ok(paidResult.errors.some((error) => error.code === 'paid-source-unconfirmed'));

  const confirmed = structuredClone(paid);
  confirmed.steps.at(-1).gate = 'confirm';
  const confirmedResult = preflightSelection({ capability: cap, style, recipe: confirmed });
  assert.equal(confirmedResult.ok, true, JSON.stringify(confirmedResult.errors));
  assert.ok(confirmedResult.notes.some((note) => note.code === 'paid-confirm-required'));

  const unverified = preflightSelection({
    capability: cap,
    style,
    source: undefined,
    project: {},
    sources: SOURCES.map((source) => (source.id === 'shadcn-ui' ? { ...source, verified: false } : source)),
  });
  assert.equal(unverified.ok, false);
  assert.ok(unverified.errors.some((error) => error.code === 'source-unverified'));

  const hardcoded = composeUiDesign({
    capability: 'data-table-filters',
    style: 'enterprise-trust',
    project: { tokens: ['--accent'], hardcodedColors: ['#ff0000'] },
  });
  assert.equal(hardcoded.ok, false);
  assert.ok(hardcoded.preflight.errors.some((error) => error.code === 'hardcoded-colors'));
});

test('检索与 MCP 工具：渐进披露、不进入视频 adMode', () => {
  assert.equal(listCapabilities({ query: '表格' })[0].id, 'data-table-filters');
  assert.equal(listStyles({ group: 'editorial' }).length >= 3, true);
  const searched = searchLibrary('定价');
  assert.ok(searched.capabilities.some((capability) => capability.id === 'pricing-table'));

  const picked = pickUiSelection({ capability: 'saas-dashboard-shell', style: 'bento-dashboard' });
  assert.equal(picked.designSystem.primarySource, 'boardui');
  assert.equal(picked.recipe.id, 'dashboard-analytics');

  const compact = handleUiDesign({ action: 'capabilities' });
  assert.equal(compact.ok, true);
  assert.equal(compact.total, 16);
  assert.equal(compact.capabilities[0].steps, undefined);
  const detail = handleUiDesign({ action: 'capabilities', id: 'ai-chat-workbench' });
  assert.equal(detail.ok, true);
  assert.ok(detail.capability.recipes.includes('ai-chat-workbench'));
  assert.ok(detail.recipes[0].steps.length > 0);
  assert.equal(handleUiDesign({ action: 'sources', kind: 'inspiration' }).total, 17);
  assert.equal(handleUiDesign({ action: 'sources', id: 'beui' }).source.price, 'paid');
  assert.equal(handleUiDesign({ action: 'search', q: 'hero' }).ok, true);
  const brief = handleUiDesign({ action: 'brief', capability: 'landing-hero-bento', style: 'swiss-editorial' });
  assert.equal(brief.ok, true);
  assert.ok(brief.brief.designSystem.systemPolicy === 'strict');
  const plan = handleUiDesign({ action: 'plan', capability: 'settings-form', project: { tokens: ['--accent'] } });
  assert.equal(plan.ok, true);
  assert.match(plan.designMd, /HeroUI/);
  assert.equal(handleUiDesign({ action: 'gate' }).mode, 'library');
  assert.equal(handleUiDesign({ action: 'gate', capability: 'pricing-table' }).mode, 'selection');
  assert.equal(handleUiDesign({ action: 'unknown' }).ok, false);

  const tools = toolDefinitions({});
  const uiTool = tools.find((tool) => tool.name === 'xdesign_ui_design');
  assert.ok(uiTool);
  assert.deepEqual(uiTool.parameters.properties.action.enum, ['route', 'sources', 'capabilities', 'search', 'brief', 'plan', 'gate']);
  const props = uiTool.parameters.properties;
  assert.deepEqual(props.mode.enum, UI_MODES);
  assert.deepEqual(props.scope.enum, REPLICATE_SCOPES);
  assert.deepEqual(props.selectedDirection.enum, [0, 1]);
  for (const [key, type] of Object.entries({ selectionKey: 'string', referenceKey: 'string', evidence: 'array', implementation: 'array', directions: 'array', contract: 'object', bindings: 'object', pages: 'array' })) {
    assert.equal(props[key].type, type, key);
  }
  assert.equal(uiTool.execute({ action: 'plan', capability: 'landing-hero-bento' }).ok, true);
  assert.equal(uiTool.execute({ action: 'route', request: '照着这个网站复刻' }).stage, 'confirm-scope');
  const createTool = tools.find((tool) => tool.name === 'xdesign_commerce_create');
  assert.deepEqual(createTool.parameters.properties.adMode.enum, ['commerce', 'fashion', 'replicate', 'show', 'promote']);
});

function assertNeutralReferences({ brief, plan, designMd }) {
  const blanketCopy = /直接抓取|直接复刻|直接照搬|directly (?:scrape|copy|replicate)/i;
  for (const text of [brief.referencePolicy, plan.referencePolicy, designMd, ...brief.references.map(({ usage }) => usage)]) {
    assert.ok(text?.trim());
    assert.doesNotMatch(text, blanketCopy);
  }
}

const replicaRequest = '复刻全站导航和表格筛选';
const replicaInput = { action: 'route', request: replicaRequest, scope: 'both', capability: 'landing-hero-bento' };
const confirmedWorkIds = ['gov-uk-search', 'heroui-table-sorting'];
const innovationRequest = '做一个原创的 API 中转站，要读接口文档、表格筛选、对比和导航';
const innovationInput = { action: 'route', request: innovationRequest, scope: 'both', capability: 'saas-dashboard-shell' };

// Host-authored fixtures, not generated by the catalog or collected by this test.
const directions = [
  {
    name: 'Endpoint atlas',
    structure: 'Put task categories first, then show endpoint references beside runnable examples.',
    signature: 'A keyboard-operated context jumper that keeps the selected request in view.',
    tradeoff: 'Faster lookup for newcomers, at the cost of less persistent space for live logs.',
    transfers: [
      { workId: 'mdn-javascript-guide', observation: 'Chapters and an in-article outline split discovery from local navigation.', task: 'Find an authentication example.', adaptation: 'Group by integration task, and pin request and response anchors beside examples.', check: 'An auth example is reachable from the task index in two activations.' },
      { workId: 'shadcn-command', observation: 'Grouped results keep commands and destinations distinct.', task: 'Jump from a failed request to its endpoint.', adaptation: 'Scope results to the current request and pass its endpoint and error code to the docs.', check: 'Enter opens the matching endpoint and Escape restores focus to the request.' },
    ],
  },
  {
    name: 'Request triage desk',
    structure: 'Begin with the incident queue, then drill into a comparison of failed and healthy requests.',
    signature: 'A comparison tray that aligns headers and failure codes for a pinned request pair.',
    tradeoff: 'Less context switching during incidents, but the docs are one layer deeper.',
    transfers: [
      { workId: 'apple-iphone-compare', observation: 'Selected models align equivalent specifications in shared rows.', task: 'Isolate the field that differs between two requests.', adaptation: 'Align matching headers and expose only mismatches on demand.', check: 'A changed header stays aligned and is shown without using color alone.' },
      { workId: 'shadcn-data-table', observation: 'Filtering and selection are separate table controls.', task: 'Retain evidence while narrowing the incident queue.', adaptation: 'Keep pinned request IDs in the comparison tray when the status filter changes.', check: 'Changing the status filter leaves both pinned IDs unchanged.' },
    ],
  },
];
const authoredInput = { ...innovationInput, directions, selectedDirection: 1, recommendation: 'Prioritize diagnosing failed requests without losing the request pair.' };

function shortlistFor(input) {
  const result = handleUiDesign(input);
  assert.equal(result.ok, true, result.error);
  assert.equal(result.stage, 'confirm-work');
  assert.match(result.selectionKey, /^[a-f0-9]{64}$/);
  assert.equal(result.needsUserConfirmation.field, 'workIds');
  assert.equal(result.designMd, undefined);
  return result;
}

function assertWorks(works, scope) {
  assert.ok(works.length > 0);
  const directoryUrls = new Set(SOURCES.map(({ url }) => new URL(url).href.replace(/\/$/, '')));
  for (const work of works) {
    assert.match(work.url, /^https:\/\//);
    assert.notEqual(work.id, work.sourceId);
    assert.equal(directoryUrls.has(new URL(work.url).href.replace(/\/$/, '')), false, work.id);
    assert.ok(work.name && work.sourceId && work.whyMatched?.trim() && work.patterns.length, work.id);
    if (scope !== 'both') assert.equal(work.scope, scope, work.id);
  }
  if (scope === 'both') assert.deepEqual(new Set(works.map(({ scope }) => scope)), new Set(['site', 'component']));
}

test('route: resolve mixed and negated intent before asking for scope in either mode', () => {
  assert.deepEqual(UI_MODES, ['replicate', 'innovate']);
  assert.deepEqual(REPLICATE_SCOPES, ['component', 'site', 'both']);
  assert.equal(inferUiMode('随便做个落地页').mode, 'innovate');
  const mixedRequest = '复刻这个网站，同时做成全新的原创设计';
  const mixed = routeUiDesign({ request: mixedRequest, scope: 'both' });
  assert.equal(mixed.stage, 'confirm-mode');
  assert.equal(mixed.needsUserConfirmation.field, 'mode');
  assert.deepEqual(mixed.needsUserConfirmation.options, UI_MODES);
  assert.equal(mixed.designMd, undefined);
  assert.equal(routeUiDesign({ request: mixedRequest, mode: 'replicate' }).stage, 'confirm-scope');
  assert.equal(routeUiDesign({ request: mixedRequest, mode: 'innovate' }).mode, 'innovate');

  for (const [request, mode] of [
    [replicaRequest, 'replicate'],
    [innovationRequest, 'innovate'],
    ['参考这个网站，但不要复刻；做一个原创的页面', 'innovate'],
    ["Use it as inspiration, but don't copy the site", 'innovate'],
  ]) {
    const result = handleUiDesign({ action: 'route', request });
    assert.equal(result.ok, true, request);
    assert.equal(result.mode, mode, request);
    assert.equal(result.stage, 'confirm-scope', request);
    assert.equal(result.needsUserConfirmation.field, 'scope');
    assert.deepEqual(result.needsUserConfirmation.options.map(({ value }) => value), REPLICATE_SCOPES);
    assert.equal(result.designMd, undefined);
  }
});

test('replicate: search each scope for concrete works; report missing works instead of substituting directories', () => {
  assert.ok(selectReplicateWorks({ request: '表格 筛选', scope: 'component' }).some(({ id }) => id === 'shadcn-data-table'));
  for (const scope of REPLICATE_SCOPES) {
    const { needsUserConfirmation: { candidates } } = shortlistFor({ ...replicaInput, scope });
    assertWorks(candidates, scope);
    if (scope !== 'site') assert.ok(candidates.some(({ id, url, sourceId }) => id === 'shadcn-data-table' && sourceId === 'shadcn-ui' && new URL(url).pathname.endsWith('/data-table')));
    if (scope !== 'component') assert.ok(candidates.some(({ id, url }) => id === 'gov-uk-search' && new URL(url).pathname === '/search/all'));
  }

  for (const [mode, request, scope] of [
    ['replicate', '复刻 https://mobbin.com', 'site'],
    ['replicate', '复刻 https://ui.shadcn.com/docs/components', 'component'],
    ['replicate', '复刻 lunar isotope calibration sequencer', 'both'],
    ['innovate', '原创 lunar isotope calibration sequencer', 'both'],
  ]) {
    const result = routeUiDesign({ request, scope });
    assert.equal(result.ok, true, result.error);
    assert.equal(result.mode, mode);
    assert.equal(result.stage, 'need-works', request);
    if (mode === 'replicate') assert.deepEqual(new Set(result.missingScopes), new Set(scope === 'both' ? ['site', 'component'] : [scope]));
    assert.deepEqual(result.candidates ?? result.research.references, []);
    assert.equal(result.designMd, undefined);
  }
});

test('replicate: both needs separately selected works, and changes invalidate the confirmation keys', () => {
  const { selectionKey } = shortlistFor(replicaInput);
  const selected = { ...replicaInput, selectionKey, workIds: confirmedWorkIds };
  for (const change of [
    { workIds: [confirmedWorkIds[0]] },
    { workIds: [confirmedWorkIds[1]] },
    { workIds: [confirmedWorkIds[0], 'heroui'] },
    { workIds: [...confirmedWorkIds, 'mdn-javascript-guide'] }, // A second site origin is not a single site backbone.
    { selectionKey: undefined },
    { scope: 'site', workIds: [confirmedWorkIds[0]] },
  ]) {
    const refused = handleUiDesign({ ...selected, ...change });
    assert.equal(refused.stage, 'confirm-work', JSON.stringify(change));
    assert.equal(refused.referenceKey, undefined);
  }

  const confirmed = handleUiDesign(selected);
  assert.equal(confirmed.stage, 'reference-evidence', confirmed.error);
  assert.match(confirmed.referenceKey, /^[a-f0-9]{64}$/);
  assert.deepEqual(confirmed.works.map(({ id }) => id), confirmedWorkIds);
  assert.deepEqual(confirmed.replicate.roles, [
    { workId: confirmedWorkIds[0], role: 'site-backbone' },
    { workId: confirmedWorkIds[1], role: 'component-reference' },
  ]);
  const changed = { ...selected, workIds: [confirmedWorkIds[0], 'shadcn-data-table'] };
  const refused = handleUiDesign({ ...changed, referenceKey: confirmed.referenceKey });
  assert.equal(refused.stage, 'confirm-work');
  assert.equal(refused.referenceKey, undefined);
  const reconfirmed = handleUiDesign({ ...changed, selectionKey: refused.selectionKey });
  assert.equal(reconfirmed.stage, 'reference-evidence');
  assert.notEqual(reconfirmed.referenceKey, confirmed.referenceKey);
});

test('replicate: a new archived work is selectable, but changing its URL invalidates the shortlist even with the same ID', () => {
  const record = {
    id: 'archive-calibration-steps', name: 'Calibration steps', url: 'https://example.com/works/calibration-v1',
    sourceId: 'project-archive', scope: 'component', industry: 'instrumentation',
    tasks: ['calibration sequencing'], patterns: ['numbered steps'],
  };
  const input = { action: 'route', request: '复刻 calibration sequencing', scope: 'component', records: [record],
    workSources: [{ id: record.sourceId, url: 'https://example.com/', kind: 'work-publisher' }] };
  const before = shortlistFor(input);
  assert.ok(before.needsUserConfirmation.candidates.some(({ id, url }) => id === record.id && url === record.url));
  const confirmed = handleUiDesign({ ...input, workId: record.id, selectionKey: before.selectionKey });
  assert.equal(confirmed.stage, 'reference-evidence');

  const updated = { ...input, records: [{ ...record, url: 'https://example.com/works/calibration-v2' }], workId: record.id };
  const stale = handleUiDesign({ ...updated, selectionKey: before.selectionKey });
  assert.equal(stale.stage, 'confirm-work');
  assert.notEqual(stale.selectionKey, before.selectionKey);
  const reconfirmed = handleUiDesign({ ...updated, selectionKey: stale.selectionKey });
  assert.equal(reconfirmed.stage, 'reference-evidence');
  assert.equal(reconfirmed.works[0].url, updated.records[0].url);
  assert.notEqual(reconfirmed.referenceKey, confirmed.referenceKey);
});

function sampleReplicaEvidence(works) {
  return works.flatMap(({ id, url, scope }) => [1440, 375].map((width) => ({
    workId: id, url, viewport: { width, height: width === 375 ? 812 : 900 },
    screenshot: `reference/${id}-${width}.png`,
    measurements: { region: { x: 20, y: 40, width: width - 40, height: 200, fontSize: 16, gap: 12, radius: 4 } },
    ...(scope === 'component' && width === 1440 ? { interactions: [{
      name: 'sort-focus', trigger: { type: 'focus', target: 'sort-button' },
      durationMs: 200, delayMs: 20, easing: 'ease-out', reducedMotion: 'reduced',
      samples: {
        start: { atMs: 0, measurements: { 'sort-button': { opacity: 0.6 } } },
        intermediate: { atMs: 120, measurements: { 'sort-button': { opacity: 0.8 } } },
        end: { atMs: 260, measurements: { 'sort-button': { opacity: 1 } } },
      },
    }] } : { noInteraction: { observed: true, note: 'No interaction in the scoped region for this sample.' } }),
  })));
}

test('replicate: approved work needs measured reference evidence before planning and separate verification afterward', () => {
  const uiTool = toolDefinitions({}).find(({ name }) => name === 'xdesign_ui_design');
  const { selectionKey } = shortlistFor(replicaInput);
  const selected = { ...replicaInput, selectionKey, workIds: confirmedWorkIds };
  const pending = uiTool.execute(selected);
  assert.equal(pending.stage, 'reference-evidence', pending.error);
  assert.equal(pending.baseline.ok, false);
  assert.equal(pending.preflight.ok, true);
  assert.equal(pending.verification, null);
  assert.equal(pending.designMd, undefined);
  assert.deepEqual(new Set(pending.replicate.evidenceSpec.viewportWidths), new Set([1440, 375]));
  const evidence = sampleReplicaEvidence(pending.works);
  assert.equal(uiTool.execute({ ...selected, evidence }).stage, 'confirm-work');
  const approved = { ...selected, referenceKey: pending.referenceKey };
  const screenshotsOnly = evidence.map(({ workId, url, viewport, screenshot }) => ({ workId, url, viewport, screenshot }));
  const incomplete = uiTool.execute({ ...approved, evidence: screenshotsOnly });
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.stage, 'reference-evidence');
  assert.ok(incomplete.baseline.findings.some(({ code }) => code === 'invalid-static-measurements'));
  assert.equal(incomplete.designMd, undefined);

  const measured = { ...approved, evidence };
  const plan = uiTool.execute(measured);
  assert.equal(plan.stage, 'plan', plan.error);
  assert.equal(plan.ok, true);
  assert.equal(plan.baseline.captureCount, 4);
  assert.equal(plan.verification, null);
  assert.deepEqual(plan.replicate.specification, evidence);
  assert.ok(plan.preflight.notes.some(({ code }) => code === 'reference-only'));
  assert.ok(!plan.plan.steps.some(({ action, source }) => action.startsWith('install') && source?.id === 'heroui'));
  for (const { screenshot } of evidence) assert.ok(plan.designMd.includes(screenshot));

  const implementation = structuredClone(evidence);
  for (const capture of implementation) capture.screenshot = capture.screenshot.replace('reference/', 'implementation/');
  const pass = uiTool.execute({ ...measured, implementation });
  assert.equal(pass.stage, 'verification');
  assert.equal(pass.ok, true);
  assert.equal(pass.verification.status, 'pass');
  assert.equal(pass.verification.comparedCaptureCount, 4);
  const mobileSite = implementation.find(({ workId, viewport }) => workId === confirmedWorkIds[0] && viewport.width === 375);
  const desktopComponent = implementation.find(({ workId, viewport }) => workId === confirmedWorkIds[1] && viewport.width === 1440);
  mobileSite.measurements.region.width -= 24;
  desktopComponent.interactions[0].durationMs -= 80;
  const drift = uiTool.execute({ ...measured, implementation });
  assert.equal(drift.ok, false);
  assert.equal(drift.preflight.ok, true);
  assert.equal(drift.stage, 'verification');
  assert.equal(drift.verification.status, 'fail');
  assert.ok(drift.verification.findings.some(({ workId, viewportWidth, metric, status }) => workId === confirmedWorkIds[0] && viewportWidth === 375 && metric === 'width' && status === 'fail'));
  assert.ok(drift.verification.findings.some(({ workId, interaction, metric, status }) => workId === confirmedWorkIds[1] && interaction === 'sort-focus' && metric === 'durationMs' && status === 'fail'));

  const unverified = uiTool.execute({ ...measured, implementation: screenshotsOnly });
  assert.equal(unverified.ok, false);
  assert.equal(unverified.stage, 'verification');
  assert.equal(unverified.verification.status, 'unverified');
});

test('innovate: research real cross-industry works and require two distinct authored directions before planning', () => {
  const inferred = inferCapabilities({ request: 'API 中转站' }).map(({ id }) => id);
  for (const id of ['saas-dashboard-shell', 'data-table-filters', 'pricing-table']) assert.ok(inferred.includes(id), id);
  const research = handleUiDesign(innovationInput);
  assert.equal(research.ok, true, research.error);
  assert.equal(research.stage, 'design-directions');
  assert.equal(research.designContract, undefined);
  assert.equal(research.designMd, undefined);
  assertWorks(research.research.references, 'both');
  const refs = new Map(research.research.references.map((work) => [work.id, work]));
  for (const direction of directions) {
    const used = direction.transfers.map(({ workId }) => {
      assert.ok(refs.has(workId), workId);
      return refs.get(workId);
    });
    assert.ok(new Set(used.map(({ industry }) => industry)).size >= 2);
    assert.deepEqual(new Set(used.map(({ scope }) => scope)), new Set(['site', 'component']));
  }

  const foreign = structuredClone(directions);
  foreign[0].transfers[0].workId = 'mobbin';
  const singleIndustry = [{ ...directions[0], transfers: [directions[0].transfers[0], directions[0].transfers[0]] }, directions[1]];
  for (const change of [
    { directions: [directions[0]] },
    { directions: [directions[0], directions[0]] },
    { directions: foreign },
    { directions: singleIndustry },
    { recommendation: '' },
    { selectedDirection: undefined },
  ]) {
    const refused = handleUiDesign({ ...authoredInput, ...change });
    assert.equal(refused.ok, false, JSON.stringify(change));
    assert.equal(refused.designContract, undefined);
  }

  const result = handleUiDesign(authoredInput);
  assert.equal(result.ok, true, result.error ?? JSON.stringify(result.preflight?.errors));
  assert.equal(result.stage, 'plan');
  assert.equal(result.mode, 'innovate');
  assertNeutralReferences(result);
  assert.deepEqual(result.innovation.directions, directions);
  assert.deepEqual(result.innovation.direction, directions[1]);
  assert.equal(result.innovation.recommendation, authoredInput.recommendation);
  for (const transfer of directions[1].transfers) {
    assert.ok(result.innovation.inspiration.references.some(({ id, url }) => id === transfer.workId && url === refs.get(id).url));
    for (const value of Object.values(transfer)) assert.ok(result.designMd.includes(value));
  }
  assert.ok(result.designMd.includes(directions[1].signature));
  assert.ok(result.plan.steps.some(({ action, ref }) => action === 'scaffold' && ref === directions[1].structure));
});

test('innovate: v2 contract carries actual optional bindings into new pages without selecting or installing another kit', () => {
  const project = { name: 'Relay', primarySource: 'boardui', tokenMap: { palette: '--relay-surface', duration: '--relay-feedback-ms' } };
  const initial = handleUiDesign({ ...authoredInput, project, pages: [{ id: 'relay-home', name: 'Relay overview', capability: 'saas-dashboard-shell' }] });
  assert.equal(initial.stage, 'plan', initial.error);
  assert.equal(initial.ok, true);
  const planned = initial.designContract;
  assert.equal(planned.schemaVersion, 2);
  assert.equal(planned.mode, 'innovate');
  assert.equal(planned.scope, 'both');
  assert.equal(planned.designSystem.primarySource, project.primarySource);
  assert.ok(planned.designSystem.compatibleSources.includes(project.primarySource));
  assert.equal(planned.tokens.names.palette, '--relay-surface');
  assert.equal(planned.tokens.names.duration, '--relay-feedback-ms');
  assert.equal(planned.layout.structure, directions[1].structure);
  assert.equal(planned.layout.breakpointCheck, 375);
  assert.ok(planned.motion.states.includes('focus-visible'));
  assert.ok(planned.motion.reducedMotion);
  assert.ok(planned.acceptance.includes(directions[1].transfers[0].check));
  for (const part of ['buttons', 'inputs', 'forms', 'tables', 'navigation', 'docs', 'feedback', 'signature']) {
    const binding = planned.components.parts[part];
    assert.equal(binding.source, project.primarySource, part);
    assert.equal(binding.status, 'planned', part);
    assert.equal(binding.path, undefined, part);
  }

  const buttons = { id: 'RelayButton', source: project.primarySource, path: 'src/ui/relay-button.tsx', variants: ['quiet', 'primary'] };
  const bound = handleUiDesign({ action: 'route', contract: planned, bindings: { buttons } });
  assert.equal(bound.ok, true, bound.error);
  const contract = JSON.parse(JSON.stringify(bound.designContract));
  assert.deepEqual(contract.components.parts.buttons, { ...planned.components.parts.buttons, ...buttons, status: 'bound' });
  assert.deepEqual(contract.components.parts.navigation, planned.components.parts.navigation);
  assert.deepEqual(contract.pages, planned.pages);
  const needsPages = handleUiDesign({ action: 'route', request: '加一个新页面', contract });
  assert.equal(needsPages.stage, 'confirm-pages');
  assert.equal(needsPages.needsUserConfirmation.field, 'pages');

  const newPages = [
    { id: 'account-settings', name: 'Account settings', capability: 'settings-form' },
    { id: 'plan-comparison', name: 'Plan comparison', capability: 'pricing-table' },
  ];
  for (const { capability } of newPages) assert.notEqual(pickUiSelection({ capability }).designSystem.primarySource, contract.designSystem.primarySource);
  const continuation = { action: 'route', request: '新增设置与定价页面', contract, pages: [contract.pages[0], ...newPages] };
  const appended = handleUiDesign(continuation);
  assert.equal(appended.ok, true, appended.error ?? JSON.stringify(appended.preflight?.errors));
  assert.equal(appended.stage, 'plan');
  assert.equal(appended.contractApplied, true);
  assertNeutralReferences(appended);
  assert.deepEqual(appended.designContract, { ...contract, pages: [...contract.pages, ...newPages] });
  assert.deepEqual(appended.pages.map(({ id, name, capability }) => ({ id, name, capability })), newPages);
  for (const page of appended.pages) {
    assert.equal(page.appended, true);
    assert.equal(page.primarySource, contract.designSystem.primarySource);
    assert.equal(page.components.buttons, buttons.id);
  }
  assert.equal(appended.plan.primarySource, contract.designSystem.primarySource);
  assert.ok(appended.plan.steps.some(({ action }) => action === 'reuse-project-components'));
  assert.ok(!appended.plan.steps.some(({ action }) => /^(?:install|use-official-skill)/.test(action)));
  assert.ok(appended.designMd.includes(buttons.path));
  assert.equal(appended.preflight.ok, true);
  assert.deepEqual(handleUiDesign(continuation).designContract, appended.designContract);

  for (const change of [
    { contract: { ...contract, schemaVersion: 1 } },
    { recipe: 'settings-account' },
    { project: { primarySource: pickUiSelection({ capability: 'settings-form' }).designSystem.primarySource } },
    { project: { tokenMap: { palette: '--other-surface' } } },
    { pages: [{ ...contract.pages[0], name: 'Conflicting page name' }] },
    { bindings: { buttons: { path: 'src/ui/another-button.tsx' } } },
    { bindings: { navigation: { id: 'NoActualNavPath', variants: ['sidebar'] } } },
  ]) {
    const refused = handleUiDesign({ ...continuation, ...change });
    assert.equal(refused.ok, false, JSON.stringify(change));
    assert.equal(refused.designContract, undefined);
  }
});

function temporaryDirectory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ui-design-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('CLI route: read authored directions and round-trip a v2 contract with MCP parity', (t) => {
  const dir = temporaryDirectory(t);
  const directionsPath = join(dir, 'directions.json');
  const contractPath = join(dir, 'design-contract.json');
  const nextPath = join(dir, 'next-contract.json');
  const output = join(dir, 'DESIGN.md');
  const uiTool = toolDefinitions({}).find(({ name }) => name === 'xdesign_ui_design');
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, 'route', ...args, '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return JSON.parse(result.stdout);
  };
  assert.equal(run(replicaRequest).stage, 'confirm-scope');
  const start = [innovationRequest, '--scope', 'both', '--capability', innovationInput.capability];
  assert.deepEqual(run(...start, '--contract-out', contractPath, '--out', output), uiTool.execute(innovationInput));
  assert.deepEqual(readdirSync(dir), [], 'research does not write a contract or plan');

  writeFileSync(directionsPath, JSON.stringify(directions));
  const initial = run(...start, '--directions', directionsPath, '--selected-direction', '1',
    '--recommendation', authoredInput.recommendation, '--pages', 'Relay overview', '--contract-out', contractPath, '--out', output);
  assert.equal(initial.stage, 'plan');
  assert.deepEqual(initial.designContract, uiTool.execute({ ...authoredInput, pages: ['Relay overview'] }).designContract);
  const original = readFileSync(contractPath, 'utf8');
  assert.deepEqual(JSON.parse(original), initial.designContract);
  assert.equal(readFileSync(output, 'utf8'), initial.designMd);

  const pages = ['设置', '定价'];
  const next = run('新增两个页面', '--contract', contractPath, '--pages', pages.join(','), '--contract-out', nextPath);
  const toolNext = uiTool.execute({ action: 'route', request: '新增两个页面', contract: JSON.parse(original), pages });
  assert.equal(next.stage, 'plan');
  assert.equal(next.contractApplied, true);
  assert.deepEqual(next.designContract, toolNext.designContract);
  assert.deepEqual(next.plan.steps, toolNext.plan.steps);
  assert.deepEqual(next.pages.map(({ capability }) => capability), ['settings-form', 'pricing-table']);
  assert.deepEqual(JSON.parse(readFileSync(nextPath, 'utf8')), next.designContract);
  assert.equal(readFileSync(contractPath, 'utf8'), original, 'input contract is not rewritten');
  assert.deepEqual(readdirSync(dir).sort(), ['DESIGN.md', 'design-contract.json', 'directions.json', 'next-contract.json']);
});

test('CLI：list/show/pick/compose/check 与 preflight 退出码稳定', (t) => {
  const check = spawnSync(process.execPath, [cli, 'check', '--json'], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout).ok, true);
  assert.equal(JSON.parse(check.stdout).stats.sources, 31);

  const list = spawnSync(process.execPath, [cli, 'list', 'sources', '--kind', 'inspiration', '--json'], { encoding: 'utf8' });
  assert.equal(list.status, 0, list.stderr);
  assert.equal(JSON.parse(list.stdout).length, 17);

  const show = spawnSync(process.execPath, [cli, 'show', 'swiss-editorial', '--json'], { encoding: 'utf8' });
  assert.equal(show.status, 0, show.stderr);
  assert.equal(JSON.parse(show.stdout).type, 'style');
  assert.equal(JSON.parse(show.stdout).item.id, 'swiss-editorial');

  const pick = spawnSync(process.execPath, [cli, 'pick', 'landing-hero-bento', '--json'], { encoding: 'utf8' });
  assert.equal(pick.status, 0, pick.stderr);
  assert.equal(JSON.parse(pick.stdout).designSystem.primarySource, 'shadcn-ui');

  const dir = temporaryDirectory(t);
  const out = join(dir, 'DESIGN.md');
  const compose = spawnSync(process.execPath, [cli, 'compose', 'data-table-filters', '--style', 'enterprise-trust', '--out', out, '--json'], { encoding: 'utf8' });
  assert.equal(compose.status, 0, compose.stderr);
  const composed = JSON.parse(compose.stdout);
  assert.equal(composed.ok, true);
  assert.equal(existsSync(out), true);
  assert.match(readFileSync(out, 'utf8'), /design system|设计系统|主套件/);

  const bad = spawnSync(process.execPath, [cli, 'compose', 'data-table-filters', '--hardcoded-colors', '#ff0000', '--json'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).ok, false);
  assert.ok(JSON.parse(bad.stdout).preflight.errors.some((error) => error.code === 'hardcoded-colors'));

  const preflight = spawnSync(process.execPath, [preflightCli, '--capability', 'landing-hero-bento', '--style', 'swiss-editorial', '--json'], { encoding: 'utf8' });
  assert.equal(preflight.status, 0, preflight.stderr);
  assert.equal(JSON.parse(preflight.stdout).ok, true);
  const preflightBad = spawnSync(process.execPath, [preflightCli, '--capability', 'nope', '--json'], { encoding: 'utf8' });
  assert.equal(preflightBad.status, 1);
});

test('skills and docs expose stable names and workflow identifiers', () => {
  const skills = [
    ['ui-design-principles', principlesMd],
    ['ui-component-library', componentMd],
    ['ui-design-style-library', styleMd],
  ];
  for (const [name, md] of skills) assert.match(md, new RegExp(`^name:\\s*${name}$`, 'm'));
  assert.ok(principlesMd.includes('ui-component-library'));
  assert.ok(principlesMd.includes('ui-design-style-library'));
  assert.ok(componentMd.includes('ui-design-principles'));
  assert.ok(styleMd.includes('ui-component-library'));
  const pkg = JSON.parse(readFileSync(join(harness, 'package.json'), 'utf8'));
  assert.ok(pkg.files.includes('skills'));

  for (const file of ['README.md', 'docs/detail.zh.md', 'docs/detail.en.md', '../../../docs/ui-design-mode.md']) {
    const md = readFileSync(join(harness, file), 'utf8');
    for (const term of ['xdesign_ui_design', 'ui-catalog.mjs', 'confirm-scope', 'reference-evidence', 'design-directions', 'designContract']) {
      assert.ok(md.includes(term), `${file}: ${term}`);
    }
    for (const [skill] of skills) assert.ok(md.includes(skill), `${file}: ${skill}`);
  }
});
