import { describe, it, expect } from 'vitest';
import { validateUgcPlan, compileUgcPrompt, type UgcPlan } from '../ugc-plan';
const images=[{id:3,url:'/api/files/p/girl.webp',description:'米色衬衫女孩背豹纹包',packagingText:['Wrangler'],advertisingText:[],uncertainText:[]}];
const plan:UgcPlan={presenter:'参考女孩',voice:'泰语',environment:'家中',productLocks:['豹纹包'],scenes:[0,3,8,13,17,22,26].map((start,i)=>({start,end:[3,8,13,17,22,26,30][i],framing:'自拍',action:'拿包介绍',dialogue:'ดูกระเป๋าใบนี้สิ',referenceIds:[3],presenterVisible:true,mouthVisible:true}))};
describe('native UGC plan',()=>{
  it('preserves product, selected references, voice and literal dialogue in the compact format', () => {
    expect(validateUgcPlan(plan, images, 30, 'th-TH', plan.scenes.map(s => s.dialogue))).toBe(plan);
    const text = compileUgcPrompt(plan, images, 30, 'th-TH', 'Wrangler', 'calm low mature female voice', 3, 3);
    expect(text).toContain('Presenter appearance references Image 3');
    expect(text).toContain('Product appearance references Image 3');
    expect(text).toContain('Product: 豹纹包');
    expect(text).toContain('Exact product lettering: Wrangler');
    expect(text).toContain('Voice: calm low mature female voice.');
    expect(text.match(/lip sync/g)).toHaveLength(1);
    expect(text.match(/The presenter says: "ดูกระเป๋าใบนี้สิ"/g)).toHaveLength(7);
  });
  it('writes the official timecoded structure with one paragraph per shot', () => {
    const text = compileUgcPrompt(plan, images, 30, 'th-TH');
    const paragraphs = text.split('\n\n');
    expect(paragraphs).toHaveLength(10);
    expect(paragraphs[0]).toContain('30 seconds, 9:16');
    for (const [i, scene] of plan.scenes.entries()) {
      const time = (n: number) => `00:${String(n).padStart(2, '0')}`;
      expect(paragraphs[i + 1]).toMatch(`Shot ${i + 1} (${time(scene.start)}-${time(scene.end)}):`);
    }
    expect(paragraphs[8]).toMatch(/^Style and mood:/);
    expect(paragraphs[9]).toMatch(/^Negative prompt list:/);
  });
  it('does not grow with the full image inventory or repeat global constraints in shots', () => {
    const noisyImages = Array.from({length: 9}, (_, i) => ({...images[0], id: i + 1,
      description: 'UNUSED_ANALYSIS '.repeat(500), advertisingText: ['AD_COPY'], uncertainText: ['UNCERTAIN']}));
    const text = compileUgcPrompt(plan, noisyImages, 30, 'th-TH', '', '', 3, 3);
    expect(text).not.toMatch(/UNUSED_ANALYSIS|AD_COPY|UNCERTAIN|@图/);
    expect(text.length).toBeLessThan(2200);
    for (const line of text.split('\n').filter(l => l.startsWith('Shot '))) {
      expect(line).not.toMatch(/Image|lip sync|no identity drift/);
    }
  });
  it('retains creative details and valid auxiliary bindings without inventing assets', () => {
    const p: UgcPlan = {...structuredClone(plan), overview: 'An everyday bag demonstration',
      referenceBindings: ['Lighting references Image 2', 'Product references Image 3', 'Voice references Audio 1', 'Scene references Image 9'],
      style: 'Warm daylight, confident', sounds: 'Soft strap rustle', negatives: ['no crowd', 'no crowd']};
    p.scenes[0].aesthetic = 'Shallow depth of field';
    const text = compileUgcPrompt(p, [...images, {...images[0], id: 2}], 30, 'th-TH', '', '', 3, 3);
    expect(text).toContain('An everyday bag demonstration');
    expect(text).toContain('Lighting references Image 2');
    expect(text).not.toMatch(/Product references Image 3|Audio 1|Image 9/);
    expect(text).toContain('Shallow depth of field');
    expect(text).toContain('Style and mood: Warm daylight, confident. Soft strap rustle.');
    expect(text.match(/no crowd/g)).toHaveLength(1);
  });
  it('accepts English selfie framing and still enforces continuous 2–5 second beats', () => {
    const p = structuredClone(plan);
    p.scenes.forEach(scene => { scene.framing = 'Medium close-up selfie'; });
    expect(validateUgcPlan(p, images, 30, 'th-TH')).toBe(p);
    p.scenes[1].end = 11;
    expect(() => validateUgcPlan(p, images, 30, 'th-TH')).toThrow(/2–5 seconds/);
    p.scenes[1].end = 4;
    expect(() => validateUgcPlan(p, images, 30, 'th-TH')).toThrow(/2–5 seconds/);
  });
  it('rejects silent showcases, broken timeline and rewritten supplied speech',()=>{const p=structuredClone(plan);p.scenes[0].mouthVisible=false;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();p.scenes[0].mouthVisible=true;p.scenes[1].start=4;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();expect(()=>validateUgcPlan(plan,images,30,'th-TH',['changed'])).toThrow();});
   it('enforces a face close-up framing, rejects body/medium reframes, accepts negation framings',()=>{const body=structuredClone(plan);body.scenes[3].framing='中景身体镜头演示刮胸';expect(()=>validateUgcPlan(body,images,30,'th-TH')).toThrow(/not a face close-up/);const box=structuredClone(plan);box.scenes[4].framing='整盒包装特写';expect(()=>validateUgcPlan(box,images,30,'th-TH')).toThrow(/not a face close-up/);const neg=structuredClone(plan);neg.scenes[2].framing='近景，只拍脸和手持商品，不切身体/包装特写，不拉远到全身';expect(validateUgcPlan(neg,images,30,'th-TH')).toBe(neg);expect(validateUgcPlan(plan,images,30,'th-TH')).toBe(plan);});
  it('rejects empty official-section values instead of emitting blank sections',()=>{const emptyOverview={...plan,overview:'  '};expect(()=>validateUgcPlan(emptyOverview,images,30,'th-TH')).toThrow(/Invalid overview/);const emptySounds={...plan,sounds:''};expect(()=>validateUgcPlan(emptySounds,images,30,'th-TH')).toThrow(/Invalid sounds/);const emptyNeg={...plan,negatives:['']};expect(()=>validateUgcPlan(emptyNeg,images,30,'th-TH')).toThrow(/Invalid negatives/);const emptyAesthetic=structuredClone(plan);emptyAesthetic.scenes[0].aesthetic='';expect(()=>validateUgcPlan(emptyAesthetic,images,30,'th-TH')).toThrow(/Invalid scene aesthetic/);});
});
