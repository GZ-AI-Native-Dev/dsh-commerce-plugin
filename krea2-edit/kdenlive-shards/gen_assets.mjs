// wan3 素材生成：2 条街景/城市底 + 1 张绿幕相机图
// 计费：wan3.0-video-prime 5s ×2 + wanx2.1-t2i-turbo ×1（用户已确认）
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const env = readFileSync('/root/video-make/clipforge/data/wan-private.env', 'utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)?.[1];
const BASE = 'https://dashscope-intl.aliyuncs.com/api/v1';
const OUT = '/root/video-make/krea2-edit/kdenlive-shards/gen';
mkdirSync(OUT, { recursive: true });
if (!KEY) throw new Error('no api key');

const V_TASKS = [
  { id: 'bg_street', model: 'wan3.0-video-prime', prompt:
    `[Core Task] Vertical 9:16 cinematic b-roll of a Hong Kong street at night: neon signs, wet asphalt reflections, light traffic streaks, slow forward push-in, shallow depth of field, realistic handheld photography.
[Camera & Core Constraints] single fixed shot, slow push-in, 5 seconds, 9:16, no cuts.
[Negative Prompts] no text overlay, no watermark, no people in close-up, no distorted geometry.` },
  { id: 'bg_city', model: 'wan3.0-video-prime', prompt:
    `[Core Task] Vertical 9:16 cinematic b-roll of a modern city skyline at dusk: glass towers with warm window lights, blue hour sky, slow lateral pan, gentle lens flare, realistic photography.
[Camera & Core Constraints] single fixed shot, slow lateral pan, 5 seconds, 9:16, no cuts.
[Negative Prompts] no text overlay, no watermark, no people, no distorted geometry.` },
];

const I_TASK = {
  id: 'cam_green', model: 'wanx2.1-t2i-turbo', prompt:
    'Product photo of a professional black DSLR camera, exact front view, centered, whole camera fully visible inside frame, on a perfectly flat pure chroma-green background (#00FF00), even studio lighting, razor sharp details, no text, no watermark, no shadows, no people',
};

async function post(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}
async function get(path) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${KEY}` } });
  return res.json();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function poll(taskId, pick) {
  for (let i = 0; i < 120; i++) {
    const d = await get(`/tasks/${taskId}`);
    const st = d.output?.task_status;
    if (st === 'SUCCEEDED') return pick(d);
    if (['FAILED', 'CANCELED'].includes(st)) throw new Error(`task failed: ${JSON.stringify(d.output).slice(0, 400)}`);
    await sleep(5000);
  }
  throw new Error('timeout');
}
async function dl(url, file) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  writeFileSync(file, buf);
  console.log('saved', file, (buf.length / 1024).toFixed(0) + 'KB');
}

const jobs = [];
for (const t of V_TASKS) {
  const d = await post('/services/aigc/video-generation/video-synthesis', {
    model: t.model,
    input: { prompt: t.prompt, media: [] },
    parameters: { resolution: '720P', duration: 5, ratio: '9:16', prompt_extend: false, audio: false },
  });
  console.log('video submitted', t.id, d.output.task_id);
  jobs.push((async () => {
    const url = await poll(d.output.task_id, dd => dd.output.video_url || dd.output.results?.[0]?.url);
    await dl(url, resolve(OUT, `${t.id}.mp4`));
  })());
}

{
  const d = await post('/services/aigc/text2image/image-synthesis', {
    model: I_TASK.model,
    input: { prompt: I_TASK.prompt },
    parameters: { n: 1, size: '1280*720', prompt_extend: false },
  });
  console.log('image submitted', d.output.task_id);
  jobs.push((async () => {
    const url = await poll(d.output.task_id, dd => dd.output.results?.[0]?.url);
    await dl(url, resolve(OUT, 'cam_green.png'));
  })());
}

await Promise.all(jobs);
console.log('ALL DONE');