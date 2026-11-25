import languages from '../../integrations/deepseek-harness/languages.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export const IMAGE_TRANSLATION_MAX_RPM = 60;
export const IMAGE_TRANSLATION_MIN_INTERVAL_MS = 60_000 / IMAGE_TRANSLATION_MAX_RPM;
export const IMAGE_TRANSLATION_MODEL = 'qwen-mt-image-2.0';
export function translationRequest(imageUrl: string, language: string, allowTemporaryUpload = false, model = IMAGE_TRANSLATION_MODEL) {
  const target = languages.find(item => item.locale === language)?.target;
  const url = new URL(imageUrl);
  if (!target || !(['https:', 'http:'].includes(url.protocol) || (allowTemporaryUpload && url.protocol === 'oss:')) || url.username || url.password) throw new Error('Invalid image translation input');
  return { model, input: { image_url: url.href, source_lang: 'auto', target_lang: target,
    ext: { domainHint: 'This is an e-commerce product image.', config: { imageSegment: false } } } };
}

// Serialize requests per credential across concurrent jobs, without retaining API keys.
// Keep the queue across development reloads; the configured service permits at most 60 request starts per minute.
const state = globalThis as typeof globalThis & { clipforgeImageQueue?: Map<string, { tail: Promise<unknown>; next: number }> };
const queues = state.clipforgeImageQueue ??= new Map();
export async function queuedTranslation<T>(key: string, region: string, signal: AbortSignal, operation: () => Promise<T>): Promise<T> {
  const id = createHash('sha256').update(`${region}:${key}`).digest('hex');
  let queue = queues.get(id);
  if (!queue) { queue = { tail: Promise.resolve(), next: 0 }; queues.set(id, queue); }
  const current = queue;
  const result = current.tail.then(async () => {
    signal.throwIfAborted();
    const wait = current.next - Date.now();
    if (wait > 0) await delay(wait, undefined, { signal });
    signal.throwIfAborted();
    current.next = Date.now() + IMAGE_TRANSLATION_MIN_INTERVAL_MS;
    return operation();
  });
  current.tail = result.catch(() => {});
  return result;
}
