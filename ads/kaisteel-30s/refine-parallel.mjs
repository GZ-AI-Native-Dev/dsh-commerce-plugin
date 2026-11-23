#!/usr/bin/env node
// 并行精修多张产品图：每张来源图独立喂给 qwen-image-3.0-pro（dashscope-multimodal 协议），
// 忠实重绘、只清理广告叠字/背景，保留 SKU 与各自可见物理细节（开/合状态互不串改）。
// 全部请求并发（Promise.allSettled），单张失败不拖累其余。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = '/root/video-make';
const REF = join(ROOT, 'ads/kaisteel-30s/ref');
const OUT_DIR = join(ROOT, 'ads/kaisteel-30s/refined');

// ---- 读取 .env ----
const env = (await readFile(join(ROOT, '.env'), 'utf8')).split(/\r?\n/);
const get = k => env.find(l => l.startsWith(k + '='))?.slice(k.length + 1).replace(/^['"]|['"]$/g, '');
const key = get('CLIPFORGE_IMAGE_API_KEY') || get('DASHSCOPE_API_KEY');
const base = (get('CLIPFORGE_IMAGE_BASE_URL') || 'https://dashscope-intl.aliyuncs.com/api/v1').replace(/\/$/, '');
const endpoint = get('CLIPFORGE_IMAGE_ENDPOINT') || '/services/aigc/multimodal-generation/generation';
const model = get('CLIPFORGE_IMAGE_MODEL') || 'qwen-image-3.0-pro';
if (!key) throw new Error('缺少 CLIPFORGE_IMAGE_API_KEY / DASHSCOPE_API_KEY');

// 要精修的产品状态图（名称 → 输出名）
const targets = ['custom-open-v3', 'custom-closed-v3', 'custom-open-state', 'custom-closed-state', 'catalog-max-1'];

// ---- 忠实重绘提示词：保留各自输入图的内容，只清理广告层 ----
const prompt = [
  'Create one premium photographic reference image of the EXACT outdoor kitchen in the input. This is faithful photo retouching, preserving the existing SKU and all visible physical details, and keeping the exact open/closed state of the canopy and grill lid shown in the input.',
  'Present the complete product alone with comfortable framing margins on a clean neutral studio background, grounded by a soft contact shadow. Keep the source subject composition and genuine accessories; remove only detached advertising graphics, watermarks and stray text.',
  'Use a broad soft key light and gentle edge separation. Render true material texture, accurate color and crisp edges with restrained highlights. Keep the current viewpoint and all visible components.',
  'The frame contains the photographed subject only: remove surrounding promotional banners, price stickers, logos and layout graphics without altering any lettering printed on the product. Recover only details visible in the input; preserve unresolved details instead of inventing new features.',
  'One product, one composition, suitable as a video identity reference. Natural premium product photography suitable for a realistic demonstration.'
].join(' ');

// ---- 单张精修（复刻 editReference 的 dashscope-multimodal 分支）----
async function refine(name) {
  const t0 = Date.now();
  const srcBytes = await readFile(join(REF, name + '.jpg'));
  if (srcBytes.length > 10 * 1024 * 1024) throw new Error(name + ' 超过10MB');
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
  const res = await fetch(base + endpoint, { method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(240000) });
  const text = await res.text();
  let result;
  try { result = JSON.parse(text); } catch { throw new Error(name + ' HTTP ' + res.status + ' 非JSON：' + text.slice(0, 400)); }
  if (!res.ok) throw new Error(name + ' HTTP ' + res.status + '：' + text.slice(0, 400));
  const content = result.output?.choices?.[0]?.message?.content;
  const output = result.data?.[0] || (Array.isArray(content) ? content.find(x => x.image) : undefined) || result.output?.results?.[0];
  const url = output?.image || output?.url;
  const b64 = output?.b64_json;
  let bytes;
  if (b64) bytes = Buffer.from(b64, 'base64');
  else if (url) {
    const dl = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(120000) });
    if (!dl.ok) throw new Error(name + ' 下载失败 HTTP ' + dl.status);
    bytes = Buffer.from(await dl.arrayBuffer());
  } else throw new Error(name + ' 未返回图片；request_id=' + (result.request_id || ''));
  const out = join(OUT_DIR, name + '.png');
  await writeFile(out, bytes);
  return { name, out, bytes: bytes.length, seconds: +((Date.now() - t0) / 1000).toFixed(1), requestId: result.request_id || null };
}

// ---- 并发执行 ----
await mkdir(OUT_DIR, { recursive: true });
console.error(`[start] 并发精修 ${targets.length} 张 →`, targets.join(', '));
const settled = await Promise.allSettled(targets.map(refine));
const ok = [], failed = [];
settled.forEach((s, i) => {
  if (s.status === 'fulfilled') ok.push(s.value);
  else failed.push({ name: targets[i], error: s.reason?.message || String(s.reason) });
});
console.error(`[done] 成功 ${ok.length} / ${targets.length}`);
if (failed.length) console.error('[failed]', JSON.stringify(failed, null, 2));
console.log(JSON.stringify({ ok: ok.map(o => o.out), details: ok, failed }, null, 2));
