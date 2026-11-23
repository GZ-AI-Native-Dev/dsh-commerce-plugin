#!/usr/bin/env node
// 精修产品主视觉：把来源图喂给 qwen-image-3.0-pro（dashscope-multimodal 协议），
// 忠实重绘、只清理广告叠字/背景，保留 SKU 与全部可见物理细节。
// 复刻 clipforge/integrations/deepseek-harness/reference-images.mjs 的 editReference 请求。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = '/root/video-make';
const SRC = join(ROOT, 'ads/kaisteel-30s/ref/custom-open-v3.jpg');
const OUT_DIR = join(ROOT, 'ads/kaisteel-30s/refined');
const OUT = join(OUT_DIR, 'hero-open.png');

// ---- 读取 .env ----
const env = (await readFile(join(ROOT, '.env'), 'utf8')).split(/\r?\n/);
const get = k => env.find(l => l.startsWith(k + '='))?.slice(k.length + 1).replace(/^['"]|['"]$/g, '');
const key = get('CLIPFORGE_IMAGE_API_KEY') || get('DASHSCOPE_API_KEY');
const base = (get('CLIPFORGE_IMAGE_BASE_URL') || 'https://dashscope-intl.aliyuncs.com/api/v1').replace(/\/$/, '');
const endpoint = get('CLIPFORGE_IMAGE_ENDPOINT') || '/services/aigc/multimodal-generation/generation';
const model = get('CLIPFORGE_IMAGE_MODEL') || 'qwen-image-3.0-pro';
if (!key) throw new Error('缺少 CLIPFORGE_IMAGE_API_KEY / DASHSCOPE_API_KEY');

// ---- 精修提示词：忠实重绘，锁定可见事实 ----
const prompt = [
  'Create one premium photographic reference image of the EXACT outdoor kitchen in the input. This is faithful photo retouching, preserving the existing SKU and all visible physical details.',
  'Verified identity and immutable details: matte black powder-coated aluminium cabinet frame; a stainless steel gas grill with its lid propped open and glowing coals/elements; an integrated under-counter wine refrigerator with glass door and visible bottles; a brushed SUS304 solid stainless steel countertop with an integrated sink and single-lever faucet; a motorized lift-up canopy in the fully OPEN position; a modern stone terrace with an infinity-edge pool and dusk sky in the background.',
  'Present the complete product alone with comfortable framing margins on a clean neutral studio background, grounded by a soft contact shadow. Keep the source subject composition and genuine accessories; remove only detached advertising graphics, watermarks and stray text.',
  'Use a broad soft key light and gentle edge separation. Render true material texture, accurate color and crisp edges with restrained highlights. Keep the current viewpoint and all visible components.',
  'The frame contains the photographed subject only: remove surrounding promotional banners, price stickers, logos and layout graphics without altering any lettering printed on the product. Recover only details visible in the input; preserve unresolved details instead of inventing new features.',
  'One product, one composition, suitable as a video identity reference. Natural premium product photography suitable for a realistic demonstration.'
].join(' ');

// ---- 请求（复刻 editReference 的 dashscope-multimodal 分支）----
const srcBytes = await readFile(SRC);
if (srcBytes.length > 10 * 1024 * 1024) throw new Error('来源图超过10MB');
const body = JSON.stringify({
  model,
  input: { messages: [{ role: 'user', content: [{ image: 'data:image/jpeg;base64,' + srcBytes.toString('base64') }, { text: prompt }] }] },
  parameters: { size: '1600*1024', n: 1 },
});
const headers = {
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  'X-DashScope-DataInspection': '{"input":"disable","output":"disable"}',
};
console.error('[1/4] 提交图像精修请求 →', base + endpoint, '(payload', body.length, 'bytes)');
const t0 = Date.now();
const res = await fetch(base + endpoint, { method: 'POST', headers, body, redirect: 'error' });
console.error(`[2/4] 收到响应 HTTP ${res.status}，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
const text = await res.text();
let result;
try { result = JSON.parse(text); } catch { throw new Error(`HTTP ${res.status} 非JSON：${text.slice(0, 500)}`); }
if (!res.ok) throw new Error(`图像精修接口 HTTP ${res.status}；未自动重试：${text.slice(0, 600)}`);

// ---- 解析输出（url 或 b64_json）----
const content = result.output?.choices?.[0]?.message?.content;
const output = result.data?.[0] || (Array.isArray(content) ? content.find(x => x.image) : undefined) || result.output?.results?.[0];
const url = output?.image || output?.url;
const b64 = output?.b64_json;
let bytes;
console.error('[3/4] 解析输出：', b64 ? 'b64_inline' : (url ? 'url_download' : 'NONE'));
if (b64) bytes = Buffer.from(b64, 'base64');
else if (url) {
  const dl = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(120000) });
  if (!dl.ok) throw new Error('精修图下载失败 HTTP ' + dl.status);
  bytes = Buffer.from(await dl.arrayBuffer());
} else throw new Error('精修接口未返回图片；request_id=' + (result.request_id || '') + '；响应键=' + JSON.stringify(Object.keys(result)) + '；output键=' + JSON.stringify(result.output ? Object.keys(result.output) : null));
console.error('[4/4] 图片到手，', bytes.length, 'bytes');

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT, bytes);
console.log(JSON.stringify({ ok: true, out: OUT, bytes: bytes.length, requestId: result.request_id || result.id || null, usage: result.usage || null }, null, 2));
