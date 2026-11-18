import { describe, it, expect } from 'vitest';
import { validateUgcPlan, compileUgcPrompt, type UgcPlan } from '../ugc-plan';
const images=[{id:3,url:'/api/files/p/girl.webp',description:'米色衬衫女孩背豹纹包',packagingText:['Wrangler'],advertisingText:[],uncertainText:[]}];
const plan:UgcPlan={presenter:'参考女孩',voice:'泰语',environment:'家中',productLocks:['豹纹包'],scenes:[0,3,8,14,20,26].map((start,i)=>({start,end:[3,8,14,20,26,30][i],framing:'自拍',action:'拿包介绍',dialogue:'ดูกระเป๋าใบนี้สิ',referenceIds:[3],presenterVisible:true,mouthVisible:true}))};
describe('native UGC plan',()=>{
 it('locks selected presenter and product while preserving literal Thai speech',()=>{expect(validateUgcPlan(plan,images,30,'th-TH',plan.scenes.map(s=>s.dialogue))).toBe(plan);const text=compileUgcPrompt(plan,images,30,'th-TH','','',3,3);expect(text).toContain('主播身份最高优先级硬锁：@图3');expect(text).toContain('商品款式最高优先级硬锁：@图3');expect(text).toContain('{ดูกระเป๋าใบนี้สิ}');expect(text).toContain('口型同步');});
 it('locks the user voice type into the native prompt',()=>{const text=compileUgcPrompt(plan,images,30,'th-TH','','calm low mature female voice',3,3);expect(text).toContain('声音硬锁：calm low mature female voice；模型声音描述（泰语）必须与之一致');const plain=compileUgcPrompt(plan,images,30,'th-TH','',undefined,3,3);expect(plain).toContain('声音硬锁：泰语');});
 it('rejects silent showcases, broken timeline and rewritten supplied speech',()=>{const p=structuredClone(plan);p.scenes[0].mouthVisible=false;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();p.scenes[0].mouthVisible=true;p.scenes[1].start=4;expect(()=>validateUgcPlan(p,images,30,'th-TH')).toThrow();expect(()=>validateUgcPlan(plan,images,30,'th-TH',['changed'])).toThrow();});
});
