import { describe, expect, it } from 'vitest';
import { compileUgcPrompt, validateUgcPlan, type UgcPlan } from '../ugc-plan';

const images = [{ id: 1, url: '/dress.webp', description: 'Burgundy dress', packagingText: [], advertisingText: [], uncertainText: [] }];
const plan: UgcPlan = {
  presenter: 'Adult model with straight dark hair', voice: 'No dialogue', environment: 'Warm stone doorway',
  productLocks: ['Burgundy knit dress'], sounds: 'Minimal rhythmic percussion and fabric rustle',
  scenes: [
    { start: 0, end: 3, framing: 'Full-body, static 35mm', action: 'The model rests against the doorway', dialogue: '', referenceIds: [1], presenterVisible: true, mouthVisible: false },
    { start: 3, end: 6, framing: 'Medium shot, slow push-in', action: 'A foreground hand frames the dress, motivating a match cut', dialogue: '', referenceIds: [1], presenterVisible: true, mouthVisible: false },
    { start: 6, end: 8, framing: 'Macro detail', action: 'Fabric moves gently in the light', dialogue: '', referenceIds: [1], presenterVisible: false, mouthVisible: false },
  ],
};
describe('fashion advertising', () => {
  it('accepts short, silent editorial films with full-body and product-detail shots', () => {
    expect(validateUgcPlan(plan, images, 8, 'th-TH', [], 'fashion')).toBe(plan);
    expect(() => validateUgcPlan(plan, images, 8, 'th-TH')).toThrow();
    const prompt = compileUgcPrompt(plan, images, 8, 'th-TH', '', '', 1, 1, 'fashion');
    expect(prompt).toContain('No dialogue or voiceover');
    expect(prompt).toContain('Shot 3 (00:06-00:08): Macro detail.');
    expect(prompt).toContain('Product appearance references Image 1');
    expect(prompt).toContain('Minimal rhythmic percussion');
    expect(prompt).toContain('Style and mood: Editorial fashion photography');
    expect(prompt).toContain('Negative prompt list:');
    expect(prompt).not.toMatch(/selfie|lip sync|says:|no background music|Audio 1|Video 1/);
  });
  it('still rejects missing references, broken timing and wrong-language speech', () => {
    const invalid = structuredClone(plan); invalid.scenes[0].referenceIds = [9];
    expect(() => validateUgcPlan(invalid, images, 8, 'th-TH', [], 'fashion')).toThrow(/reference/);
    invalid.scenes[0].referenceIds = [1]; invalid.scenes[1].start = 4;
    expect(() => validateUgcPlan(invalid, images, 8, 'th-TH', [], 'fashion')).toThrow(/contiguous/);
    invalid.scenes[1].start = 3; invalid.scenes[0].dialogue = '你好';
    expect(() => validateUgcPlan(invalid, images, 8, 'th-TH', [], 'fashion')).toThrow(/Thai/);
  });
  it('preserves requested dialogue and voice without forcing silence', () => {
    const spoken = structuredClone(plan); spoken.scenes[0].dialogue = 'A little surprise.';
    validateUgcPlan(spoken, images, 8, 'en-US', [], 'fashion');
    const prompt = compileUgcPrompt(spoken, images, 8, 'en-US', '', 'Warm alto', 1, 1, 'fashion');
    expect(prompt).toContain('Voice: Warm alto');
    expect(prompt).toContain('The presenter says: "A little surprise."');
    expect(prompt).not.toContain('No dialogue or voiceover');
  });
});
