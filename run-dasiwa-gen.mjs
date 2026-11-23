#!/usr/bin/env node
// DaSiWa 生成驱动 —— 独立于插件，不改插件任何代码/配置。
// 读已产出的 wan3-pe 五段式 prompt（t2v 唯一验收模式），POST DaSiWa EAS 生成 30s，轮询到 done，下载成片。
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE = 'https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test';
const TOKEN = 'MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==';
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
const dir = '/root/video-make/test6/jobs/pdp-rl-jacket-dasiwa-30s';
const jobFile = '/root/video-make/test6/jobs/pdp-rl-jacket-dasiwa-30s.json';
const log = m => appendFile(join(dir,'dasiwa-720-gen.log'), `[${new Date().toISOString()}] ${m}\n`);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const job = JSON.parse(await readFile(jobFile,'utf8'));
const prompt = job.wan3Prompt || job.nativePrompt;
if (!prompt) throw new Error('no prompt');
await log(`prompt length=${prompt.length}`);

// 提交生成（一次 POST）
let res = await fetch(BASE + '/v1/generate', { method:'POST', headers:H, body:JSON.stringify({ engine:'dasiwa', mode:'t2v', prompt, duration:30, resolution:'704x1280', seed:8301 }), redirect:'error' });
if (!res.ok) throw new Error('submit HTTP ' + res.status + ' ' + (await res.text()).slice(0,400));
const sub = await res.json();
await log('task_id=' + sub.task_id + ' status=' + sub.status);
await writeFile(join(dir,'dasiwa-task.txt'), sub.task_id);

// 轮询
const until = Date.now() + 50*60*1000; // 50 分钟
let settled = false;
while (Date.now() < until && !settled) {
  await sleep(20_000);
  const r = await fetch(BASE + '/v1/status/' + sub.task_id, { headers:{ Authorization:`Bearer ${TOKEN}` }, redirect:'error' });
  if (!r.ok) { await log('poll HTTP ' + r.status); continue; }
  const t = await r.json();
  await log(`status=${t.status} progress=${t.progress??''} ${t.error?('error='+t.error):''}`);
  if (t.status === 'error') { await writeFile(join(dir,'dasiwa-status.txt'),'error'); throw new Error('dasiwa error: ' + (t.error||'unknown')); }
  if (t.status === 'done') {
    const v = await fetch(BASE + '/v1/video/' + sub.task_id, { headers:{ Authorization:`Bearer ${TOKEN}` }, redirect:'error' });
    if (!v.ok) throw new Error('download HTTP ' + v.status);
    const bytes = Buffer.from(await v.arrayBuffer());
    await writeFile(join(dir,'dasiwa-720.mp4'), bytes);
    await log(`saved ${bytes.length} bytes video_size=${t.video_size}`);
    await writeFile(join(dir,'dasiwa-status.txt'),'done');
    settled = true;
  }
}
if (!settled) { await writeFile(join(dir,'dasiwa-status.txt'),'timeout'); throw new Error('poll timeout'); }
