// qwen-image-3.0-pro one-shot generator (paid; run only with explicit user approval).
// Usage: node gen-image.mjs --out frames/01.png --size 1152*2048 --prompt-file p.txt [--image ref1.png --image ref2.png]
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const getAll = (name) => args.reduce((acc, a, i) => (a === name ? [...acc, args[i + 1]] : acc), []);

const out = get('--out');
const size = get('--size') || '2048*2048';
const promptFile = get('--prompt-file');
const images = getAll('--image');
if (!out || !promptFile) throw new Error('--out and --prompt-file required');

const envPath = '/root/video-make/.env';
const envText = await readFile(envPath, 'utf8');
const env = Object.fromEntries(
  envText
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);
const apiKey = env.DASHSCOPE_API_KEY;
if (!apiKey) throw new Error('DASHSCOPE_API_KEY missing');

const prompt = (await readFile(promptFile, 'utf8')).trim();
const content = [];
for (const img of images) {
  if (!existsSync(img)) throw new Error(`image not found: ${img}`);
  const bytes = await readFile(img);
  const mime = img.endsWith('.webp') ? 'image/webp' : img.endsWith('.jpg') || img.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
  content.push({ image: `data:${mime};base64,${bytes.toString('base64')}` });
}
content.push({ text: prompt });

const body = {
  model: 'qwen-image-3.0-pro',
  input: { messages: [{ role: 'user', content }] },
  parameters: { n: 1, size },
};

const startedAt = new Date().toISOString();
const res = await fetch('https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
  method: 'POST',
  headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const json = await res.json().catch(() => ({}));
if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json).slice(0, 800)}`);
const imageUrl = json?.output?.choices?.[0]?.message?.content?.find((c) => c.image)?.image;
if (!imageUrl) throw new Error(`no image in response: ${JSON.stringify(json).slice(0, 800)}`);
const imgRes = await fetch(imageUrl);
if (!imgRes.ok) throw new Error(`download failed HTTP ${imgRes.status}`);
const bytes = Buffer.from(await imgRes.arrayBuffer());
await writeFile(out, bytes);

const ledger = {
  at: startedAt,
  model: 'qwen-image-3.0-pro',
  size,
  out,
  refs: images,
  requestId: json.request_id || null,
  usage: json.usage || null,
  bytes: bytes.length,
};
await appendFile(join(dirname(out), '..', 'image-ledger.jsonl'), JSON.stringify(ledger) + '\n');
console.log(JSON.stringify(ledger, null, 2));