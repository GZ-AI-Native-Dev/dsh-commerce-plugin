import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readSeed, selectLessons, renderLessons, renderConstraints, capture, report, readLocal, logIssue, readLedger, pendingIssues } from '../rsi/lessons.mjs';
import { CommerceJobs } from '../jobs.mjs';

test('种子集可读且每条字段完整', async () => {
  const seed = await readSeed();
  assert.ok(seed.length >= 10);
  for (const l of seed) for (const k of ['id', 'tags', 'symptom', 'fix', 'count', 'jobs']) assert.ok(l[k], `${l.id} 缺少 ${k}`);
  assert.equal(new Set(seed.map((l) => l.id)).size, seed.length);
});

test('按 brief 相关度选条，无关条目不注入', async () => {
  const seed = await readSeed();
  const picked = selectLessons([seed], '她在浴室把洗发水瓶放倒，然后撕开洗发巾擦拭头发', { k: 3 });
  assert.ok(picked.length > 0 && picked.length <= 3);
  assert.ok(picked.some((l) => l.id === 'release-topple-floats'));
  assert.ok(picked.some((l) => l.id === 'tear-sachet-morphs'));
  assert.ok(!picked.some((l) => l.id === 'cry-teardrops-fake'));
  assert.deepEqual(selectLessons([seed], '一段纯口播的产品介绍，没有任何动作', {}), []);
});

test('渲染预算与格式', async () => {
  const seed = await readSeed();
  const picked = selectLessons([seed], 'crying tears, tear the sachet, wipe hair, bottle topples, stain, sniff, glow mist, joy', { k: 6 });
  const text = renderLessons(picked);
  assert.ok(text.length <= 6000 + 200);
  assert.match(text, /历史失败模式/);
  assert.match(text, /→ 要求：/);
  assert.equal(renderLessons([]), '');
});

test('capture 写 L1 并合并到本地 L2，复发计数', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lessons-'));
  const first = await capture(dir, { jobId: 'job-a', symptom: '瓶子倒下时漂浮', fix: 'hand stays on the bottle', tags: ['action:topple', 'prop:bottle'], keywords: ['倒下'] });
  assert.equal(first.created.split('-')[0], 'local');
  assert.equal((await readLocal(dir)).length, 1);
  const ledger = (await readFile(join(dir, 'lessons', 'ledger.jsonl'), 'utf8')).trim().split('\n');
  assert.equal(ledger.length, 2, '记录行 + 升格标记行');
  assert.match(ledger[0], /"jobId":"job-a"/);
  assert.equal(JSON.parse(ledger[1]).kind, 'promoted');
  await capture(dir, { jobId: 'job-b', symptom: '瓶子倒下时漂浮', fix: 'hand stays on the bottle', tags: ['prop:bottle', 'action:topple'] });
  let local = await readLocal(dir);
  assert.equal(local.length, 1);
  assert.equal(local[0].count, 2);
  assert.deepEqual(local[0].jobs, ['job-a', 'job-b']);
  await capture(dir, { jobId: 'job-c', lessonId: 'cry-teardrops-fake', symptom: 'x', fix: 'x', recurred: true });
  local = await readLocal(dir);
  const cry = local.find((l) => l.id === 'cry-teardrops-fake');
  assert.equal(cry.recurred, 1);
  assert.equal(cry.count, 2, '复发不增加 count');
  const r = await report(dir, { appliedByLesson: { 'cry-teardrops-fake': ['job-c'] } });
  assert.ok(r.graduate.includes(local[0].id));
  assert.equal(r.lessons.find((x) => x.id === 'cry-teardrops-fake').hits, 1);
  assert.ok(!r.graduate.includes('cry-teardrops-fake'));
});

test('本地条目覆盖同键种子', async () => {
  const seed = await readSeed();
  const local = seed.filter((l) => l.id === 'cry-teardrops-fake').map((l) => ({ ...l, fix: 'LOCAL FIX' }));
  const picked = selectLessons([seed, local], 'crying tears');
  assert.equal(new Set(picked.map((x) => x.id)).size, picked.length);
  assert.equal(picked.find((x) => x.id === 'cry-teardrops-fake').fix, 'LOCAL FIX');
});

test('教训通用：不绑定模型系列，每条种子都带品类词', async () => {
  const seed = await readSeed();
  assert.ok(seed.every((l) => Array.isArray(l.categories) && l.categories.length));
  assert.ok(seed.every((l) => !l.model));
  const picked = selectLessons([seed], 'wipe the hair while crying');
  assert.ok(picked.length >= 2);
});

test('同类新商品按品类命中历史教训，其他品类不注入', async () => {
  const seed = await readSeed();
  // 新的洗发产品，简报没有任何旧动作词，仍按品类拿到该品类教训（动作命中的排前）
  const same = selectLessons([seed], '泰国女士在浴室里用新的干发洗发巾做无厘头喜剧，商品：XYZ 干发洗发巾');
  assert.ok(same.length > 0 && same.length <= 6);
  assert.ok(same.some((l) => ['tear-sachet-morphs', 'use-order-sniff-then-wipe', 'packaging-stays-spotless'].includes(l.id)));
  assert.deepEqual(selectLessons([seed], '一支口红的纯口播产品介绍，没有任何动作'), []);
  assert.deepEqual(selectLessons([seed], '模特穿着羽绒服在街头展示穿搭'), []);
  const local = await capture(await mkdtemp(join(tmpdir(), 'lessons-')), { jobId: 'job-z', symptom: 's', fix: 'f', tags: ['prop:bottle'], keywords: ['瓶子'], categories: ['洗发'] });
  assert.equal(local.created.split('-')[0], 'local');
});

test('整词匹配：短关键词/标签不得命中更长单词的子串', async () => {
  const seed = await readSeed();
  assert.deepEqual(selectLessons([seed], 'Teal GameSir controller with gold feather grips and a charging dock; adult woman lowers it onto the dock'), []);
  assert.ok(selectLessons([seed], 'she tears the sachet open while wiping her hair').some((l) => l.id === 'tear-sachet-morphs'));
  assert.ok(selectLessons([seed], 'the bottle topples and she is crying').some((l) => l.id === 'release-topple-floats'));
});

test('logIssue 只落 L1 且同任务同症状去重；pendingIssues 聚合待升格坏点', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lessons-'));
  assert.equal(await logIssue(dir, { jobId: 'job-a', check: 'dialogue', symptom: '台词语检未通过：完整率低' }), true);
  assert.equal(await logIssue(dir, { jobId: 'job-a', check: 'dialogue', symptom: '台词语检未通过：完整率低' }), false, '同任务同症状只记一次');
  assert.equal(await logIssue(dir, { jobId: 'job-b', check: 'dialogue', symptom: '台词语检未通过：完整率低' }), true);
  assert.equal((await readLocal(dir)).length, 0, 'L1 坏点不进 L2、不参与推理');
  let pending = await pendingIssues(dir);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].count, 2, '跨任务同症状聚合计数');
  assert.deepEqual([...pending[0].jobs].sort(), ['job-a', 'job-b']);
  assert.ok(pending[0].checks.includes('dialogue'));
  await capture(dir, { jobId: 'job-a', symptom: '台词语检未通过：完整率低', fix: 'slow even pacing, full sentences', tags: ['lipsync'] });
  pending = await pendingIssues(dir);
  assert.equal(pending[0].count, 1, 'capture 升格后的 (jobId,症状) 从待办移除');
  assert.deepEqual(pending[0].jobs, ['job-b']);
});

test('交付质检坏点经 recordIssues 自动落 L1：字符串与对象条目都支持，重复调用不重复记录', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lessons-'));
  const jobs = new CommerceJobs(async () => ({ jobsDir: dir }), { engine: {} });
  const c = await jobs.config();
  const job = { jobId: 'job-r', warnings: [], qualityReport: { status: 'issues', issues: ['台词语检未通过：y', { check: 'dialogue', details: ['完整率0.8', '纯净率0.7'] }, { check: 'content', details: [] }] } };
  await jobs.recordIssues(c, job);
  await jobs.recordIssues(c, job);
  const entries = (await readLedger(dir)).filter((e) => e.kind === 'quality-issue');
  assert.equal(entries.length, 2, '空 details 不记，重复调用去重');
  assert.ok(entries.some((e) => e.symptom === '台词语检未通过：y' && e.check === 'quality'));
  assert.ok(entries.some((e) => e.check === 'dialogue' && e.symptom.includes('完整率0.8') && e.symptom.includes('纯净率0.7')));
});

test('captureLesson 校验入参并升格为教训；rsiReport 汇总毕业候选与 pending', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lessons-'));
  const jobs = new CommerceJobs(async () => ({ jobsDir: dir }), { engine: {} });
  await assert.rejects(jobs.captureLesson({ symptom: 'x' }), /rsi capture 需要 fix/);
  await assert.rejects(jobs.captureLesson({ symptom: 'x', fix: 'y', tags: ['a', 1] }), /tags 须为字符串数组/);
  const first = await jobs.captureLesson({ jobId: 'job-f1', symptom: '举起罐子时罐子悬浮漂移', fix: 'the hand keeps gripping the jar through the whole lift', tags: ['prop:jar'], keywords: ['罐'], categories: ['咖啡'] });
  assert.ok(first.created);
  const second = await jobs.captureLesson({ jobId: 'job-f2', symptom: '举起罐子时罐子悬浮漂移', fix: 'grip stays closed', tags: ['prop:jar'] });
  assert.equal(second.merged, first.created);
  const rep = await jobs.rsiReport();
  const lesson = rep.lessons.find((l) => l.id === first.created);
  assert.equal(lesson.count, 2);
  assert.equal(lesson.jobs, 2);
  assert.ok(rep.graduate.includes(first.created), 'count≥2 且来自≥2任务 → 毕业候选');
  assert.ok(Array.isArray(rep.pending));
});

test('renderConstraints 只输出英文修复条款与合并负面词，且受字符预算约束', async () => {
  const seed = await readSeed();
  const picked = selectLessons([seed], 'she tears the sachet open while wiping her hair, the bottle topples', { k: 6 });
  const text = renderConstraints(picked, { maxChars: 400 });
  assert.ok(text.startsWith('KNOWN FAILURE MODES'));
  assert.ok(text.includes(`- ${picked[0].fix.slice(0, 40)}`), '得分最高的首条修复条款必收');
  assert.ok(/Strictly avoid: /.test(text), '负面词合并输出');
  assert.ok(!text.includes('→ 要求：'), '不含写手渲染格式的中文症状行');
  assert.ok(text.length <= 400 + 600, '预算截断生效（首条必收允许超出单条长度）');
  assert.ok(picked.slice(1).some((l) => !text.includes(String(l.fix).slice(0, 40))), '后续低分条目按预算截断');
  assert.equal(renderConstraints([]), '');
  assert.equal(renderConstraints([{ symptom: 'x' }]), '', '无 fix 的条目不渲染');
});
