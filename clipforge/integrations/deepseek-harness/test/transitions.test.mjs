import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile} from 'node:fs/promises';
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
 assert.equal(prompt.split('[Transitions & Cuts]\n')[1].split('\n\n')[0].split('\n').filter(l=>/^Cut \d+ at /.test(l)).length,2);assert.match(prompt,/\nCut 1 lands after the outgoing shot's spoken line is finished\./);assert.doesNotMatch(prompt,/reference film/);
 const before=prompt;job.wan3Prompt=prompt;job.nativePrompt='raw fallback';const result=await engine.promptGate({video:{model:'wan3.0-video-prime'}},job,new AbortController().signal);
 assert.equal(result.mode,'strict_wan3pe');assert.equal(job.wan3Prompt,before);
});
test('wan3 编译把经验池教训确定性写进约束段与负面清单，无关商品不注入',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'lesson-compile-'));
 await mkdir(join(dir,'lessons'),{recursive:true});
 const lesson={id:'local-bottle-hover',tags:['prop:bottle'],keywords:['瓶子'],symptom:'放下瓶子时瓶子悬浮',fix:'the right hand keeps touching the bottle until it rests flat on the table',negatives:['bottle hovering'],count:1,jobs:['old-job'],hits:0,recurred:0,status:'active',categories:['洗发','shampoo']};
 await writeFile(join(dir,'lessons','lessons.json'),JSON.stringify({version:1,lessons:[lesson]}));
 const engine=new NativeEngine();engine.directory=()=>dir;
 const scenes=[0,4].map((start,i)=>({start,end:start+4,framing:i?'Close-up of the bottle':'Medium shot',action:i?'Set the bottle down':'Hold the bottle',dialogue:'',referenceIds:[1],presenterVisible:true,mouthVisible:false,...(i?{transition:{type:'action',outgoing:'Bottle upright',incoming:'Same right hand sets the bottle down'}}:{})}));
 const job={input:{adMode:'commerce',language:'zh-CN'},imageReferences:[{id:1},{id:2}],product:{title:'洗发水'},plan:{presenter:'Adult woman',voice:'Soft female voice',environment:'Studio',productLocks:['White bottle'],scenes}};
 const prompt=await engine.compileWan3Prompt({jobsDir:dir},job);
 assert.ok(prompt.includes('KNOWN FAILURE MODES SEEN ON SIMILAR PRODUCTS'),'教训约束区块进入提示词');
 assert.ok(prompt.includes(lesson.fix),'本地教训修复条款确定性进入提示词（不依赖写手自觉）');
 assert.ok(prompt.includes('bottle hovering'),'教训负面词进入 [Negative Prompts]');
 assert.ok(job.lessonsApplied.includes(lesson.id),'命中教训记录到 job.lessonsApplied');
 const other={input:{adMode:'commerce',language:'zh-CN'},imageReferences:[{id:1}],product:{title:'GameSir controller'},plan:{presenter:'Adult',voice:'Natural voice',environment:'Studio',productLocks:[],scenes:[{start:0,end:8,framing:'Medium shot',action:'Rotate the controller in one hand',dialogue:'',referenceIds:[1],presenterVisible:true,mouthVisible:false}]}};
 const otherPrompt=await engine.compileWan3Prompt({jobsDir:dir},other);
 assert.ok(!otherPrompt.includes('KNOWN FAILURE MODES'),'无关品类/动作不注入教训');
 assert.ok(!(other.lessonsApplied||[]).length,'无关任务不记录 lessonsApplied');
});

test('wan3 prompt states each film-wide fact once and keeps shot-specific anchors',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'transition-dedupe-'));const engine=new NativeEngine();engine.directory=()=>dir;
 const plan={presenter:'Adult woman, short black hair, pale-pink camisole',voice:'Soft voice',environment:'Studio',productLocks:['Burgundy lacquer baguette body'],scenes:[0,3,6,9,12].map((start,i)=>({start,end:start+3,framing:'Close selfie, bag front in frame',action:['Tilt the bag','Run the thumb along the stitching','Lift the handle','Step in place','Set the handles on her shoulder'][i],dialogue:'台词'+i,delivery:i===0?'voiceover':'on_camera',anchors:['Black short hair, pale-pink camisole','Burgundy bag front, cream stitching'],sounds:'Room tone',referenceIds:[1],presenterVisible:true,mouthVisible:i>0,...(i?{transition:{type:'motivated_cut',outgoing:'Lacquer centered',incoming:'Bag held chest-high'}}:{})}))};
 const job={input:{adMode:'commerce',language:'zh-CN',presenterReferenceId:1,productReferenceId:2},imageReferences:[{id:1},{id:2}],plan};
 const prompt=await engine.compileWan3Prompt({},job);
 // 相机规则只在约束段写一次
 assert.match(prompt,/\[Camera & Core Constraints\]\nSelfie framing in every shot/);assert.equal((prompt.match(/Selfie framing in every shot/g)||[]).length,1);
 // 与主播描述用词重合的锚点不逐镜重复；本镜商品锚点保留
 assert.equal((prompt.match(/Black short hair/g)||[]).length,0);assert.equal((prompt.match(/Burgundy bag front, cream stitching/g)||[]).length,5);
 const tr=prompt.split('[Transitions & Cuts]\n')[1].split('\n\n')[0];
 assert.match(tr,/Cut 1 at 3\.00s \(Shot 1 to Shot 2\), motivated cut: OUT: Lacquer centered\. IN: Bag held chest-high\./);
 assert.doesNotMatch(tr,/OUT \(last frame|Cut when the spoken line/);
 // 画外音镜头之后的切点不等台词，其余切点合并成一句
 assert.ok(tr.endsWith("\nCut 2, 3, 4 land after the outgoing shot's spoken line is finished."));assert.ok(tr.startsWith('Across every cut: same presenter, outfit and product in the same hand, same light direction; the next shot continues the same posture and action phase and does not restart the gesture.'));assert.equal(tr.split('\n').filter(l=>l.trim()).length,6);
 // 写实与光照条款保留正向要求，与负面清单重复的否定短语只留在负面清单
 const constraints=prompt.split('[Camera & Core Constraints]\n')[1].split('\n\n')[0];
 assert.match(constraints,/natural face exposure matching scene light; real 80mm/);assert.match(constraints,/moving hands and objects; not over-sharpened\./);
 assert.match(constraints,/gentle highlight rolloff; exposure stays consistent across shots\./);
 // 人物肢体动作物理：重心、头肩带动、关节弧线、姿态不跳变
 assert.match(constraints,/Body motion follows real physics: each gesture begins with a small weight shift, the head leads a turn and the shoulders follow, elbows and wrists move on continuous arcs with relaxed hands, and no pose snaps or resets\./);
 assert.doesNotMatch(constraints,/NOT plastic|airbrushed|beauty-filtered|flood-filled|HDR|blown highlights/);
 assert.match(prompt,/\[Negative Prompts\]\n[^\n]*airbrushed skin, [^\n]*flood lighting, [^\n]*CG render look/);
 // 复刻路径共用的原常量不变
 const live=await import('../replicate-live.mjs');
 assert.match(live.HASSELBLAD_STYLE,/NOT plastic\/waxy\/porcelain skin/);assert.match(live.LIGHT_REALISM,/no flood-filled bright ambient/);
 const before=prompt;job.wan3Prompt=prompt;const result=await engine.promptGate({video:{model:'wan3.0-video-prime'}},job,new AbortController().signal);
 assert.equal(result.mode,'strict_wan3pe');assert.equal(job.wan3Prompt,before);
 // 全部镜头出镜口播时写成 Each cut
 plan.scenes[0].delivery='on_camera';
 const all=await engine.compileWan3Prompt({},job);assert.ok(all.split('[Transitions & Cuts]\n')[1].split('\n\n')[0].endsWith("\nEach cut lands after the outgoing shot's spoken line is finished."));
 // 多模特轮换的每镜身份锚点不按单一主播去重
 job.input.adMode='showcase';job.imageReferences.push({id:3});plan.scenes.forEach(s=>{s.referenceIds=[1,3];});
 const showcase=await engine.compileWan3Prompt({},job);assert.equal((showcase.match(/Black short hair/g)||[]).length,5);
});
