import languages from '../../../integrations/deepseek-harness/languages.json';
import { describe, it, expect, vi } from 'vitest';
import { translationRequest, queuedTranslation, IMAGE_TRANSLATION_MIN_INTERVAL_MS } from '../image-translation';
describe('DashScope image translation contract', () => {
  it.each(languages.map(item => [item.locale, item.target]))('maps %s to %s and translates packaging text', (language, target) => {
    const body = translationRequest('https://cdn.example/product.jpg', language);
    expect(body.model).toBe('qwen-mt-image-2.0');
    expect(body.input).toMatchObject({ source_lang: 'auto', target_lang: target, ext: { config: { imageSegment: false } } });
  });
  it('limits starts to 60 per minute', () => { expect(IMAGE_TRANSLATION_MIN_INTERVAL_MS).toBe(1000); });
  it('rejects data URLs, credentials and unsupported target languages', () => {
    expect(() => translationRequest('data:image/png;base64,abcd', 'en-US')).toThrow();
    expect(() => translationRequest('https://key@cdn.example/p.png', 'en-US')).toThrow();
    expect(() => translationRequest('https://cdn.example/p.png', 'invalid')).toThrow();
  });
  it('aborted jobs do not issue a paid translation request', async () => {
    const operation = vi.fn();
    await expect(queuedTranslation('test-aborted', 'intl', AbortSignal.abort(), operation)).rejects.toThrow();
    expect(operation).not.toHaveBeenCalled();
  });
});
