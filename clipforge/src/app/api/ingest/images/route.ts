import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { getDb } from '@/lib/db';
import { projects } from '@/lib/db/schema';
import { getUploadsDir } from '@/lib/paths';
import { decodeProductImage, MAX_PRODUCT_BATCH_BYTES } from '@/lib/product-image-input';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  let dir: string | undefined;
  try {
    const body = await req.json();
    if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > 9) throw new Error('Provide 1–9 images');
    for (const [key, max] of [['productName',200], ['productDescription',8000]] as const) if (body[key] !== undefined && (typeof body[key] !== 'string' || body[key].length > max)) throw new Error('Invalid product details');
    if (body.shopUrl) { const url = new URL(body.shopUrl); if (!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid shop URL'); }
    // Validate every image before writing a project. Preserve the supplied order.
    const decoded = []; let total = 0;
    for (const image of body.images) {
      const entry = await decodeProductImage(image, AbortSignal.any([req.signal, AbortSignal.timeout(60_000)]));
      total += Math.max(entry.sourceBytes, entry.bytes.length);
      if (total > MAX_PRODUCT_BATCH_BYTES) throw new Error('Image batch exceeds 60 MB');
      decoded.push(entry);
    }
    const id = randomUUID(); dir = join(getUploadsDir(), id); await mkdir(dir, { recursive: true });
    const imageSources = [];
    for (const [i, image] of decoded.entries()) {
      const name = `product_${i + 1}.png`; await writeFile(join(dir, name), image.bytes);
      const localUrl = `/api/files/${id}/${name}`;
      // Local uploads are handed to the translator by project-owned local reference.
      imageSources.push({ originalUrl: image.originalUrl || localUrl, localUrl });
    }
    const title = body.productName?.trim() || '上传的商品';
    const productImages = imageSources.map(image => image.localUrl);
    await getDb().insert(projects).values({ id, name: title.slice(0,60), contentType: 'product', productName: title, productDescription: body.productDescription || null, productImages, shopUrl: body.shopUrl || null });
    return NextResponse.json({ projectId: id, product: { title, description: body.productDescription || '' }, productImages, imageSources });
  } catch {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
    return NextResponse.json({ error: '商品图导入失败。请提供 1–9 张 PNG/JPEG/WebP/GIF 图片，单张不超过 20 MB、合计不超过 60 MB；图片链接需可公开访问。' }, { status: 400 });
  }
}
