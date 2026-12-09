// 经验池：L1 ledger.jsonl（追加，不参与推理）→ L2 lessons.json（按标签检索后注入写手）→ L3 闸门/skill 规则（人工审批后随版本发布）。
// 种子集随包在 rsi/seed.json；用户本地增长的部分在 <jobsDir>/lessons/。只存模式层，不含商品/台词/客户信息。教训通用，不绑定模型系列。
import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SEED_URL = new URL('./seed.json', import.meta.url);
const DEFAULT_K = 6;
const MAX_CHARS = 6000;
const norm = (x) => String(x ?? '').toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function readSeed() {
  try { return JSON.parse(await readFile(SEED_URL, 'utf8')).lessons || []; } catch { return []; }
}

const localDir = (jobsDir) => join(jobsDir, 'lessons');

export async function readLocal(jobsDir) {
  if (!jobsDir) return [];
  try { return JSON.parse(await readFile(join(localDir(jobsDir), 'lessons.json'), 'utf8')).lessons || []; } catch { return []; }
}

async function writeLocal(jobsDir, lessons) {
  await mkdir(localDir(jobsDir), { recursive: true, mode: 0o700 });
  await writeFile(join(localDir(jobsDir), 'lessons.json'), JSON.stringify({ version: 1, lessons }, null, 2));
}

// 交付质检坏点只落 L1（没有修复条款，不进 L2、不参与推理）；rsi capture 升格为教训后由 promoted 行标记已处理。
// 同一任务同一症状只记一条：resume / postprocess 重复交付不产生重复行。
export async function logIssue(jobsDir, { jobId, check, symptom } = {}) {
  if (!jobsDir || !jobId || !String(symptom || '').trim()) return false;
  const text = String(symptom).slice(0, 600);
  const dir = localDir(jobsDir);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'ledger.jsonl');
  const seen = new Set();
  try {
    for (const line of (await readFile(file, 'utf8')).split('\n')) {
      if (!line) continue;
      try { const e = JSON.parse(line); if (e?.kind === 'quality-issue') seen.add(`${e.jobId}|${norm(e.symptom)}`); } catch {}
    }
  } catch {}
  if (seen.has(`${jobId}|${norm(text)}`)) return false;
  await appendFile(file, JSON.stringify({ at: new Date().toISOString(), kind: 'quality-issue', jobId, check: String(check || 'quality'), symptom: text }) + '\n');
  return true;
}

export async function readLedger(jobsDir) {
  if (!jobsDir) return [];
  let text = '';
  try { text = await readFile(join(localDir(jobsDir), 'ledger.jsonl'), 'utf8'); } catch { return []; }
  return text.split('\n').filter(Boolean).map((line) => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
}

// 待升格坏点：交付质检记入 L1、尚未经 capture 补写修复方案的症状，按症状聚合（count 高的是复发热点）。
export async function pendingIssues(jobsDir, { limit = 50 } = {}) {
  const entries = await readLedger(jobsDir);
  const promoted = new Set(entries.filter((e) => e.kind === 'promoted').map((e) => `${e.jobId}|${norm(e.symptom)}`));
  const groups = new Map();
  for (const e of entries) {
    if (e.kind !== 'quality-issue' || !e.symptom) continue;
    if (promoted.has(`${e.jobId}|${norm(e.symptom)}`)) continue;
    const key = norm(e.symptom);
    const g = groups.get(key) || { symptom: e.symptom, checks: new Set(), jobs: new Set(), count: 0 };
    g.count += 1;
    if (e.check) g.checks.add(String(e.check));
    if (e.jobId) g.jobs.add(String(e.jobId));
    groups.set(key, g);
  }
  return [...groups.values()].map((g) => ({ symptom: g.symptom, count: g.count, checks: [...g.checks], jobs: [...g.jobs] })).sort((a, b) => b.count - a.count).slice(0, limit);
}

// 标签取末段整词匹配并允许屈折（tear→tears/teared/tearing，wipe→wipes/wiped/wiping），不做词干前缀：
// 前缀会让 tear 命中 teal/team。关键词与品类词：ASCII 词按整词匹配（rip 不得命中 grip），中文按包含。
// 品类词让同类新商品即使简报用词不同也能拿到该品类的历史教训；动作/道具命中得分更高，排在前。
const wordRe = (w) => new RegExp(`\\b(?:${escapeRe(w)}|${escapeRe(w.slice(0, -1))}(?:es|ed|ing))\\b`);
function tagHit(tag, text) {
  const seg = norm(tag).split(':').pop();
  if (seg.length < 3) return false;
  return wordRe(seg).test(text);
}
const termHit = (k, text) => /^[a-z0-9 -]+$/.test(k) ? wordRe(k.trim()).test(text) : text.includes(k);

export const lessonKey = (l) => [...(l.tags || [])].map(norm).sort().join('|') + '|' + norm(l.symptom);
export function scoreLesson(l, text) {
  let score = 0;
  for (const t of l.tags) if (tagHit(t, text)) score += 2;
  for (const k of l.keywords || []) if (norm(k) && termHit(norm(k), text)) score += 1;
  for (const k of l.categories || []) if (norm(k) && termHit(norm(k), text)) score += 1;
  if (!score) return 0;
  return score + Math.min(l.count || 1, 3) * 0.3;
}

// 从多个池子合并去重（本地同名条目覆盖种子），按与 brief 的相关度取 top-k，并限制总字符数。
// 同分时后进的池子（本地最新反馈）排在前面：k 槽位有限时，新鲜的客户反馈不得被同分种子挤出。
export function selectLessons(pools, context, { k = DEFAULT_K, maxChars = MAX_CHARS } = {}) {
  const text = norm(context);
  const byKey = new Map();
  let poolIndex = 0;
  for (const pool of pools) {
    for (const l of pool || []) {
      if (!l || l.status === 'retired') continue;
      const key = l.id || lessonKey(l);
      byKey.set(key, { l, poolIndex });
    }
    poolIndex++;
  }
  const scored = [...byKey.values()].map(({ l, poolIndex: pi }) => ({ l, s: scoreLesson(l, text), pi })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.pi - a.pi);
  const picked = [];
  let used = 0;
  for (const { l } of scored) {
    if (picked.length >= k) break;
    const line = renderLesson(l, picked.length + 1);
    if (picked.length && used + line.length > maxChars) break;
    picked.push(l);
    used += line.length;
  }
  return picked;
}

export function renderLesson(l, i) {
  const n = l.negatives?.length ? ` Negatives: ${l.negatives.join(', ')}.` : '';
  return `${i}. ${l.symptom} → 要求：${l.fix}.${n}`;
}

export function renderLessons(list) {
  if (!list.length) return '';
  return `\n\n【同类产品历史失败模式（只在相关镜头落实为约束，不新增原需求没有的动作/镜头）】\n${list.map((l, i) => renderLesson(l, i + 1)).join('\n')}`;
}

// 提示词层渲染：只输出英文修复条款与合并后的负面词（中文症状对视频模型是噪声），由确定性编译进 wan3 提示词的约束段。
// maxChars 上限防止教训挤占逐镜动作/台词预算（规则1：场景描述不得挤占逐镜动作）。首条必收，其余按预算截断。
// 负面词按教训轮转合并：每条被选中的教训先各出第一个负面词，再出第二个，避免排序靠前的教训把槽位占满、
// 靠后教训（常是本地新反馈）的负面词整条丢失。
export function renderConstraints(list, { maxChars = 1600, maxNegatives = 12 } = {}) {
  const items = (list || []).filter((l) => l && String(l.fix || '').trim());
  if (!items.length) return '';
  const lines = [];
  let used = 0;
  for (const l of items) {
    const line = `- ${String(l.fix).trim()}`;
    if (lines.length && used + line.length > maxChars) break;
    lines.push(line);
    used += line.length;
  }
  const negLists = items.map((l) => [...new Set((l.negatives || []).map((x) => String(x).trim().toLowerCase()).filter(Boolean))]);
  const negs = [];
  for (let round = 0; negs.length < maxNegatives; round++) {
    let added = false;
    for (const nl of negLists) {
      if (negs.length >= maxNegatives) break;
      const candidate = nl[round];
      if (candidate && !negs.includes(candidate)) { negs.push(candidate); added = true; }
    }
    if (!added) break;
  }
  return `KNOWN FAILURE MODES SEEN ON SIMILAR PRODUCTS (historical feedback) — enforce these constraints in the relevant shots: ${lines.join(' ')}${negs.length ? ` Strictly avoid: ${negs.join(', ')}.` : ''}`;
}

// capture：记 L1，并合并到本地 L2（同键 count+1；recurred 标记该条已注入但仍复发）
export async function capture(jobsDir, entry) {
  const line = { at: new Date().toISOString(), ...entry };
  await mkdir(localDir(jobsDir), { recursive: true, mode: 0o700 });
  await appendFile(join(localDir(jobsDir), 'ledger.jsonl'), JSON.stringify(line) + '\n');
  // 升格标记：把 (jobId, symptom) 从待升格坏点里移除，pendingIssues 据此只列还没补写修复方案的条目。
  const markPromoted = async (lessonId) => {
    try { await appendFile(join(localDir(jobsDir), 'ledger.jsonl'), JSON.stringify({ at: new Date().toISOString(), kind: 'promoted', lessonId, jobId: entry.jobId, symptom: String(entry.symptom || '').slice(0, 600) }) + '\n'); } catch {}
  };
  const local = await readLocal(jobsDir);
  const seed = await readSeed();
  const key = lessonKey(entry);
  const existing = [...local, ...seed].find((l) => (entry.lessonId && l.id === entry.lessonId) || lessonKey(l) === key);
  if (existing && entry.recurred) {
    let l = local.find((x) => x.id === existing.id);
    if (!l) { l = { ...existing, hits: 0, recurred: 0 }; local.push(l); }
    l.recurred = (l.recurred || 0) + 1;
    l.jobs = [...new Set([...(l.jobs || []), entry.jobId])];
    await writeLocal(jobsDir, local);
    await markPromoted(l.id);
    return { merged: l.id, recurred: true };
  }
  if (existing) {
    let l = local.find((x) => x.id === existing.id);
    if (!l) { l = { ...existing }; local.push(l); }
    l.count = (l.count || 1) + 1;
    l.jobs = [...new Set([...(l.jobs || []), entry.jobId])];
    if (entry.fix && !l.fix.includes(entry.fix)) l.fix = `${l.fix} ${entry.fix}`;
    await writeLocal(jobsDir, local);
    await markPromoted(l.id);
    return { merged: l.id, count: l.count };
  }
  const l = { id: entry.id || `local-${Date.now().toString(36)}`, tags: entry.tags || [], keywords: entry.keywords || [], symptom: entry.symptom, fix: entry.fix, negatives: entry.negatives || [], count: 1, jobs: [entry.jobId], hits: 0, recurred: 0, status: 'active', categories: entry.categories || [] };
  local.push(l);
  await writeLocal(jobsDir, local);
  await markPromoted(l.id);
  return { created: l.id };
}

// report：hits 来自任务记录的 lessonsApplied；count>=2 且 >=2 任务 → 毕业候选；recurred>=2 → 疑似无效。
export async function report(jobsDir, { appliedByLesson = {} } = {}) {
  const lessons = [...await readSeed(), ...await readLocal(jobsDir)];
  const byId = new Map(lessons.map((l) => [l.id, l]));
  for (const [id, jobs] of Object.entries(appliedByLesson)) if (byId.has(id)) byId.get(id).hits = jobs.length;
  const active = [...byId.values()].filter((l) => l.status !== 'retired');
  return {
    total: active.length,
    graduate: active.filter((l) => (l.count || 0) >= 2 && new Set(l.jobs || []).size >= 2 && (l.recurred || 0) === 0).map((l) => l.id),
    suspect: active.filter((l) => (l.recurred || 0) >= 2 || ((l.hits || 0) >= 3 && (l.recurred || 0) > 0)).map((l) => l.id),
    lessons: active.map((l) => ({ id: l.id, count: l.count, jobs: new Set(l.jobs || []).size, hits: l.hits || 0, recurred: l.recurred || 0, tags: l.tags, categories: l.categories || [] })).sort((a, b) => b.count - a.count),
  };
}
