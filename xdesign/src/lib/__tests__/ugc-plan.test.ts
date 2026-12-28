import { describe, it, expect } from 'vitest';
import { validateUgcPlan, compileUgcPrompt, compileWan3Prompt, normalizePlanTiming, TRANSITION_RULES, type UgcPlan } from '../ugc-plan';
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
    expect(text.match(/lip sync/g)).toHaveLength(7);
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
  it('does not grow with the full image inventory while repeating only necessary per-shot anchors', () => {
    const noisyImages = Array.from({length: 9}, (_, i) => ({...images[0], id: i + 1,
      description: 'UNUSED_ANALYSIS '.repeat(500), advertisingText: ['AD_COPY'], uncertainText: ['UNCERTAIN']}));
    const text = compileUgcPrompt(plan, noisyImages, 30, 'th-TH', '', '', 3, 3);
    expect(text).not.toMatch(/UNUSED_ANALYSIS|AD_COPY|UNCERTAIN|@图/);
    expect(text.length).toBeLessThan(4500);
    for (const line of text.split('\n').filter(l => /^\d+\. Shot /.test(l))) {
      expect(line).not.toMatch(/Image|no identity drift/);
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
    expect(() => validateUgcPlan(p, images, 30, 'th-TH')).toThrow(/2–5 秒/);
    p.scenes[1].end = 4;
    expect(() => validateUgcPlan(p, images, 30, 'th-TH')).toThrow(/2–5 秒/);
  });
  it('rejects silent close, broken timeline and rewritten supplied speech',()=>{const p=structuredClone(plan);p.scenes[0].mouthVisible=false;p.scenes[0].presenterVisible=false;expect(validateUgcPlan(p,images,30,'th-TH')).toBe(p);p.scenes[0].mouthVisible=true;p.scenes[0].presenterVisible=true;p.scenes.at(-1)!.mouthVisible=false;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();p.scenes.at(-1)!.mouthVisible=true;p.scenes[1].start=4;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();expect(()=>validateUgcPlan(plan,images,30,'th-TH',['changed'])).toThrow();});
   it('enforces a face close-up framing, rejects body/medium reframes, accepts negation framings',()=>{const body=structuredClone(plan);body.scenes[3].framing='中景身体镜头演示刮胸';expect(()=>validateUgcPlan(body,images,30,'th-TH')).toThrow(/不是面部近景/);const box=structuredClone(plan);box.scenes[4].framing='整盒包装特写';expect(()=>validateUgcPlan(box,images,30,'th-TH')).toThrow(/不是面部近景/);const neg=structuredClone(plan);neg.scenes[2].framing='近景，只拍脸和手持商品，不切身体/包装特写，不拉远到全身';expect(validateUgcPlan(neg,images,30,'th-TH')).toBe(neg);expect(validateUgcPlan(plan,images,30,'th-TH')).toBe(plan);});
  it('rejects empty official-section values instead of emitting blank sections',()=>{const emptyOverview={...plan,overview:'  '};expect(()=>validateUgcPlan(emptyOverview,images,30,'th-TH')).toThrow(/Invalid overview/);const emptySounds={...plan,sounds:''};expect(()=>validateUgcPlan(emptySounds,images,30,'th-TH')).toThrow(/Invalid sounds/);const emptyNeg={...plan,negatives:['']};expect(()=>validateUgcPlan(emptyNeg,images,30,'th-TH')).toThrow(/Invalid negatives/);const emptyAesthetic=structuredClone(plan);emptyAesthetic.scenes[0].aesthetic='';expect(()=>validateUgcPlan(emptyAesthetic,images,30,'th-TH')).toThrow(/aesthetic 无效/);});
  it('keeps each shot sound to one six-word effect; voice, music and room tone stay in the film-level sound bed',()=>{
    const long=structuredClone(plan);long.scenes[1].sounds='Quiet room tone, thumb brushing stitching, close-mic Thai voice';
    expect(()=>validateUgcPlan(long,images,30,'th-TH')).toThrow(/镜头2 sounds 须为不超过6个英文词/);
    const short=structuredClone(plan);short.scenes.forEach((s,i)=>{s.sounds=['thumb brushing the cream stitching','one soft footstep and cord rustle'][i%2];});short.sounds='Minimal rhythmic percussion and courtyard breeze';
    expect(validateUgcPlan(short,images,30,'th-TH')).toBe(short);
    // 逐镜缺 sounds 时回退一句短音效，不把全片声音设计抄进每一镜
    const quiet={...short,scenes:short.scenes.map(({sounds:_sounds,...s})=>s)};
    const wan3=compileWan3Prompt(quiet,images,'th-TH','','',3,3,'fashion',{realism:'Hasselblad medium-format realism',light:'',physics:'hinge pivot',extraNegatives:''});
    expect(wan3.match(/Sound: Footsteps and fabric rustle/g)).toHaveLength(7);
    expect(wan3.split('[Audio Style]')[1].split('\n\n')[0]).toContain('Minimal rhythmic percussion and courtyard breeze');
  });
});

describe('adjacent shot transitions',()=>{
  const connected=()=>{const p=structuredClone(plan);p.scenes.forEach((s,i)=>{if(i)s.transition={type:'action',outgoing:'Right hand lifts the bag toward chest level',incoming:'Same right hand continues lifting from chest level'};});return p;};
  it('requires every boundary for new plugin plans while accepting legacy plans',()=>{
    expect(()=>validateUgcPlan(plan,images,30,'th-TH',[],'commerce',true)).toThrow(/缺少转场/);
    const p=connected();expect(validateUgcPlan(p,images,30,'th-TH',[],'commerce',true)).toBe(p);
    expect(validateUgcPlan(plan,images,30,'th-TH')).toBe(plan);
  });
  it('places exit and entry cues in their own adjacent shots without adding paragraphs',()=>{
    const p=connected();const paragraphs=compileUgcPrompt(p,images,30,'th-TH').split('\n\n');
    expect(paragraphs[1]).toContain('End cue: Right hand lifts');expect(paragraphs[1]).not.toContain('Opening (');
    expect(paragraphs[2]).toContain('Opening (action match): Same right hand continues');
    expect(paragraphs[7]).not.toContain('End cue:');expect(paragraphs).toHaveLength(10);
  });
  it('emits a numbered inline transition cue on every non-first boundary, defaulting to continuous match',()=>{
    // 闸门对齐：未规划转场的旧式 plan 也逐边界给 Opening(...) 标记，gate-video-prompt.mjs 的
    // 内联转场校验（数量≥切点数、须含可识别切点类型词）对 commerce/fashion 自由格式同样生效。
    const paragraphs=compileUgcPrompt(plan,images,30,'th-TH').split('\n\n');
    const cues=paragraphs.slice(1,8).map(p=>p.match(/Opening \(([^)]+)\):/)?.[1]).filter(Boolean);
    expect(cues).toHaveLength(6);
    expect(cues.every(c=>c==='continuous match')).toBe(true);
    expect(paragraphs[1]).not.toContain('Opening (');
    for(const [i,scene] of plan.scenes.entries())expect(paragraphs[i+1]).toMatch(new RegExp(`^${i+1}\\. Shot ${i+1} \\(00:`));
  });
  it('rejects over-dense dialogue at the same thresholds as the replicate path',()=>{
    const p=structuredClone(plan);
    p.scenes[0].dialogue='这是一句特别特别长的中文台词'.repeat(3); // 54字 / 3s 窗口
    expect(()=>validateUgcPlan(p,images,30,'zh-CN')).toThrow(/台词过密/);
    const en=structuredClone(plan);
    en.scenes[0].dialogue='word '.repeat(20).trim(); // 20词 / 3s 窗口
    expect(()=>validateUgcPlan(en,images,30,'en-US')).toThrow(/台词过密/);
  });
  it('rejects missing endpoint, unsupported effect, excess prose and opening transition',()=>{
    for(const change of [
      (p:UgcPlan)=>{p.scenes[1].transition!.incoming='';},
      (p:UgcPlan)=>{Object.assign(p.scenes[1].transition!,{type:'magic morph'});},
      (p:UgcPlan)=>{p.scenes[1].transition!.outgoing='word '.repeat(21);},
      (p:UgcPlan)=>{p.scenes[0].transition=p.scenes[1].transition;},
    ]){const p=connected();change(p);expect(()=>validateUgcPlan(p,images,30,'th-TH',[],'commerce',true)).toThrow();}
  });
});

it('configurable pacing accepts long shots and normalizes timing without rewriting dialogue',()=>{
 const p=structuredClone(plan);p.scenes=p.scenes.slice(0,2);p.scenes[0].start=2;p.scenes[0].end=8;p.scenes[1].start=10;p.scenes[1].end=22;
 const timed=normalizePlanTiming(p,30);const limits={minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false};
 expect(timed.scenes.map(s=>[s.start,s.end])).toEqual([[0,10],[10,30]]);expect(timed.scenes.map(s=>s.dialogue)).toEqual(p.scenes.map(s=>s.dialogue));
 expect(validateUgcPlan(timed,images,30,'th-TH',[],'commerce',false,limits)).toBe(timed);
 expect(()=>validateUgcPlan(timed,images,30,'th-TH',[],'commerce',false,{...limits,maxSceneSec:12})).toThrow();
});

it('transition direction requires observable continuity without prescribing universal dissolve',()=>{
 expect(TRANSITION_RULES).toContain('下一镜继续已有肩部朝向，不重置姿态');
 expect(TRANSITION_RULES).toContain('不为了柔和而叠化两个不匹配的人物或服装');
 expect(TRANSITION_RULES).toContain('若用户要求清晰匹配切换');
});
