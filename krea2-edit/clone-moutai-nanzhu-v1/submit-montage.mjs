/**
 * 无口播复刻混剪：不经插件/根管线的口播闸门，按 wan3-pe 五段提示词直连 wan3。
 * 提示词须先过 gate-video-prompt.mjs --strict --wan3pe --single-person --scene-image 3（无台词，不带 --lipsync）。
 *
 * 用法：node submit-montage.mjs submit | status <taskId> | fetch <taskId>
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const phase = process.argv[2] || 'status';
const env = {};
for (const line of readFileSync('/root/video-make/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const KEY = env.CLIPFORGE_VIDEO_API_KEY || env.DASHSCOPE_API_KEY, BASE_URL = env.CLIPFORGE_VIDEO_BASE_URL, MODEL = env.CLIPFORGE_VIDEO_MODEL;
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' };
const OUT = join(base, 'outputs');
const DURATION = Number(process.env.DURATION || 25), RESOLUTION = process.env.RESOLUTION || '720P', RATIO = process.env.RATIO || 'adaptive', OUT_NAME = process.env.OUT_NAME || 'final.mp4'; mkdirSync(OUT, { recursive: true });
const STATE = join(OUT, 'task-state-' + OUT_NAME.replace(/\.mp4$/, '') + '.json');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const assets = [join(base, 'inputs/character-nanzhu.jpg'), join(base, 'inputs/product-moutai.jpg'), join(base, process.env.SCENE_FRAME || 'scene-and-script/scene-frame-1.95s.png'), join(base, 'inputs/reference-video.mp4')];
const promptPath = join(base, process.env.PROMPT_FILE || 'scene-and-script/prompt-montage.txt');
const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');

async function task(id) {
  const r = await fetch(`${BASE_URL}/tasks/${id}`, { headers: H });
  const j = await r.json();
  return { http: r.status, status: j?.output?.task_status, stage: j?.output?.task_metrics, video: j?.output?.video_url, err: j?.output?.message || j?.message || (r.ok ? '' : JSON.stringify(j).slice(0, 300)) };
}

if (phase === 'submit') {
  const prompt = readFileSync(promptPath, 'utf8');
  const body = { model: MODEL, input: { prompt, media: assets.slice(0, 3).map((p) => ({ type: 'reference_image', url: b64(p) })) }, parameters: { resolution: RESOLUTION, duration: DURATION, ratio: RATIO, audio: true, prompt_extend: false } };
  const res = await fetch(`${BASE_URL}/services/aigc/video-generation/video-synthesis`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  const j = await res.json();
  const id = j?.output?.task_id;
  console.log('SUBMIT', res.status, JSON.stringify(j).slice(0, 400));
  if (!id) process.exit(1);
  const state = { taskId: id, model: MODEL, parameters: body.parameters, promptSha256: sha(promptPath), promptChars: prompt.length, assets: assets.slice(0, 3).map((p) => ({ path: p, sha256: sha(p) })), referenceVideo: { path: assets[3], sha256: sha(assets[3]), role: 'scene inspection only, not submitted' }, submittedAt: new Date().toISOString(), seed: null };
  writeFileSync(STATE, JSON.stringify(state, null, 2));
} else if (phase === 'status' || phase === 'fetch') {
  const id = process.argv[3] || JSON.parse(readFileSync(STATE, 'utf8')).taskId;
  const t = await task(id);
  console.log(JSON.stringify(t));
  if (phase === 'fetch' && t.video) {
    const r = await fetch(t.video); const buf = Buffer.from(await r.arrayBuffer());
    const dst = join(OUT, OUT_NAME); writeFileSync(dst, buf);
    const st = JSON.parse(readFileSync(STATE, 'utf8'));
    st.videoUrl = t.video; st.videoSha256 = createHash('sha256').update(buf).digest('hex'); st.bytes = buf.length; st.fetchedAt = new Date().toISOString();
    writeFileSync(STATE, JSON.stringify(st, null, 2));
    console.log('SAVED', dst, buf.length);
  }
} else { console.log('usage: submit | status <taskId> | fetch <taskId>'); }
