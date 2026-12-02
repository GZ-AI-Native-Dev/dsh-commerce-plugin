// 经验池：L1 ledger.jsonl（追加，不参与推理）→ L2 lessons.json（按标签检索后注入写手）→ L3 闸门/skill 规则（人工审批后随版本发布）。
// 种子集随包在 skills/lessons/seed.json；用户本地增长的部分在 <jobsDir>/lessons/。只存模式层，不含商品/台词/客户信息。
import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SEED_URL = new URL('./seed.json', import.meta.url);
const DEFAULT_K = 6;
const MAX_CHARS = 6000;
const norm = (x) => String(x ?? '').toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const stamp = (file) => (file.lessons || []).map((l) => (l.model ? l : { ...l, model: file.model || 'wan3.0' }));

export async function readSeed() {
  try { return stamp(JSON.parse(await readFile(SEED_URL, 'utf8'))); } catch { return []; }
}

const localDir = (jobsDir) => join(jobsDir, 'lessons');

export async function readLocal(jobsDir) {
  if (!jobsDir) return [];
  try { return stamp(JSON.parse(await readFile(join(localDir(jobsDir), 'lessons.json'), 'utf8'))); } catch { return []; }
}

async function writeLocal(jobsDir, lessons) {
  await mkdir(localDir(jobsDir), { recursive: true, mode: 0o700 });
  await writeFile(join(localDir(jobsDir), 'lessons.json'), JSON.stringify({ version: 1, lessons }, null, 2));
}

// 标签取末段词干做前缀匹配（wipe→wip 匹配 wiping/wiped；prop:bottle→bott），关键词精确包含。
function tagHit(tag, text) {
  const seg = norm(tag).split(':').pop();
  if (seg.length < 3) return false;
  return new RegExp(`\\b${escapeRe(seg.slice(0, Math.max(3, seg.length - 1)))}`).test(text);
}

export const lessonKey = (l) => [...(l.tags || [])].map(norm).sort().join('|') + '|' + norm(l.symptom);
// 教训标注的系列（wan3.0）需与实际模型（wan3.0-video-prime）前缀匹配，系列升级后旧教训失效。
export const modelMatches = (lessonModel, model) => String(lessonModel).split(',').some((m) => m === 'any' || model === m || model.startsWith(m));

export function scoreLesson(l, text) {
  let score = 0;
  for (const t of l.tags) if (tagHit(t, text)) score += 2;
  for (const k of l.keywords || []) if (norm(k) && text.includes(norm(k))) score += 1;
  if (!score) return 0;
  return score + Math.min(l.count || 1, 3) * 0.3;
}

// 从多个池子合并去重（本地同名条目覆盖种子），按与 brief 的相关度取 top-k，并限制总字符数。
export function selectLessons(pools, context, { k = DEFAULT_K, maxChars = MAX_CHARS, model } = {}) {
  const text = norm(context);
  const byKey = new Map();
  for (const l of pools.flat()) {
    if (!l || l.status === 'retired') continue;
    if (l.model && model && !modelMatches(l.model, model)) continue;
    const key = l.id || lessonKey(l);
    byKey.set(key, l);
  }
  const scored = [...byKey.values()].map((l) => ({ l, s: scoreLesson(l, text) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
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
  return `\n\n【已知失败模式（来自历史客户反馈；只在与本单相关时落实为约束，不要为此新增原需求没有的动作或镜头）】\n${list.map((l, i) => renderLesson(l, i + 1)).join('\n')}`;
}

// capture：记 L1，并合并到本地 L2（同键 count+1；recurred 标记该条已注入但仍复发）
export async function capture(jobsDir, entry) {
  const line = { at: new Date().toISOString(), ...entry };
  await mkdir(localDir(jobsDir), { recursive: true, mode: 0o700 });
  await appendFile(join(localDir(jobsDir), 'ledger.jsonl'), JSON.stringify(line) + '\n');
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
    return { merged: l.id, recurred: true };
  }
  if (existing) {
    let l = local.find((x) => x.id === existing.id);
    if (!l) { l = { ...existing }; local.push(l); }
    l.count = (l.count || 1) + 1;
    l.jobs = [...new Set([...(l.jobs || []), entry.jobId])];
    if (entry.fix && !l.fix.includes(entry.fix)) l.fix = `${l.fix} ${entry.fix}`;
    await writeLocal(jobsDir, local);
    return { merged: l.id, count: l.count };
  }
  const l = { id: entry.id || `local-${Date.now().toString(36)}`, tags: entry.tags || [], keywords: entry.keywords || [], symptom: entry.symptom, fix: entry.fix, negatives: entry.negatives || [], count: 1, jobs: [entry.jobId], hits: 0, recurred: 0, status: 'active', model: entry.model || 'wan3.0' };
  local.push(l);
  await writeLocal(jobsDir, local);
  return { created: l.id };
}

// report：hits 来自任务记录的 lessonsApplied；count>=2 且 >=2 任务 → 毕业候选；recurred>=2 → 疑似无效。
export async function report(jobsDir, { appliedByLesson = {}, model } = {}) {
  const lessons = [...await readSeed(), ...await readLocal(jobsDir)];
  const byId = new Map(lessons.map((l) => [l.id, l]));
  for (const [id, jobs] of Object.entries(appliedByLesson)) if (byId.has(id)) byId.get(id).hits = jobs.length;
  const active = [...byId.values()].filter((l) => l.status !== 'retired');
  return {
    total: active.length,
    graduate: active.filter((l) => (l.count || 0) >= 2 && new Set(l.jobs || []).size >= 2 && (l.recurred || 0) === 0).map((l) => l.id),
    suspect: active.filter((l) => (l.recurred || 0) >= 2 || ((l.hits || 0) >= 3 && (l.recurred || 0) > 0)).map((l) => l.id),
    stale: model ? active.filter((l) => !modelMatches(l.model, model)).map((l) => l.id) : [],
    lessons: active.map((l) => ({ id: l.id, count: l.count, jobs: new Set(l.jobs || []).size, hits: l.hits || 0, recurred: l.recurred || 0, tags: l.tags })).sort((a, b) => b.count - a.count),
  };
}
