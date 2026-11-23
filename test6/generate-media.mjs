#!/usr/bin/env node
// KAISTEEL 30s 口播广告 — Wan 3.0 (wan3.0-video-prime) reference_image 生成 + audio:true
// 5 张精修产品图以公开 HTTPS URL 作为 reference_image 传入（顺序 = 图1..图5）。
// 流程：提交 video-synthesis（异步）→ 轮询 tasks → 下载视频。失败只读 message，不盲目重提。
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const OUT_DIR = '/root/video-make/test6';
const env = (await readFile('/root/video-make/.env', 'utf8')).split(/\r?\n/);
const get = k => env.find(l => l.startsWith(k + '='))?.slice(k.length + 1).replace(/^['"]|['"]$/g, '');
const key = get('DASHSCOPE_API_KEY');
const base = 'https://dashscope-intl.aliyuncs.com/api/v1';
if (!key) throw new Error('缺少 DASHSCOPE_API_KEY');

const MODEL = 'wan3.0-video-prime';
const promptPath = join(OUT_DIR, 'prompt.txt');
const prompt = (await readFile(promptPath, 'utf8')).trim();

// 提交前闸门：提示词必须经 wan3-pe + ai-transition-prompts 优化；参考图模式还需客户确认文件
execFileSync('node', ['/root/video-make/scripts/gate-video-prompt.mjs', promptPath, '--strict', '--reference-images'], { stdio: 'inherit' });

// 顺序即 prompt 中 图1..图5 的位置
const OSS_BASE = 'https://spicy-cc-us.oss-us-west-1.aliyuncs.com/kaisteel-test6';
const media = [
  'custom-closed-state.png', // 图1 合拢外观
  'custom-open-state.png',   // 图2 开启内部
  'catalog-max-1.png',       // 图3 MAX 系列
  'custom-closed-v3.png',    // 图4 合拢补充
  'custom-open-v3.png',      // 图5 开启补充
].map(f => ({ type: 'reference_image', url: `${OSS_BASE}/${f}` }));

const body = JSON.stringify({
  model: MODEL,
  input: { prompt, media },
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
