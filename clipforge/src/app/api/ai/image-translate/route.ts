import { uploadTranslationImage } from '@/lib/dashscope-upload';
import { resolveUploadFilePath } from '@/lib/remote-image';
import { IMAGE_TRANSLATION_MODEL } from '@/lib/image-translation';
import { NextRequest, NextResponse } from 'next/server';
import { mkdir, writeFile, readFile, stat, realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { projects } from '@/lib/db/schema';
import { getUploadsDir } from '@/lib/paths';
import { assertPublicUrl, safeFetch } from '@/lib/ssrf-guard';
import { translationRequest, queuedTranslation } from '@/lib/image-translation';

export const runtime = 'nodejs';
export const maxDuration = 1800;
const MAX_BYTES = 20 * 1024 * 1024;
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { projectId, imageUrl, language, apiKey, region } = body;
    if (typeof projectId !== 'string' || !/^[a-zA-Z0-9-]+$/.test(projectId) || typeof imageUrl !== 'string' ||
      typeof language !== 'string' || typeof apiKey !== 'string' || !apiKey.trim() || !['intl', 'cn'].includes(region)) {
      return NextResponse.json({ error: 'Invalid image translation configuration' }, { status: 400 });
    }

    const [project] = await getDb().select({ id: projects.id }).from(projects).where(eq(projects.id, projectId));
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(29 * 60_000)]);
    let source = imageUrl;
    let temporary = false;
    if (source.startsWith('/api/files/')) {
      if (!source.startsWith(`/api/files/${projectId}/`)) throw new Error('Image belongs to another project');
      const path = resolveUploadFilePath(source);
      if (!path) throw new Error('Invalid local image');
      const root = await realpath(join(getUploadsDir(), projectId));
      const file = await realpath(path);
      if (!file.startsWith(root + sep)) throw new Error('Invalid local image path');
      const info = await stat(file);
      if (!info.isFile() || info.size > MAX_BYTES || info.size < 1) throw new Error('Invalid local image size');
      // Validate language before contacting the upload service.
      translationRequest('https://example.com/image.png', language);
      source = await uploadTranslationImage(await readFile(file), apiKey, region, IMAGE_TRANSLATION_MODEL, signal);
      temporary = true;
    } else await assertPublicUrl(source);
    const payload = translationRequest(source, language, temporary);
    const result = await queuedTranslation(apiKey, region, signal, async () => {
      const endpoint = `https://${region === 'intl' ? 'dashscope-intl' : 'dashscope'}.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis`;
      const response = await fetch(endpoint, { method: 'POST', redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(300_000)]),
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...(temporary ? { 'X-DashScope-OssResourceResolve': 'enable' } : {}) }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error('Translation provider rejected the request');
      const data = await response.json();
      if (typeof data.output?.image_url !== 'string') throw new Error('No translated image returned');
      return { url: data.output.image_url as string, requestId: typeof data.request_id === 'string' ? data.request_id : undefined };
    });
    // Provider URLs expire: save the image before passing it into planning/video.
    const image = await safeFetch(result.url, { signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) });
    const mime = image.headers.get('content-type')?.split(';')[0].trim();
    const extension = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as Record<string, string>)[mime || ''];
    if (!image.ok || !extension || !image.body || Number(image.headers.get('content-length')) > MAX_BYTES) throw new Error('Invalid translated image');
    const reader = image.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) throw new Error('Translated image too large');
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    if (!size) throw new Error('Empty translated image');
    const name = `translated_${randomUUID()}.${extension}`;
    const dir = join(getUploadsDir(), projectId); await mkdir(dir, { recursive: true });
    await writeFile(join(dir, name), Buffer.concat(chunks));
    return NextResponse.json({ localUrl: `/api/files/${projectId}/${name}`, requestId: result.requestId });
  } catch {
    // Never echo provider bodies, signed URLs or credentials; no paid request retries.
    return NextResponse.json({ error: '图片翻译失败，请检查密钥地域、额度、图片格式及上传服务可用性；任务已停止，不会自动重复提交。' }, { status: 502 });
  }
}
