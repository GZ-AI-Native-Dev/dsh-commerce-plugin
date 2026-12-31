import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const catalog = readJson('../references/works.json');
const bundledSources = [
  ...readJson('../references/sources.json').sources,
  ...readJson('../../ui-design-style-library/references/inspiration-sources.json').sources,
  ...catalog.sources,
];
const scopes = ['component', 'site'];
const isId = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTextList = (value) => Array.isArray(value) && value.every(isText);
const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

// Normalize only presentation/analytics differences; path case, selector query and anchors can identify different demos.
function publicUrl(value, { allowHttp = false } = {}) {
  if (typeof value !== 'string' || !/^https?:\/\/[^/\\\s]/i.test(value) || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, '').replace(/^www\./, '');
    if (url.username || url.password || url.port || !host.includes('.') || isIP(host)
      || /\.(?:local|localhost|internal|test|invalid|example|onion)$/.test(host)
      || (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:'))) return null;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_.+|gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    const query = url.searchParams.toString();
    const page = `${host}${path}`;
    const base = `${page}${query ? `?${query}` : ''}`;
    return { host, path, page, base, key: `${base}${url.hash}` };
  } catch {
    return null;
  }
}

const providerIndex = /^\/(?:[a-z]{2}(?:-[a-z]{2})?(?:\/|$))?(?:docs\/)?(?:react\/)?(?:components(?:\/(?:all|base|radix))?|blocks|templates|examples|inspiration|showcase|gallery|categories|browse|search|docs|registry|backgrounds|animations|text-animations)?$/i;

/** Validate the bundled entries and optional additional host works/sources; never fetch URLs. */
export function validateUiWorks(records = [], sources = []) {
  const errors = [];
  const works = [];
  const sourceById = new Map();
  const directoryPages = new Set();
  const providerHosts = new Set();
  if (!Array.isArray(records)) { errors.push('records must be an array'); records = []; }
  if (!Array.isArray(sources)) { errors.push('sources must be an array'); sources = []; }

  for (const source of [...bundledSources, ...sources]) {
    const url = publicUrl(source?.url);
    if (!isRecord(source) || !isId(source.id) || !url) {
      errors.push(`Invalid work source ${source?.id ?? '(missing id)'}: expected id and public HTTPS URL`);
      continue;
    }
    const existing = sourceById.get(source.id);
    if (existing && existing.url.key !== url.key) {
      errors.push(`Conflicting work source: ${source.id}`);
      continue;
    }
    const publisher = existing ? existing.publisher : source.kind === 'work-publisher';
    sourceById.set(source.id, { url, publisher });
    if (!publisher) {
      directoryPages.add(url.page);
      providerHosts.add(url.host);
    }
    if (source.directoryUrls !== undefined) {
      if (!isTextList(source.directoryUrls)) errors.push(`${source.id}.directoryUrls must be an array of URLs`);
      else for (const entry of source.directoryUrls) {
        const directory = publicUrl(entry);
        if (!directory) errors.push(`${source.id}.directoryUrls must use public HTTPS URLs`);
        else directoryPages.add(directory.page);
      }
    }
  }

  const ids = new Set();
  const urlKeys = new Set();
  for (const [index, work] of [...catalog.works, ...records].entries()) {
    if (!isRecord(work)) { errors.push(`works[${index}] must be an object`); continue; }
    const at = `works[${index}]${isText(work.id) ? ` (${work.id})` : ''}`;
    const start = errors.length;
    if (!isId(work.id)) errors.push(`${at}.id must be a lowercase hyphenated id`);
    else if (ids.has(work.id)) errors.push(`${at}: duplicate work id`);
    if (!scopes.includes(work.scope)) errors.push(`${at}.scope must be component or site`);
    if (!sourceById.has(work.sourceId)) errors.push(`${at}.sourceId must identify a known source`);
    for (const field of ['name', 'industry']) {
      if (!isText(work[field])) errors.push(`${at}.${field} must be non-empty text`);
    }
    for (const field of ['tasks', 'patterns', 'aliases', 'capabilityIds', 'styleIds']) {
      const list = work[field];
      const required = field === 'tasks' || field === 'patterns';
      if (!required && list === undefined) continue;
      if (!isTextList(list) || (required && !list.length)) errors.push(`${at}.${field} must be ${required ? 'a non-empty' : 'an'} array of text`);
      else if (field.endsWith('Ids') && !list.every(isId)) errors.push(`${at}.${field} must contain ids`);
    }
    if (work.curated !== undefined && typeof work.curated !== 'boolean') errors.push(`${at}.curated must be boolean`);

    const keys = new Set();
    for (const value of [work.url, ...(isTextList(work.aliases) ? work.aliases : [])]) {
      const url = publicUrl(value);
      if (!url) errors.push(`${at}: work URLs must be public HTTPS URLs`);
      else if (directoryPages.has(url.page) || (providerHosts.has(url.host) && providerIndex.test(url.path))) {
        errors.push(`${at}: a source directory/index is not an individual work (${value})`);
      } else if (urlKeys.has(url.key)) errors.push(`${at}: duplicate work URL (${value})`);
      else keys.add(url.key);
    }
    if (errors.length !== start) continue;
    ids.add(work.id);
    for (const key of keys) urlKeys.add(key);
    works.push(structuredClone(work));
  }
  return { ok: errors.length === 0, errors, works };
}

const normalize = (text) => String(text ?? '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const includesTerm = (text, term) => term && (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(term)
  ? text.includes(term)
  : ` ${text} `.includes(` ${term} `));
const concepts = [
  ['comparison', 'compare', 'comparing', 'side by side', '对比', '比较', '横向比较', '并排'],
  ['subscription plans', 'pricing', 'plan pricing', 'pricing cards', 'pricing table', 'plan comparison', 'choosing a plan', '订阅', '套餐', '定价', '计费', '价格'],
  ['reading', 'read', '读文档', '阅读', '长文', '教程', 'tutorial'],
  ['technical documentation', 'technical docs', 'documentation', 'docs', '文档', '开发者文档', '技术说明'],
  ['api reference', 'api docs', 'endpoint lookup', 'looking up an endpoint', '接口文档', '接口参考', 'api 文档'],
  ['table of contents', 'on this page', '页内目录', '章节目录', '目录导航', '文档目录'],
  ['filtering', 'filter', 'filters', 'faceted search', '筛选', '筛查', '过滤'],
  ['date filters', 'date range', '时间筛选', '日期筛选', '日期范围'],
  ['topic filters', 'topic filter', 'topic facet', '主题筛选', '按主题'],
  ['sorting', 'sort', 'sortable', '排序'],
  ['navigation', 'navigate', 'site navigation', 'wayfinding', '导航'],
  ['tab navigation', 'tab panels', 'tabs', 'switching views', 'view switcher', '标签页', '选项卡', '切换视图'],
  ['navbar', 'nav bar', 'navigation bar', '导航栏', '顶部导航', '顶栏'],
  ['dropdown menu', 'drop down menu', '下拉菜单'],
  ['sidebar navigation', 'sidebar', '侧边栏', '侧栏'],
  ['browsing', 'browse', 'explore', 'discover', '浏览', '发现', '探索'],
  ['global search', 'collection search', 'searching a collection', 'searching', 'search', '全局搜索', '搜索', '检索'],
  ['command palette', 'command menu', 'keyboard shortcuts', '命令面板', '命令菜单', '快捷键', '快捷搜索'],
  ['data table', 'data grid', 'table', '表格', '数据表', '表单列表'],
  ['specification rows', 'product specs', 'specifications', '规格', '参数'],
  ['category links', 'category navigation', '分类链接', '分类导航', '分组导航'],
  ['map based discovery', 'map', '地图', '找景点', '找公园'],
  ['landing page', 'product hero', 'hero section', 'marketing site', '落地页', '官网首屏', '首屏'],
  ['feature cards', 'showcasing features', 'feature grid', '功能卡片', '卖点展示', '特性展示'],
  ['bento grid', 'bento', '便当网格', '便当布局'],
  ['animated background', 'aurora effect', 'gradient motion', 'aurora', '动效背景', '背景动效', '极光', '渐变动画'],
].map((terms) => terms.map(normalize));

const genericRequest = (text) => !text || /^(?:please|can you|i want to|help me|replicate|recreate|clone|copy|design|build|show me|find|some|a|an|the|ui|ux|example|examples|component|components|website|web site|site|whole site|full site|reference|references|inspiration|both|and|or)(?: (?:please|can you|i want to|help me|replicate|recreate|clone|copy|design|build|show me|find|some|a|an|the|ui|ux|example|examples|component|components|website|web site|site|whole site|full site|reference|references|inspiration|both|and|or))*$/.test(text)
  || /^(?:请|帮我|为我|我想|想|给我|找|做|设计|参考|复刻|仿照|照着|照抄|模仿|重做|一下|一起|一个|一些|几个|这个|一套|新的|组件|控件|网站|站点|全站|作品|例子|案例|灵感|界面|的|与|和|或|都|吧|ui|\s)+$/iu.test(text);
const linkPattern = /https?:\/\/[^\s<>"'`，。；、“”‘’！？（）【】)\]]+/gi;
const extractUrl = (text) => publicUrl(text.replace(/[.,;!?]+$/, ''), { allowHttp: true });
const matchedTerms = (list, query, activeConcepts) => [...new Set(list.filter((tag) => {
  const term = normalize(tag);
  return includesTerm(query, term) || activeConcepts.some((aliases) => aliases.includes(term));
}))];

/** Return a flat shortlist across the requested scopes; direct URLs must identify a catalog/host work. */
export function findUiWorks({ request = '', scope = 'both', records = [], sources = [], capabilityIds = [], styleId = '', limit = 6, diverse = false } = {}) {
  if (scope !== 'both' && !scopes.includes(scope)) throw new RangeError('scope must be component, site, or both');
  const max = Math.floor(Number(limit));
  if (!Number.isFinite(max) || max < 1) return [];
  const raw = String(request ?? '');
  const urls = [...raw.matchAll(linkPattern)].map(([value]) => extractUrl(value));
  const query = normalize(raw.replace(linkPattern, ' '));
  // An unregistered URL alone isn't permission to guess what work/page it represents.
  const generic = !urls.length && genericRequest(query);
  const activeConcepts = concepts.filter((aliases) => aliases.some((term) => includesTerm(query, term)));
  const requestedCapabilities = new Set(Array.isArray(capabilityIds) ? capabilityIds : []);
  const { works } = validateUiWorks(records, sources);
  const ranked = [];

  for (const [index, work] of works.entries()) {
    if (scope !== 'both' && scope !== work.scope) continue;
    const workUrls = [work.url, ...(work.aliases || [])].map((url) => publicUrl(url));
    const exactUrl = urls.findIndex((requested) => requested && workUrls.some((url) => url.key === requested.key));
    const pageUrl = exactUrl < 0 ? urls.findIndex((requested) => requested && workUrls.some((url) =>
      url.key === url.base && url.base === requested.base)) : -1;
    const urlIndex = exactUrl >= 0 ? exactUrl : pageUrl;
    const named = Boolean(includesTerm(query, normalize(work.id)) || includesTerm(query, normalize(work.name)));
    const tasks = matchedTerms(work.tasks, query, activeConcepts);
    const patterns = matchedTerms(work.patterns, query, activeConcepts);
    const relevance = tasks.length * 4 + patterns.length * 5;
    const capabilityMatches = (work.capabilityIds || []).filter((id) => requestedCapabilities.has(id));
    const styleMatch = Boolean(styleId && work.styleIds?.includes(styleId));
    const industryMatch = Boolean(includesTerm(query, normalize(work.industry)));
    const hint = Math.min(capabilityMatches.length, 3) * 2 + Number(styleMatch) + Number(industryMatch);
    if (urlIndex < 0 && !named && !relevance && !(generic && (work.curated === true || hint))) continue;

    const reason = [];
    if (urlIndex >= 0) reason.push('匹配请求中的作品链接');
    else if (named) reason.push('匹配请求中的作品名称或 ID');
    if (tasks.length) reason.push(`任务匹配：${tasks.join('、')}`);
    if (patterns.length) reason.push(`模式匹配：${patterns.join('、')}`);
    if (!reason.length && capabilityMatches.length) reason.push(`匹配能力：${capabilityMatches.join('、')}`);
    if (!reason.length && styleMatch) reason.push(`匹配风格：${styleId}`);
    if (!reason.length) reason.push('精选参考（需求未指定具体任务或模式）');
    ranked.push({ work: { ...work, whyMatched: reason.join('；') }, index, urlIndex, exactUrl, named, relevance, hint });
  }

  const ordered = ranked.sort((a, b) => (a.urlIndex < 0) - (b.urlIndex < 0)
    || a.urlIndex - b.urlIndex || (a.exactUrl < 0) - (b.exactUrl < 0)
    || b.named - a.named || b.relevance - a.relevance || b.hint - a.hint || a.index - b.index);
  if (!diverse) return ordered.slice(0, max).map(({ work }) => work);

  // Preserve direct matches and the best first result; prefer new industries/sources only among close alternatives.
  const picked = [];
  const usedIndustries = new Set();
  const usedSources = new Set();
  const usedScopes = new Set();
  const novelty = ({ work }) => 2 * Number(!usedIndustries.has(normalize(work.industry)))
    + Number(!usedSources.has(work.sourceId)) + Number(!usedScopes.has(work.scope));
  while (ordered.length && picked.length < max) {
    const first = ordered[0];
    let next = 0;
    if (picked.length && first.urlIndex < 0 && !first.named) {
      for (let i = 1; i < ordered.length; i++) {
        const candidate = ordered[i];
        if (first.relevance - candidate.relevance > 4 || first.hint - candidate.hint > 2) continue;
        if (novelty(candidate) > novelty(ordered[next])) next = i;
      }
    }
    const [{ work }] = ordered.splice(next, 1);
    picked.push(work);
    usedIndustries.add(normalize(work.industry));
    usedSources.add(work.sourceId);
    usedScopes.add(work.scope);
  }
  return picked;
}
