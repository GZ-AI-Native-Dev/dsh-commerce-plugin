import sharp from 'sharp';
import { safeFetch } from './ssrf-guard';
export const MAX_PRODUCT_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_PRODUCT_BATCH_BYTES = 60 * 1024 * 1024;
export async function boundedImageResponse(response: Response): Promise<Buffer> {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > MAX_PRODUCT_IMAGE_BYTES) throw new Error('Image download failed or too large');
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_PRODUCT_IMAGE_BYTES) throw new Error('Image too large');
      chunks.push(part.value);
    }
  } finally { await reader.cancel(); }
  if (!size) throw new Error('Empty image');
  return Buffer.concat(chunks);
}
export async function decodeProductImage(input: { url?: string; data?: string; mime?: string }, signal?: AbortSignal) {
  let bytes: Buffer;
  let originalUrl: string | undefined;
  if (typeof input.url === 'string' && !input.data) {
    const url = new URL(input.url);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid image URL');
    originalUrl = url.href;
    bytes = await boundedImageResponse(await safeFetch(originalUrl, { signal }));
  } else if (typeof input.data === 'string' && !input.url && typeof input.mime === 'string') {
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(input.mime) || input.data.length > Math.ceil(MAX_PRODUCT_IMAGE_BYTES / 3) * 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.data)) throw new Error('Invalid encoded image');
    bytes = Buffer.from(input.data, 'base64');
  } else throw new Error('Supply an image URL or encoded image');
  if (!bytes.length || bytes.length > MAX_PRODUCT_IMAGE_BYTES) throw new Error('Image size limit exceeded');
  const image = sharp(bytes, { limitInputPixels: 64_000_000, animated: false });
  const metadata = await image.metadata();
  if (!['png','jpeg','webp','gif'].includes(metadata.format || '')) throw new Error('Unsupported raster image');
  const normalized = await image.rotate().resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  if (normalized.length > MAX_PRODUCT_IMAGE_BYTES) throw new Error('Decoded image too large');
  return { bytes: normalized, sourceBytes: bytes.length, originalUrl };
}
