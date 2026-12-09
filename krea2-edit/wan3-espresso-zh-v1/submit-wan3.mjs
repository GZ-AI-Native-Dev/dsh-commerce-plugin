/**
 * 咖啡机 30s 中文口播 · wan3.0-video-prime 直接复用 happywan v2 的提示词与参考图（同提示词 A/B 对照）。
 * 请求体结构与插件 submit() 完全一致：/services/aigc/video-generation/video-synthesis，
 * parameters {resolution:720P, audio:true, duration:30, ratio:9:16, prompt_extend:false}，仅换 model。
 * 用法（须从 /root/video-make 运行）：
 *   node krea2-edit/wan3-espresso-zh-v1/submit-wan3.mjs          # 提交并轮询到成片
 *   taskId 环境变量 TASK_ID=xxx node ... poll                    # 只轮询已有任务
 */
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const JOBS = '/root/video-make/clipforge/data/harness-jobs/happywan-espresso-zh-v2b';
const OUT_DIR = join(base, 'outputs');
const MODEL = 'wan3.0-video-prime';
const BASE_URL = 'https://dashscope-intl.aliyuncs.com/api/v1';

function loadEnv(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !m[1].startsWith('#')) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}
const env = { ...loadEnv('/root/video-make/.env'), ...loadEnv('/root/video-make/clipforge/data/wan-private.env') };
const apiKey = env.CLIPFORGE_VIDEO_API_KEY;
if (!apiKey) { console.error('缺少 CLIPFORGE_VIDEO_API_KEY'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dataImage = async (p) => 'data:image/png;base64,' + (await readFile(p)).toString('base64');

async function submit() {
  const prompt = (await readFile(join(base, 'prompt-reused-from-happywan-v2.txt'), 'utf8')).trim();
  const media = [
    { type: 'reference_image', url: await dataImage(join(JOBS, 'product-1.png')) },
    { type: 'reference_image', url: await dataImage(join(JOBS, 'product-2.png')) },
  ];
  const body = {
    model: MODEL,
    input: { prompt, media },
    parameters: { resolution: '720P', audio: true, duration: 30, ratio: '9:16', prompt_extend: false },
  };
  console.log(`[submit ${new Date().toISOString()}] model=${MODEL} prompt=${prompt.length} chars, 2 reference images, 30s 720P`);
  const res = await fetch(BASE_URL + '/services/aigc/video-generation/video-synthesis', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.output?.task_id) {
    console.error(`提交失败 HTTP ${res.status}: ` + JSON.stringify(data).slice(0, 800));
    process.exit(1);
  }
  console.log('TASK_ID ' + data.output.task_id);
  await writeFile(join(base, 'task.json'), JSON.stringify({ taskId: data.output.task_id, model: MODEL, submittedAt: new Date().toISOString(), promptFile: join(base, 'prompt-reused-from-happywan-v2.txt') }, null, 2));
  return data.output.task_id;
}

async function poll(taskId, minutes = 120) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const res = await fetch(`${BASE_URL}/tasks/${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    const data = await res.json().catch(() => ({}));
    const st = data.output?.task_status || `HTTP ${res.status}`;
    if (st !== last) { last = st; console.log(`[poll ${new Date().toISOString()}] ${st}${data.output?.message ? ' | ' + data.output.message : ''}`); }
    if (st === 'SUCCEEDED') {
      const url = data.output.video_url || data.output.results?.[0]?.url;
      if (!url) { console.error('任务成功但未返回视频 URL: ' + JSON.stringify(data).slice(0, 400)); process.exit(1); }
      console.log('VIDEO_URL ' + url);
      const v = await fetch(url);
      if (!v.ok) { console.error(`下载失败 HTTP ${v.status}`); process.exit(1); }
      await mkdir(OUT_DIR, { recursive: true });
      const buf = Buffer.from(await v.arrayBuffer());
      await writeFile(join(OUT_DIR, 'final.mp4.tmp'), buf);
      await rename(join(OUT_DIR, 'final.mp4.tmp'), join(OUT_DIR, 'final.mp4'));
      console.log(`COPIED ${join(OUT_DIR, 'final.mp4')} (${(buf.length / 1048576).toFixed(1)} MB)`);
      return;
    }
    if (['FAILED', 'CANCELED'].includes(st)) { console.error('任务失败: ' + JSON.stringify(data.output).slice(0, 600)); process.exit(1); }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + st); process.exit(2); }
    await sleep(8000);
  }
}

const taskId = process.env.TASK_ID || process.argv[3] || (process.argv[2] === 'poll' ? null : await submit());
if (!taskId) { console.error('poll 需要 TASK_ID'); process.exit(1); }
if (process.argv[2] === 'submit') await poll(taskId);
else if (process.argv[2] === 'poll') await poll(taskId);
else { const t = JSON.parse(readFileSync(join(base, 'task.json'), 'utf8')).taskId; await poll(t); }
