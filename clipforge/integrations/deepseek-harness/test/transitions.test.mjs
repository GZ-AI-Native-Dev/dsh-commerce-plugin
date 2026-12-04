import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {NativeEngine} from '../engine.mjs';
for(const valid of [true,false])test(`bundled planning checks transition boundaries: valid=${valid}`,async()=>{
 const dir=await mkdtemp(join(tmpdir(),'transition-plan-'));const engine=new NativeEngine();
 engine.directory=()=>dir;engine.visionImage=async()=> 'data:image/jpeg;base64,fixture';
 const plan={presenter:'Adult model',voice:'No dialogue',environment:'Studio',productLocks:['White dress'],scenes:[0,4].map((start,i)=>({start,end:start+4,framing:'Medium shot',action:i?'Continue turning right':'Turn slowly right',dialogue:'',referenceIds:[1],presenterVisible:true,mouthVisible:false,...(i&&valid?{transition:{type:'action',outgoing:'Shoulders turn halfway right',incoming:'Continue the right turn from halfway'}}:{})}))};
 const calls=[];engine.ask=async(c,content)=>{calls.push({c,text:content[0].text});return calls.length===1?{images:[{id:1,description:'White dress',packagingText:[],advertisingText:[],uncertainText:[]}]}:structuredClone(plan);};
 const c={llm:{model:'configured-writer'},review:{model:'configured-reviewer'}};
 const job={images:[{id:1,path:'/fixture.png'}],product:{title:'Dress'},input:{adMode:'fashion',durationSec:8,language:'en-US',requirements:'',presenter:'Adult model',voice:'No dialogue'}};
 if(valid){const result=await engine.plan(c,job,new AbortController().signal);const text=await readFile(result.promptPath,'utf8');assert.match(text,/End cue: Shoulders turn halfway right/);assert.match(text,/Opening \(action match\): Continue the right turn from halfway/);assert.equal(result.plan.scenes.length,2);}
 else await assert.rejects(engine.plan(c,job,new AbortController().signal),/缺少转场/);
 // 校验失败才触发一次定向修复（审核模型，仅修正所报问题）；成功路径保持 3 次调用
 assert.equal(calls.length,valid?3:4);assert.equal(calls[2].c.llm.model,'configured-reviewer');
 if(!valid){assert.equal(calls[3].c.llm.model,'configured-reviewer');assert.match(calls[3].text,/上次方案校验未通过/);}
 assert.match(calls[1].text,/相邻镜头连续性/);assert.match(calls[2].text,/逐对检查相邻镜头/);
});

test('review outage uses valid draft and configurable timing instead of discarding work',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'plan-fallback-'));const engine=new NativeEngine();engine.directory=()=>dir;engine.visionImage=async()=>'';
 let calls=0;const draft={presenter:'Adult',voice:'No dialogue',environment:'Studio',productLocks:['White dress'],scenes:[{start:2,end:12,framing:'Full body',action:'Turn right',dialogue:'',referenceIds:[1],presenterVisible:true,mouthVisible:false}]};
 engine.ask=async()=>{calls++;if(calls===1)return {images:[{id:1,description:'Dress',packagingText:[],advertisingText:[],uncertainText:[]}]};if(calls===2)return draft;throw new Error('review unavailable');};
 const job={images:[{id:1,path:'/original.png'}],product:{title:'Dress'},input:{adMode:'fashion',durationSec:15,language:'en-US',requirements:''}};
 const result=await engine.plan({referenceFailurePolicy:'fallback',planning:{minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false}},job,new AbortController().signal);
 assert.equal(result.plan.scenes[0].start,0);assert.equal(result.plan.scenes[0].end,15);assert.equal(result.plan.scenes[0].action,'Turn right');assert.equal(calls,3);assert.ok(job.warnings.some(x=>x.stage==='script_review'));
});
test('off submits original bytes without requiring qualityVerified',async()=>{
 const engine=new NativeEngine();engine.dataImage=async path=>'data:image/png;base64,'+path;let payload;
 engine.fetch=async(_url,init)=>{payload=JSON.parse(init.body);return {ok:true,json:async()=>({output:{task_id:'existing-task'}})};};
 const task=await engine.submit({referenceSetMode:'off',video:{model:'configured-video',baseUrl:'https://example.com',options:{}}},{images:[{id:1,path:'original'}],nativePrompt:'Product film',input:{durationSec:15}},new AbortController().signal);
 assert.equal(task,'existing-task');assert.equal(payload.input.media[0].url,'data:image/png;base64,original');
});

test('fashion skill reaches both configured models, stays out of commerce and final video prompt',async()=>{
 const skill=(await readFile(new URL('../skills/clipforge-fashion-direction/SKILL.md',import.meta.url),'utf8')).replace(/^---[\s\S]*?---\s*/, '');
 for(const mode of ['fashion','commerce']){
 const dir=await mkdtemp(join(tmpdir(),'fashion-skill-'));const engine=new NativeEngine();engine.directory=()=>dir;engine.visionImage=async()=>'';const calls=[];
 const plan={presenter:'Adult model',voice:'Natural voice',environment:'Studio',productLocks:['White dress'],scenes:[{start:0,end:15,framing:'Medium shot',action:'Step right; the hem swings and settles',dialogue:mode==='commerce'?'Notice the fabric.':'',referenceIds:[1],presenterVisible:true,mouthVisible:true}]};
 engine.ask=async(c,content)=>{calls.push({model:c.llm.model,text:content[0].text});return calls.length===1?{images:[{id:1,description:'Dress',packagingText:[],advertisingText:[],uncertainText:[]}]}:structuredClone(plan);};
 const result=await engine.plan({llm:{model:'custom-writer'},review:{model:'custom-review'},planning:{minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false}},{images:[{id:1,path:'/original.png'}],product:{title:'Dress'},input:{adMode:mode,durationSec:15,language:'en-US',requirements:''}},new AbortController().signal);
 // commerce 有对白时多一次台词质量评审（审核模型，非计费）；fashion 无对白不触发
 assert.equal(calls.length,mode==='commerce'?4:3);assert.equal(calls[1].model,'custom-writer');assert.equal(calls[2].model,'custom-review');
 if(mode==='commerce'){assert.equal(calls[3].model,'custom-review');assert.match(calls[3].text,/台词评审标准/);assert.doesNotMatch(calls[3].text,/台词写法/,'写手的画面互证规则不作为评审标准');}
 for(const call of calls.slice(1))assert.equal(call.text.includes(skill),mode==='fashion');
 assert.ok(!result.prompt.includes(skill));assert.match(result.prompt,/Step right; the hem swings and settles/);
 }
});

test('collapsed [Transitions & Cuts] in wan3-pe draft is rebuilt per boundary and passes the strict gate',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'transition-rebuild-'));const engine=new NativeEngine();engine.directory=()=>dir;
 const scenes=[0,4,8].map((start,i)=>({start,end:start+4,framing:'Close-up selfie',action:i?'Tilt the bottle':'Hold the bottle',dialogue:['第一句台词','第二句台词','第三句台词'][i],referenceIds:[1],presenterVisible:true,mouthVisible:true,...(i?{transition:{type:'action',outgoing:'Bottle upright, label to lens',incoming:'Same right hand tilts the bottle'}}:{})}));
 const job={input:{adMode:'commerce'},plan:{scenes},wan3Prompt:`[Core Task]\nZh-CN spoken UGC perfume video.\n\n[Plot Summary]\n1. Shot 1 (00:00-00:04). The presenter says: "第一句台词" (lip sync).\n2. Shot 2 (00:04-00:08). The presenter says: "第二句台词" (lip sync).\n3. Shot 3 (00:08-00:12). The presenter says: "第三句台词" (lip sync).\n\n[Audio Style]\nSpoken zh-CN, no music.\n\n[Camera & Core Constraints]\nHasselblad medium-format photographic realism: visible pores, fine film grain, natural motion blur.\n\n[Transitions & Cuts]\nClean hard cuts. Shot 1→Shot 2: action match. Shot 2→Shot 3: action match.\n\n[Negative Prompts]\nplastic waxy skin, split-screen.`};
 const result=await engine.promptGate({video:{model:'wan3.0-video-prime'}},job,new AbortController().signal);
 assert.equal(result.mode,'strict_wan3pe');assert.equal(job.promptGateUsed,'strict_wan3pe');
 assert.match(job.wan3Prompt,/- Cut 1 at 4\.00s \(Shot 1 to Shot 2\): action match\. OUT \(last frame of Shot 1\): Bottle upright, label to lens\. IN \(first frame of Shot 2\): Same right hand tilts the bottle\./);
 assert.match(job.wan3Prompt,/- Cut 2 at 8\.00s \(Shot 2 to Shot 3\)/);assert.match(job.wan3Prompt,/\[Negative Prompts\]\nplastic waxy skin/);assert.doesNotMatch(job.wan3Prompt,/Clean hard cuts\. Shot 1→/);
});
test('five-section prompt is compiled from the plan in one pass and passes the strict gate without rebuild',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'transition-compile-'));const engine=new NativeEngine();engine.directory=()=>dir;
 const plan={presenter:'Adult woman',voice:'Soft female voice',environment:'Studio',productLocks:['White bottle'],sounds:'Room tone',style:'Warm UGC',negatives:['hand clipping'],scenes:[0,4,8].map((start,i)=>({start,end:start+4,framing:'Close-up selfie',action:['Hold the bottle','Tilt the bottle','Set the bottle down'][i],dialogue:['第一句台词','第二句台词','第三句台词'][i],delivery:i===1?'voiceover':'on_camera',anchors:['White bottle'],sounds:'Bottle click',referenceIds:[1],presenterVisible:true,mouthVisible:i!==1,...(i?{transition:{type:'action',outgoing:'Bottle upright',incoming:'Same right hand tilts the bottle'}}:{})}))};
 const job={input:{adMode:'commerce',language:'zh-CN',presenterReferenceId:1,productReferenceId:2,packagingLock:'Serum'},imageReferences:[{id:1},{id:2}],plan};
 const prompt=await engine.compileWan3Prompt({},job);
 for(const h of ['[Core Task]','[Plot Summary]','[Transitions & Cuts]','[Audio Style]','[Camera & Core Constraints]','[Negative Prompts]'])assert.ok(prompt.includes(h),h);
 assert.equal((prompt.match(/Voice: /g)||[]).length,1);assert.match(prompt,/\(voiceover, Mandarin\): "第二句台词"/);assert.match(prompt,/\(face, hair and outfit only\)/);
 assert.equal(prompt.split('[Transitions & Cuts]\n')[1].split('\n\n')[0].split('\n').filter(l=>l.trim()).length,2);assert.doesNotMatch(prompt,/reference film/);
 const before=prompt;job.wan3Prompt=prompt;job.nativePrompt='raw fallback';const result=await engine.promptGate({video:{model:'wan3.0-video-prime'}},job,new AbortController().signal);
 assert.equal(result.mode,'strict_wan3pe');assert.equal(job.wan3Prompt,before);
});
