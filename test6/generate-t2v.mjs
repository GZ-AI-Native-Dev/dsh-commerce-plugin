#!/usr/bin/env node
// KAISTEEL 30s 口播广告 — Wan 3.0 (wan3.0-video-prime) 纯文生视频 + audio:true
// 提示词从 prompt.txt 读取；无 media（参考图已按用户要求跳过）。
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT_DIR = '/root/video-make/test6';
const env = (await readFile('/root/video-make/.env', 'utf8')).split(/\r?\n/);
const get = k => env.find(l => l.startsWith(k + '='))?.slice(k.length + 1).replace(/^['"]|['"]$/g, '');
const key = get('DASHSCOPE_API_KEY');
const base = 'https://dashscope-intl.aliyuncs.com/api/v1';
if (!key) throw new Error('缺少 DASHSCOPE_API_KEY');

const MODEL = 'wan3.0-video-prime';
const prompt = (await readFile(join(OUT_DIR, 'prompt.txt'), 'utf8')).trim();

const body = JSON.stringify({
  model: MODEL,
  input: { prompt },
  parameters: { duration: 30, resolution: '1080P', ratio: '16:9', audio: true, prompt_extend: false },
});
const headers = {
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  'X-DashScope-Async': 'enable',
  'X-DashScope-DataInspection': '{"input":"disable","output":"disable"}',
};
const submit = await fetch(base + '/services/aigc/video-generation/video-synthesis', {
  method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(60000),
});
const submitText = await submit.text();
let submitJson;
try { submitJson = JSON.parse(submitText); } catch { throw new Error('提交 HTTP ' + submit.status + ' 非JSON：' + submitText.slice(0, 500)); }
if (!submit.ok) throw new Error('提交失败 HTTP ' + submit.status + '：' + submitText.slice(0, 500));
const taskId = submitJson.output?.task_id;
if (!taskId) throw new Error('未返回任务ID：' + submitText.slice(0, 500));
console.error(`[submitted] task_id=${taskId} request_id=${submitJson.request_id || ''}`);
await writeFile(join(OUT_DIR, 'task_id.txt'), taskId + '\n', 'utf8');

const deadline = Date.now() + 40 * 60 * 1000;
while (Date.now() < deadline) {
  await new Promise(r => setTimeout(r, 15000));
  const st = await fetch(base + `/tasks/${taskId}`, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(30000) });
  const stJson = await st.json();
  const s = stJson.output?.task_status;
  console.error(`[poll] ${s} @ ${new Date().toISOString()}`);
  if (s === 'SUCCEEDED') {
    const videoUrl = stJson.output.video_url;
    if (!videoUrl) throw new Error('SUCCEEDED 但无 video_url：' + JSON.stringify(stJson.output).slice(0, 500));
    const dl = await fetch(videoUrl, { redirect: 'follow', signal: AbortSignal.timeout(300000) });
    if (!dl.ok) throw new Error('视频下载失败 HTTP ' + dl.status);
    const out = join(OUT_DIR, 'kaisteel-30s-voiceover.mp4');
    await writeFile(out, Buffer.from(await dl.arrayBuffer()));
    console.log(JSON.stringify({ taskId, out, size: (await readFile(out)).length, videoUrl }, null, 2));
    process.exit(0);
  }
  if (s === 'FAILED' || s === 'CANCELED') {
    throw new Error('任务 ' + s + '：' + JSON.stringify({ code: stJson.output?.code, message: stJson.output?.message, error_message: stJson.output?.error_message }));
  }
}
throw new Error('40 分钟超时仍未完成，task_id=' + taskId);
