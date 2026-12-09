// RSI 命令行入口：capture 把一条客户反馈记入 L1 并合并到本地 L2；report 列出毕业候选与疑似无效条目。
export async function rsiCli(sub, args, { config, listJobs, readJob }) {
  const { capture, report, pendingIssues } = await import('./lessons.mjs');
  const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const list = (s) => s ? s.split(',').map((x) => x.trim()).filter(Boolean) : [];
  if (sub === 'capture') {
    const symptom = flag('--symptom'), fix = flag('--fix'), jobId = flag('--job');
    if (!symptom || !fix) throw new Error('rsi capture 需要 --symptom 与 --fix');
    return capture(config.jobsDir, { jobId, symptom, fix, tags: list(flag('--tags')), keywords: list(flag('--keywords')), negatives: list(flag('--negatives')), categories: list(flag('--category')), lessonId: flag('--lesson'), recurred: args.includes('--recurred') });
  }
  if (sub === 'report') {
    const appliedByLesson = {};
    for (const job of (await listJobs()).jobs) for (const id of (await readJob(job.jobId)).lessonsApplied || []) (appliedByLesson[id] ||= new Set()).add(job.jobId);
    return { ...await report(config.jobsDir, { appliedByLesson: Object.fromEntries(Object.entries(appliedByLesson).map(([k, v]) => [k, [...v]])) }), pending: await pendingIssues(config.jobsDir) };
  }
  throw new Error('Usage: node cli.mjs rsi capture --job ID --symptom "..." --fix "..." [--tags a,b] [--category 洗发,shampoo] [--negatives x,y] [--keywords x,y] [--lesson ID --recurred] | rsi report');
}
