import {describe,it,expect} from 'vitest';
import {compileUgcPrompt,validateUgcPlan,type UgcPlan} from '../ugc-plan';
const images=[{id:1,url:'/bag.png',description:'Burgundy leather bag',packagingText:[],advertisingText:[],uncertainText:[]}];
const plan:UgcPlan={presenter:'Androgynous adult model',voice:'Low husky male voice',environment:'Stone doorway',productLocks:['Burgundy leather bag, brass clasp'],negatives:['hand clipping'],scenes:[{start:0,end:3,framing:'Medium close-up',action:'The model slides a hand over the leather',anchors:['Burgundy leather bag, brass clasp'],sounds:'Leather creak and courtyard breeze',dialogue:'Made for the unexpected.',delivery:'inner_monologue',referenceIds:[1],presenterVisible:true,mouthVisible:false},{start:3,end:6,framing:'Macro, fixed camera',action:'The brass clasp catches a narrow strip of sunlight',anchors:['Burgundy leather bag, brass clasp'],sounds:'A single clasp click',dialogue:'',referenceIds:[1],presenterVisible:false,mouthVisible:false}]};
describe('Wan five optimization principles',()=>{
 it('preserves intentional appearance/voice contrast and renders inner thought without lip sync',()=>{
  validateUgcPlan(plan,images,6,'en-US',[],'fashion');
  const text=compileUgcPrompt(plan,images,6,'en-US','','',undefined,1,'fashion');
  expect(text).toContain('Androgynous adult model');expect(text).toContain('Low husky male voice');
  expect(text).toContain('Inner thought: "Made for the unexpected."');expect(text).toContain('Lips gently closed; emotion through gaze and breathing');
  expect(text).not.toMatch(/presenter says|lip sync/);
  const shots=text.split('\n').filter(s=>/^\d+\. Shot /.test(s));
  expect(shots).toHaveLength(2);for(const shot of shots){expect(shot).toContain('Burgundy leather bag, brass clasp');expect(shot).toContain('Sound:');expect(shot).not.toContain('Negative prompt');}
  expect(text.match(/hand clipping/g)).toHaveLength(1);
 });
 it('anchors unscored commerce sound positively in each shot',()=>{
  const spoken=structuredClone(plan);spoken.scenes.forEach(s=>{s.delivery='on_camera';s.dialogue='Feel the leather.';s.presenterVisible=true;});
  const text=compileUgcPrompt(spoken,images,6,'en-US');
  const shots=text.split('\n').filter(s=>/^\d+\. Shot /.test(s));
  expect(shots).toHaveLength(2);for(const shot of shots){expect(shot).toContain('Sound:');expect(shot).toContain('(lip sync)');expect(shot).not.toContain('Voice:');expect(shot).not.toContain('only these physical sounds');}
  expect(text.match(/Voice: Low husky male voice/g)).toHaveLength(1);expect(text).toContain('Audio: only the per-shot physical sounds and the specified voice.');
 });
 it('rejects malformed shot anchors, sound and delivery',()=>{
  for(const change of [{anchors:['']},{anchors:['a','b','c']},{sounds:''},{delivery:'ambiguous'}]){const bad=structuredClone(plan);Object.assign(bad.scenes[0],change);expect(()=>validateUgcPlan(bad,images,6,'en-US',[],'fashion')).toThrow();}
 });
});
