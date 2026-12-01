/**
 * 直接提交 wan3（wan3.0-video-prime）：prompt-<mode>.txt + 两张参考图，单次生成 15s。
 * 用法：node submit-wan3.mjs <commerce|fashion>   （须从 /root/video-make 运行；读取 .env，不打印密钥）
 * 现有 scripts/clone-ugc-mode.mjs 绑定复刻参考片流程、插件 jobs 路径含规划/审批编排，均不适合「已有过闸提示词直接提交」。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2];
if (!['commerce', 'fashion'].includes(mode)) { console.error('mode 必须是 commerce 或 fashion'); process.exit(1); }
const outDir = join(base, mode === 'commerce' ? 'outputs-commerce' : 'outputs-fashion');
mkdirSync(outDir, { recursive: true });

const env = {};
for (const line of readFileSync('/root/video-make/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const KEY = env.CLIPFORGE_VIDEO_API_KEY || env.DASHSCOPE_API_KEY;
const BASE = env.CLIPFORGE_VIDEO_BASE_URL.replace(/\/+$/, ''), MODEL = env.CLIPFORGE_VIDEO_MODEL;
const opts = JSON.parse(env.CLIPFORGE_VIDEO_OPTIONS || '{}');
if (!KEY || !BASE || !MODEL) { console.error('缺少视频模型配置'); process.exit(1); }

const images = [join(base, 'inputs/refined/presenter-turnaround.png'), join(base, 'inputs/refined/product-views.png')];
const prompt = readFileSync(join(base, `prompt-${mode}.txt`), 'utf8');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const receiptPath = join(outDir, 'submission.json');
const finalPath = join(outDir, 'raw.mp4');

const body = { model: MODEL, input: { prompt, media: images.map(p => ({ type: 'reference_image', url: 'data:image/png;base64,' + readFileSync(p).toString('base64') })) },
  parameters: { resolution: opts.resolution || '720P', duration: 15, ratio: '9:16', audio: true, prompt_extend: false } };

let receipt = existsSync(receiptPath) ? JSON.parse(readFileSync(receiptPath, 'utf8')) : null;
if (receipt?.taskId && !process.argv.includes('--resubmit')) {
  console.log('已有提交回执，继续轮询 ' + receipt.taskId);
} else {
  if (receipt?.taskId) { console.error('已有提交记录；结果不确定时不得重复提交。'); process.exit(1); }
  receipt = { mode, model: MODEL, submittedAt: new Date().toISOString(), status: 'submitted_or_unknown', requestId: `${mode}-15s-en-v1`,
    parameters: body.parameters, assets: images.map(p => ({ path: p, role: images.indexOf(p) === 0 ? 'Image 1 presenter' : 'Image 2 product', sha256: sha(readFileSync(p)) })),
    promptSha256: sha(prompt) };
  writeFileSync(receiptPath, JSON.stringify(receipt, null, 2));
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', redirect: 'error',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.output?.task_id) { receipt.status = 'submit_failed'; receipt.httpStatus = res.status; receipt.message = String(data.message || data.error_message || '').slice(0, 300); writeFileSync(receiptPath, JSON.stringify(receipt, null, 2)); console.error('提交失败 HTTP ' + res.status + ' ' + receipt.message + '（不自动重试）'); process.exit(1); }
  receipt.taskId = data.output.task_id; receipt.status = 'queued'; writeFileSync(receiptPath, JSON.stringify(receipt, null, 2));
  console.log('SUBMITTED task=' + receipt.taskId + ' model=' + MODEL + ' duration=15s billed=15s');
}

let last = '';
for (;;) {
  await new Promise(r => setTimeout(r, 10000));
  const t = await (await fetch(BASE + '/tasks/' + receipt.taskId, { headers: { Authorization: `Bearer ${KEY}` } })).json();
  const st = t?.output?.task_status || ''; const pct = t?.output?.task_metrics?.TOTAL ?? '';
  const line = st + (pct ? ' ' + JSON.stringify(t.output.task_metrics) : '');
  if (line !== last) { last = line; console.log(`[${new Date().toISOString()}] ${line}`); }
  if (st === 'SUCCEEDED') {
    const url = t.output.video_url || t.output.results?.[0]?.url;
    const v = await fetch(url); const buf = Buffer.from(await v.arrayBuffer());
    writeFileSync(finalPath, buf);
    Object.assign(receipt, { status: 'succeeded', finishedAt: new Date().toISOString(), videoUrl: url, file: finalPath, bytes: buf.length, sha256: sha(buf), usage: t.output.usage || null });
    writeFileSync(receiptPath, JSON.stringify(receipt, null, 2));
    console.log('DONE ' + finalPath + ' sha256=' + receipt.sha256); break;
  }
  if (st === 'FAILED' || st === 'UNKNOWN' || st === 'CANCELED') {
    Object.assign(receipt, { status: st.toLowerCase(), message: String(t.output?.message || t.output?.error_message || '').slice(0, 500) });
    writeFileSync(receiptPath, JSON.stringify(receipt, null, 2));
    console.error('TASK ' + st + ' ' + receipt.message + '（读 message 再决策，不自动重提）'); process.exit(1);
  }
}
