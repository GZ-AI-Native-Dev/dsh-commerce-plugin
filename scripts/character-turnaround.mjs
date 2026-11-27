#!/usr/bin/env node
// 用法：node scripts/character-turnaround.mjs <来源图> <输出png> <prompt.txt>
// 复用插件原生 editReference（dashscope-multimodal），参数取 .env 的 presenter-turnaround 画幅。
import { readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { editReference } from '../clipforge/integrations/deepseek-harness/reference-images.mjs';

const ROOT = resolve(join(fileURLToPath(import.meta.url)), '../..');
const [src, out, promptFile] = process.argv.slice(2);
if (!src || !out || !promptFile) throw new Error('用法：node scripts/character-turnaround.mjs <来源图> <输出png> <prompt.txt>');

process.loadEnvFile(join(ROOT, '.env'));
const connection = {
  protocol: 'dashscope-multimodal',
  model: process.env.CLIPFORGE_IMAGE_MODEL,
  baseUrl: process.env.CLIPFORGE_IMAGE_BASE_URL,
  endpoint: process.env.CLIPFORGE_IMAGE_ENDPOINT || '/services/aigc/multimodal-generation/generation',
  apiKey: process.env.CLIPFORGE_IMAGE_API_KEY || process.env.DASHSCOPE_API_KEY,
  options: { size: '2048*1152', n: 1 },
};
if (process.env.CLIPFORGE_IMAGE_OPTIONS) {
  const roles = JSON.parse(process.env.CLIPFORGE_IMAGE_OPTIONS).referenceRoles || {};
  Object.assign(connection.options, roles['presenter-turnaround'] || {});
}

const engine = {
  fetch: async (url, init) => {
    const res = await fetch(url, init);
    if (!res.ok) console.error(`HTTP ${res.status} 响应体：`, (await res.clone().text()).slice(0, 1500));
    return res;
  },
  download: (url, init) => fetch(url, init),
};

const srcPng = join(tmpdir(), `character-turnaround-${process.pid}-${Date.now()}.png`);
await writeFile(srcPng, await sharp(await readFile(src)).rotate().png().toBuffer());
const prompt = await readFile(promptFile, 'utf8');
let edited;
try {
  edited = await editReference(engine, connection, srcPng, prompt);
} finally {
  await rm(srcPng, { force: true });
}
const { bytes, requestId } = edited;
const meta = await sharp(bytes).metadata();
await writeFile(out, bytes);
console.log(JSON.stringify({ ok: true, model: connection.model, options: connection.options, out, width: meta.width, height: meta.height, format: meta.format, bytes: bytes.length, requestId }, null, 2));
