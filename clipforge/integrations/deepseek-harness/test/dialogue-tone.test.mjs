import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {NativeEngine} from '../engine.mjs';
import {classifyProductTone, dialogueToneBrief} from '../../../src/lib/ugc-plan.ts';
const limits={minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false};
const scenes=(lines)=>[0,4,8,12].map((start,i)=>({start,end:start+(i===3?3:4),framing:'近景自拍',action:'Hold the bottle',dialogue:lines[i],referenceIds:[1],presenterVisible:true,mouthVisible:true}));
const weakVerdict={scores:[{shot:1,score:2,issue:'用法说明',suggestion:'手腕上的一点余香'},{shot:2,score:5},{shot:3,score:5},{shot:4,score:5}],summary:'第一句是工具话术'};
async function fixture({lines,verdict,judgeFails=false,requirements=''}){
 const dir=await mkdtemp(join(tmpdir(),'dialogue-tone-'));const engine=new NativeEngine();engine.directory=()=>dir;engine.visionImage=async()=>'';
 const plan={presenter:'Adult model',voice:'Natural voice',environment:'Studio',productLocks:['Pink bottle'],scenes:scenes(lines)};const calls=[];
 engine.ask=async(c,content)=>{calls.push({model:c.llm.model,text:content[0].text});
  if(calls.length===1)return {images:[{id:1,description:'Pink perfume bottle',packagingText:[],advertisingText:[],uncertainText:[]}]};
  if(calls.length===2)return structuredClone(plan);
  if(calls.length===3)return structuredClone(plan);
  if(calls.length===4){if(judgeFails)throw new Error('review unavailable');return verdict;}
  const next=structuredClone(plan);next.scenes[0].dialogue='手腕上的一点余香';return next;};
 const job={images:[{id:1,path:'/fixture.png'}],product:{title:'CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE'},input:{adMode:'commerce',durationSec:15,language:'zh-CN',requirements,productName:'CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE',presenter:'Adult model',voice:'Natural voice'}};
 const c={llm:{model:'writer'},review:{model:'reviewer'},referenceFailurePolicy:'fallback',planning:limits};
 const result=await engine.plan(c,job,new AbortController().signal);return {result,job,calls};
}

test('product category selects a tone register',()=>{
 assert.equal(classifyProductTone('CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE').category,'香水/香氛');
 assert.equal(classifyProductTone('迷你手持风扇').category,'3C/家电/工具/日用');
 assert.equal(classifyProductTone('干发洗发巾').register,'care');
 assert.equal(classifyProductTone('','A ceramic mug').register,'generic');
 assert.match(dialogueToneBrief(classifyProductTone('香水')),/不写用法步骤/);
});

test('model-written dialogue below tone standard is rewritten once, actions untouched',async()=>{
 const lines=['对手腕喷一下用量刚刚好','凑近闻一下','淡淡的余香','出门前喷一下'];
 const {result,job,calls}=await fixture({lines,verdict:weakVerdict});
 assert.equal(result.plan.scenes[0].dialogue,'手腕上的一点余香');assert.equal(result.plan.scenes[1].dialogue,lines[1]);
 assert.equal(result.plan.scenes[0].action,'Hold the bottle');assert.deepEqual(result.plan.scenes.map(s=>[s.start,s.end]),[[0,4],[4,8],[8,12],[12,15]]);
 assert.equal(job.dialogueReview.status,'rewritten');assert.deepEqual(job.dialogueReview.rewrittenShots,[1]);
 assert.equal(calls.length,5);assert.equal(calls[3].model,'reviewer');assert.match(calls[3].text,/香水\/香氛/);assert.match(calls[3].text,/用量刚刚好/);assert.match(calls[4].text,/只重写评审点名/);
 assert.equal(job.toneProfile.register,'sensory');
});

test('brace-enclosed dialogue below tone standard is rewritten too and passes plan validation',async()=>{
 const lines=['对手腕喷一下用量刚刚好','凑近闻一下','淡淡的余香','出门前喷一下'];
 const requirements=`口播广告，四镜。台词：{${lines[0]}} {${lines[1]}} {${lines[2]}} {${lines[3]}}`;
 const {result,job,calls}=await fixture({lines,verdict:weakVerdict,requirements});
 assert.equal(result.plan.scenes[0].dialogue,'手腕上的一点余香');assert.deepEqual(result.plan.scenes.slice(1).map(s=>s.dialogue),lines.slice(1));
 assert.equal(job.dialogueReview.status,'rewritten');assert.deepEqual(job.dialogueReview.rewrittenShots,[1]);assert.equal(calls.length,5);
 assert.ok(!(job.warnings||[]).some(w=>w.stage==='dialogue_rewrite'));
});

test('passing dialogue and review outage both leave the reviewed plan intact',async()=>{
 for(const [verdict,judgeFails] of [[{scores:[1,2,3,4].map(shot=>({shot,score:5})),summary:'好'},false],[null,true]]){
  const lines=['手腕上的一点余香','凑近闻一下','淡淡的余香','出门前喷一下'];
  const {result,job,calls}=await fixture({lines,verdict,judgeFails});
  assert.deepEqual(result.plan.scenes.map(s=>s.dialogue),lines);assert.equal(calls.length,4);
  assert.equal(job.dialogueReview?.status,judgeFails?undefined:'pass');assert.equal((job.warnings||[]).some(w=>w.stage==='dialogue_review'),judgeFails);
 }
});
