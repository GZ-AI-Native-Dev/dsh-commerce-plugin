import { open } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_BATCH_BYTES = 60 * 1024 * 1024;
export function validateImageSources(images) {
  if (!Array.isArray(images) || images.length < 1 || images.length > 9 || images.some(x => typeof x !== 'string' || !x.trim() || x.length > 8192)) throw new Error('Provide 1–9 product image paths or public image URLs');
  return images.map(x => {
    if (/^https?:\/\//i.test(x)) {
      const u = new URL(x);
      if (u.username || u.password) throw new Error('Image URLs must not contain credentials');
      return u.href;
    }
    if (/^[a-z]+:\/\//i.test(x) || x.startsWith('data:')) throw new Error('Use an image file path or HTTP(S) URL, not encoded image content');
    return x;
  });
}
export async function readLocalImage(path, signal) {
  if (!isAbsolute(path)) throw new Error('Use an absolute local image path');
  const file = await open(path, 'r');
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size < 1 || info.size > MAX_IMAGE_BYTES) throw new Error('Image must be a regular file of at most 20 MB');
    signal?.throwIfAborted();
    const bytes = Buffer.alloc(info.size + 1);
    let size = 0;
    while (size < bytes.length) {
      signal?.throwIfAborted();
      const chunk = await file.read(bytes, size, bytes.length - size, null);
      if (!chunk.bytesRead) break;
      size += chunk.bytesRead;
    }
    if (size > info.size) throw new Error('Image changed while reading');
    return bytes.subarray(0, size);
  } finally { await file.close(); }
}
export function imageMime(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') return 'image/webp';
  if (['GIF87a','GIF89a'].includes(bytes.toString('ascii',0,6))) return 'image/gif';
  throw new Error('Only PNG, JPEG, WebP or GIF product images are supported');
}
export async function prepareImageInputs(images, readImage = readLocalImage, signal) {
  let total = 0;
  const result = [];
  for (const source of validateImageSources(images)) {
    if (/^https?:\/\//i.test(source)) { result.push({ url: source }); continue; }
    const bytes = Buffer.from(await readImage(source, signal));
    total += bytes.length;
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || total > MAX_IMAGE_BATCH_BYTES) throw new Error('Image limit: 20 MB per file, 60 MB per batch');
    result.push({ data: bytes.toString('base64'), mime: imageMime(bytes) });
  }
  return result;
}
// Use the Harness filesystem execution world (including read-only attachment mappings).
export function harnessImageReader(ctx, exec) {
  const fs = ctx.get('fs');
  if (!fs) throw new Error('Harness filesystem service is required to read uploaded image paths');
  return async (path, signal) => {
    const workingDirectory = ctx.get('workingDirectory');
    const cwd = exec?.agent && workingDirectory ? await workingDirectory.ensure(exec.agent, signal) : undefined;
    const target = await fs.resolve(path, { cwd, signal });
    const info = await fs.stat(target, signal);
    if (!info || info.type !== 'file') throw new Error('Product image is not a regular file');
    return fs.readBytes(target, signal, MAX_IMAGE_BYTES);
  };
}
