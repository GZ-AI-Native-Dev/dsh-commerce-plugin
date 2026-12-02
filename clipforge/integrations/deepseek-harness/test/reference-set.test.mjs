import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {assertReferenceSetReady,prepareReferenceSet,validateReferenceSetPlan,referenceRoleConnection,ensurePresenterReferenceSlot,presenterSheetLayout} from '../reference-set.mjs';
const roles=['product-views','product-detail','product-kit','presenter-product','usage-scene'];
const usage={function:'Wear to keep warm',evidence:'Product is a coat',environment:'Cool outdoor weather',operation:'Wear coat over torso with arms in sleeves'};
const usageReview={checks:Object.fromEntries(['fitsRole','sameProduct','clearDetails','accurateStructure','textPreserved','functionSupported','sceneAppropriate','correctOperation','naturalInteraction','samePresenter','noUnsupportedEffects','noAdvertisingOverlay'].map(k=>[k,true])),issues:[],description:'An adult wearing the coat outdoors'};
const checks={fitsRole:true,sameProduct:true,clearDetails:true};
test('qualified originals are reused byte-for-byte without invoking image editor',async()=>{
 const dir=await mkdtemp('/tmp/reference-set-');const images=[];
 for(let id=1;id<=5;id++){const path=`${dir}/source-${id}.png`;await writeFile(path,'original-'+id);images.push({id,path});}
 const job={input:{},images,referenceSetPlan:{slots:roles.map((role,i)=>({role,action:'keep',sourceIds:[i+1],usage,brief:'Qualified reference',checks}))}};
 let saves=0;const engine={directory:()=>dir,visionImage:async()=>'',json:async()=>{},ask:async()=>usageReview,runtime:async()=>({sharp:()=>({metadata:async()=>({width:800,height:800})})}),fetch:async()=>{throw new Error('Must not edit qualified images');}};
 const out=await prepareReferenceSet(engine,{},job,new AbortController().signal,async()=>{saves++;});
 assert.equal(out.length,5);assert.equal(saves,5);
 for(const image of out){assert.equal(image.path,images[image.id-1].path);assert.equal(await readFile(image.path,'utf8'),'original-'+image.id);assert.equal(image.referenceAction,'kept');assert.equal(image.qualityVerified,true);}
});
test('invalid or duplicated keep decisions cannot bypass visual selection',()=>{
 const images=roles.map((_,i)=>({id:i+1}));const plan={slots:roles.map((role,i)=>({role,action:'keep',sourceIds:[i+1],usage,brief:'Reference',checks:{...checks}}))};
 assert.equal(validateReferenceSetPlan(plan,images),plan);plan.slots[1].checks.clearDetails=false;assert.throws(()=>validateReferenceSetPlan(plan,images),/复用/);
 plan.slots[1].checks.clearDetails=true;plan.slots[1].sourceIds=[1];assert.throws(()=>validateReferenceSetPlan(plan,images),/重复/);
});
test('per-role sizes override defaults without sending internal routing fields',()=>{
 const c=referenceRoleConnection({model:'arbitrary',options:{quality:'high',referenceRoles:{product:{size:'portrait'},'product-views':{size:'landscape'}}}},'product-views');
 assert.equal(c.model,'arbitrary');assert.deepEqual(c.options,{quality:'high',size:'landscape'});
});
test('explicitly approved information images cannot trigger cosmetic editing',async()=>{
 const dir=await mkdtemp('/tmp/reference-approved-');const images=[];
 for(let id=1;id<=5;id++){const path=`${dir}/${id}.png`;await writeFile(path,'original');images.push({id,path});}
 const job={input:{approvedProductReferenceIds:[2,3]},images,product:{}};let edits=0;
 const engine={directory:()=>dir,visionImage:async()=>'',json:async()=>{},ask:async(_c,content)=>content[0].text.includes('REFERENCE_SET_REVIEW')?usageReview:({slots:roles.map((role,i)=>({role,action:i===1||i===2?'edit':'keep',sourceIds:[i+1],usage,brief:'Clear product with decorative labels',checks:{...checks,fitsRole:i!==1&&i!==2}}))}),runtime:async()=>({sharp:()=>({metadata:async()=>({width:800,height:800})})}),fetch:async()=>{edits++;throw new Error('Unexpected paid edit');}};
 const result=await prepareReferenceSet(engine,{},job,new AbortController().signal);
 assert.equal(edits,0);assert.ok(result.every(x=>x.referenceAction==='kept'));
});

test('usage scene requires confirmed function, environment and operation',()=>{
 const images=roles.map((_,i)=>({id:i+1}));const plan={slots:roles.map((role,i)=>({role,action:'keep',sourceIds:[i+1],usage,brief:'Reference',checks:{...checks}}))};
 delete plan.slots[4].usage;assert.throws(()=>validateReferenceSetPlan(plan,images),/功能依据/);
});
test('a qualified-looking usage photo is rejected for wrong function, operation or identity',async()=>{
 for(const rejected of ['functionSupported','sceneAppropriate','correctOperation','naturalInteraction','samePresenter','noUnsupportedEffects','noAdvertisingOverlay']){
  const dir=await mkdtemp('/tmp/usage-reject-');const images=[];
  for(let id=1;id<=5;id++){const path=`${dir}/${id}.png`;await writeFile(path,'original');images.push({id,path});}
  const job={input:{},images,referenceSetPlan:{slots:roles.map((role,i)=>({role,action:'keep',sourceIds:[i+1],usage,brief:'Reference',checks}))}};
  const engine={directory:()=>dir,visionImage:async path=>path,json:async()=>{},runtime:async()=>({sharp:()=>({metadata:async()=>({width:800,height:800})})}),ask:async(_c,content)=>{assert.equal(content[1].image_url.url,images[3].path);assert.match(content[0].text,/Wear to keep warm/);return {...usageReview,checks:{...usageReview.checks,[rejected]:false}};}};
  await assert.rejects(prepareReferenceSet(engine,{},job,new AbortController().signal),/功能\/操作\/人物一致性/);
  assert.equal(job.referenceOutputs.length,4);
 }
});

test('video boundary rejects incomplete, reordered, unverified or wrong-role references',()=>{
 const images=roles.map((referenceRole,i)=>({id:i+1,referenceRole,path:`/approved-${i}.png`,qualityVerified:true}));
 assert.doesNotThrow(()=>assertReferenceSetReady(images));
 for(const count of [1,2,4,5])assert.doesNotThrow(()=>assertReferenceSetReady(images.slice(0,count)));
 for(const invalid of [[],[...images].reverse(),images.map((x,i)=>i===4?{...x,qualityVerified:false}:x),images.map((x,i)=>i===3?{...x,referenceRole:'product'}:x)])assert.throws(()=>assertReferenceSetReady(invalid),/全部通过用途质量审核/);
});

test('one qualified product needs no presenter or redundant generated references',async()=>{
 const dir=await mkdtemp('/tmp/single-ref-'),path=dir+'/product.png';await writeFile(path,'qualified');
 const images=[{id:1,path}],job={input:{},images,referenceSetPlan:{slots:[{role:'product-detail',action:'keep',sourceIds:[1],brief:'Product details',checks}]}};
 const engine={directory:()=>dir,runtime:async()=>({sharp:()=>({metadata:async()=>({width:800,height:800})})})};
 const out=await prepareReferenceSet(engine,{},job,new AbortController().signal);assert.equal(out.length,1);assert.equal(out[0].path,path);assertReferenceSetReady(out);
});
test('usage scene identity follows role at variable position; unattended use requires no presenter',async()=>{
 for(const withPresenter of [true,false]){
 const dir=await mkdtemp('/tmp/flex-usage-'),images=[];for(let id=1;id<=2;id++){const path=`${dir}/${id}.png`;await writeFile(path,'source');images.push({id,path});}
 const slots=[...(withPresenter?[{role:'presenter-product',action:'keep',sourceIds:[1],brief:'Presenter',checks}]:[]),{role:'usage-scene',action:'keep',sourceIds:[2],brief:'Correct functional use',checks,usage:{...usage,presenter:withPresenter}}];
 const job={input:{},images,referenceSetPlan:{slots}};
 const engine={directory:()=>dir,json:async()=>{},visionImage:async path=>path,runtime:async()=>({sharp:()=>({metadata:async()=>({width:800,height:800})})}),ask:async(_c,content)=>{assert.equal(content[1].image_url.url,images[withPresenter?0:1].path);if(!withPresenter)assert.match(content[0].text,/without any person/);return {...usageReview,checks:{...usageReview.checks,noPeople:true}};}};
 const out=await prepareReferenceSet(engine,{},job,new AbortController().signal);assert.equal(out.length,withPresenter?2:1);assertReferenceSetReady(out);
 }
});

test('more than five useful product references are allowed without forcing a presenter',()=>{
 const images=Array.from({length:6},(_,i)=>({id:i+1,referenceRole:'product-detail',path:`/product-${i}.png`,qualityVerified:true}));
 const plan={slots:images.map(x=>({role:'product-detail',action:'keep',sourceIds:[x.id],brief:'Distinct useful product detail',checks}))};
 assert.equal(validateReferenceSetPlan(plan,images),plan);assert.doesNotThrow(()=>assertReferenceSetReady(images));
});

test('one failed slot falls back to its source while other slots remain usable',async()=>{
 const dir=await mkdtemp('/tmp/slot-fallback-');const images=[1,2,3].map(id=>({id,path:`${dir}/${id}.png`}));for(const x of images)await writeFile(x.path,'original');
 const job={input:{},images,referenceSetPlan:{slots:images.map(x=>({role:'product-detail',action:'keep',sourceIds:[x.id],brief:'Product detail',checks}))}};
 let n=0;const engine={directory:()=>dir,runtime:async()=>({sharp:()=>({metadata:async()=>({width:++n===2?100:800,height:800})})})};
 const result=await prepareReferenceSet(engine,{referenceFailurePolicy:'fallback'},job,new AbortController().signal);
 assert.deepEqual(result.map(x=>x.qualityVerified),[true,false,true]);assert.equal(result[1].path,images[1].path);assert.equal(job.warnings.length,1);
 assertReferenceSetReady(result,{allowOriginals:true});assert.throws(()=>assertReferenceSetReady(result));
});
test('cancellation does not downgrade into continued reference generation',async()=>{
 const dir=await mkdtemp('/tmp/cancel-fallback-');await writeFile(`${dir}/source.png`,'original');const control=new AbortController();
 const job={input:{},images:[{id:1,path:`${dir}/source.png`}],referenceSetPlan:{slots:[{role:'product-detail',action:'keep',sourceIds:[1],brief:'Product',checks}]}};
 const engine={directory:()=>dir,runtime:async()=>{control.abort();throw new Error('cancelled');}};
 await assert.rejects(prepareReferenceSet(engine,{referenceFailurePolicy:'fallback'},job,control.signal),/cancelled/);assert.equal(job.referenceOutputs.length,0);assert.equal(job.warnings,undefined);
});
test('casting edits original person and jewelry once before processing other slots',async()=>{
 const dir=await mkdtemp('/tmp/casting-first-');const sources=[1,2].map(id=>({id,path:`${dir}/${id}.png`}));for(const source of sources)await writeFile(source.path,'source');
 const job={input:{adMode:'fashion',presenterGender:'female',presenterReferenceId:2},product:{title:'Necklace with gift box'},images:sources,referenceSetPlan:{slots:[{role:'product-kit',action:'keep',sourceIds:[1],brief:'Original gift box and necklace',checks},{role:'presenter-product',action:'edit',sourceIds:[2,1],brief:'Same woman wearing the short round pendant',checks}]}};
 const events=[];const prompts=[];let reviews=0;
 const engine={directory:()=>dir,json:async()=>{},visionImage:async()=>'',runtime:async()=>({sharp:()=>({metadata:async()=>{events.push('metadata');return {format:'png',width:2048,height:1152};},rotate(){return this;},png(){return this;},toBuffer:async()=>Buffer.from('candidate')})}),fetch:async(_url,request)=>{events.push('edit');const body=JSON.parse(request.body);assert.equal(body.input.messages[0].content.filter(x=>x.image).length,2);prompts.push(body.input.messages[0].content.find(x=>x.text).text);return Response.json({data:[{b64_json:'eA=='}]});},ask:async(_c,content)=>{reviews++;assert.match(content[0].text,/礼盒与原有包装配件不是杂物/);assert.match(content[0].text,/允许正常透视缩短和自然遮挡/);return {checks:Object.fromEntries(['fitsRole','sameProduct','clearDetails','accurateStructure','textPreserved','samePersonAcrossViews','appropriateProductInteractionEveryView','naturalHands','presenterMatchesSettings'].map(k=>[k,true])),issues:[],description:'Same adult wearing necklace in three views'};}};
 const result=await prepareReferenceSet(engine,{imageRefinement:{model:'configured-editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024}},job,new AbortController().signal);
 assert.equal(events[0],'edit');assert.equal(prompts.length,1);assert.equal(reviews,1);assert.match(prompts[0],/pendant aspect ratio/);assert.match(prompts[0],/gift boxes/);assert.doesNotMatch(prompts[0],/Remove incidental people|Do not carry over held products/);
 assert.deepEqual(result.map(x=>x.id),[1,2]);assert.equal(result[0].path,sources[0].path);assert.equal(result[1].qualityVerified,true);
});
test('on keeps qualified originals untouched and the video boundary accepts assessed keeps',async()=>{
 const dir=await mkdtemp('/tmp/mandatory-edit-');const path=`${dir}/source.png`;await writeFile(path,'original');let edits=0;
 const job={input:{approvedProductReferenceIds:[1]},images:[{id:1,path}],referenceSetPlan:{slots:[{role:'product-detail',action:'keep',sourceIds:[1],brief:'Original product',checks}]}};
 const engine={directory:()=>dir,json:async()=>{},visionImage:async()=>'',fetch:async()=>{edits++;return Response.json({data:[{b64_json:'eA=='}]});},runtime:async()=>({sharp:()=>({metadata:async()=>({format:'png',width:1200,height:1200})})})};
 const c={referenceSetMode:'on',referenceFailurePolicy:'fallback',imageRefinement:{model:'configured-editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024}};
 const result=await prepareReferenceSet(engine,c,job,new AbortController().signal);assert.equal(edits,0);assert.equal(result[0].referenceAction,'kept');assert.equal(result[0].path,path);assertReferenceSetReady(result,{requireEdited:true,model:'configured-editor'});
 assert.throws(()=>assertReferenceSetReady([{...result[0],referenceAction:'edit',refinementModel:'another-model'}],{requireEdited:true,model:'configured-editor'}),/开启参考评估时/);
});
test('casting without an explicit presenter binds the chosen listing model as the identity',async()=>{
 const dir=await mkdtemp('/tmp/casting-select-');const sources=[1,2,3].map(id=>({id,path:`${dir}/${id}.png`}));for(const source of sources)await writeFile(source.path,'source');
 const job={input:{adMode:'commerce',presenterGender:'female',presenter:'成年女性主播',requirements:'请出一张三视图设定图'},images:sources,referenceSetPlan:{slots:[{role:'product-views',action:'keep',sourceIds:[1],brief:'White background glasses',checks},{role:'presenter-product',action:'edit',sourceIds:[3,1],castingSourceId:3,brief:'The woman in source 3 wearing the glasses',checks}]}};
 const prompts=[];
 const engine={directory:()=>dir,json:async()=>{},visionImage:async()=>'',runtime:async()=>({sharp:()=>({metadata:async()=>({format:'png',width:2048,height:1152}),rotate(){return this;},png(){return this;},toBuffer:async()=>Buffer.from('candidate')})}),fetch:async(_url,request)=>{prompts.push(JSON.parse(request.body).input.messages[0].content.find(x=>x.text).text);return Response.json({data:[{b64_json:'eA=='}]});},ask:async()=>({checks:Object.fromEntries(['fitsRole','sameProduct','clearDetails','accurateStructure','textPreserved','samePersonAcrossViews','appropriateProductInteractionEveryView','naturalHands','presenterMatchesSettings'].map(k=>[k,true])),issues:[],description:'Same adult in turnaround sheet'})};
 const result=await prepareReferenceSet(engine,{referenceFailurePolicy:'fallback',imageRefinement:{model:'editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024}},job,new AbortController().signal);
 assert.equal(result.length,2);assert.equal(result[0].path,sources[0].path);assert.equal(result[1].referenceAction,'edit');
 assert.match(prompts[0],/presenter identity is the adult model in original source 3, selected as the best fit/);assert.doesNotMatch(prompts[0],/Incidental people in product-page photos/);assert.match(prompts[0],/large face close-up on the left/);assert.match(prompts[0],/front, side profile, and back/);
});
test('casting source must belong to the presenter slot and commerce requires a presenter slot',()=>{
 const images=[1,2].map(id=>({id}));
 const plan={slots:[{role:'presenter-product',action:'edit',sourceIds:[1],castingSourceId:2,brief:'Model',checks}]};assert.throws(()=>validateReferenceSetPlan(plan,images),/选角来源编号/);
 plan.slots[0].castingSourceId=1;assert.doesNotThrow(()=>validateReferenceSetPlan(plan,images));
 const auto={slots:[{role:'product-views',action:'keep',sourceIds:[1],brief:'Product',checks}]};assert.doesNotThrow(()=>validateReferenceSetPlan(auto,images,{requirePresenter:true}));
 assert.equal(auto.slots[0].role,'presenter-product');assert.equal(auto.slots[0].action,'generate');assert.deepEqual(auto.slots[0].sourceIds,[1]);assert.equal(auto.slots.length,2);
 assert.throws(()=>validateReferenceSetPlan({slots:[{role:'product-detail',action:'edit',sourceIds:[1],brief:'x'}]},images,{requirePresenter:true}),/必须规划一位模特参考/);
 assert.doesNotThrow(()=>validateReferenceSetPlan({slots:[{role:'product-views',action:'keep',sourceIds:[1],brief:'Product',checks}]},images));
});
for(const scenario of ['repair','exhausted','network'])test(`quality correction uses rejected candidate and original facts: ${scenario}`,async()=>{
 const dir=await mkdtemp('/tmp/quality-repair-');const path=`${dir}/source.png`;await writeFile(path,'source');let edits=0,reviews=0;const payloads=[];
 const job={input:{},images:[{id:1,path}],referenceSetPlan:{slots:[{role:'product-detail',action:'edit',sourceIds:[1],brief:'Round pendant in gift box',checks}]}};
 const engine={directory:()=>dir,json:async()=>{},visionImage:async()=>'',fetch:async(_url,req)=>{edits++;payloads.push(JSON.parse(req.body));if(scenario==='network')throw new Error('fetch failed');return Response.json({data:[{b64_json:Buffer.from('candidate-'+edits).toString('base64')}]});},runtime:async()=>({sharp:bytes=>({metadata:async()=>({format:'png',width:1200,height:1200}),rotate(){return this;},png(){return this;},toBuffer:async()=>bytes})}),ask:async()=>{reviews++;const pass=scenario==='repair'&&reviews>1;return {checks:{...checks,accurateStructure:pass,textPreserved:true},issues:pass?[]:['Pendant stretched; restore round shape'],description:'Pendant'};}};
 const c={referenceSetMode:'on',imageRefinement:{model:'configured-editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024,reviewRetries:1}};
 if(scenario==='repair'){const result=await prepareReferenceSet(engine,c,job,new AbortController().signal);assert.equal(result[0].qualityVerified,true);assert.match(result[0].path,/attempt-2/);}
 else await assert.rejects(prepareReferenceSet(engine,c,job,new AbortController().signal),scenario==='network'?/fetch failed/:/1次定向返修/);
 assert.equal(edits,scenario==='network'?1:2);
 if(edits===2){const inputs=payloads[1].input.messages[0].content;assert.equal(inputs.filter(x=>x.image).length,2);assert.match(inputs.find(x=>x.text).text,/Pendant stretched/);assert.equal(Buffer.from(inputs.filter(x=>x.image)[1].image.split(',')[1],'base64').toString(),'candidate-1');assert.equal(job.referenceSetAttempts[1].runs[0].status,'quality_rejected');}
 else assert.equal(job.referenceSetAttempts[1].runs[0].status,'submitted_or_unknown');
});


test('presenter slot is injected without removing product slots',()=>{
 const plan={slots:[{role:'product-detail',action:'keep',sourceIds:[2],checks,brief:'detail'},{role:'usage-scene',action:'keep',sourceIds:[3],checks,brief:'usage',usage:{...usage,presenter:false}}]};
 ensurePresenterReferenceSlot(plan,1);
 assert.equal(plan.slots.length,3);
 assert.equal(plan.slots[0].role,'presenter-product');
 assert.deepEqual(plan.slots[0].sourceIds,[1]);
 assert.equal(plan.slots[1].role,'product-detail');
 assert.equal(plan.slots[2].role,'usage-scene');
});
test('existing presenter slot is kept and full set refuses silent drop',()=>{
 const plan={slots:[{role:'presenter-product',action:'keep',sourceIds:[1],checks,brief:'presenter'}]};
 ensurePresenterReferenceSlot(plan,1);
 assert.equal(plan.slots.length,1);
 const full={slots:Array.from({length:9},(_,i)=>({role:'product-detail',action:'keep',sourceIds:[i+2],checks,brief:'p'}))};
 assert.throws(()=>ensurePresenterReferenceSlot(full,1),/参考集已满9张/);
});

test('presenter reference defaults to a single white-background photo; turnaround only when explicitly requested',async()=>{
 const single=presenterSheetLayout({preferences:{presenterSheet:'single'}},{input:{requirements:' Fifteen second ad, calm mood '}});
 assert.equal(single,'single');
 assert.equal(presenterSheetLayout({},{input:{requirements:'show a turnaround sheet of the model'}}),'turnaround');
 assert.equal(presenterSheetLayout({preferences:{presenterSheet:'turnaround'}},{input:{requirements:''}}),'turnaround');
 const connection={model:'editor',baseUrl:'https://x',endpoint:'/e',apiKey:'k',options:{referenceRoles:{product:{size:'1280*1920'},'presenter-turnaround':{size:'2048*1152'}},n:1}};
 assert.equal(referenceRoleConnection(connection,'presenter-product','single').options.size,'1280*1920');
 assert.equal(referenceRoleConnection(connection,'presenter-product','turnaround').options.size,'2048*1152');
 const dir=await mkdtemp('/tmp/presenter-single-');const sources=[1].map(id=>({id,path:`${dir}/${id}.png`}));await writeFile(sources[0].path,'source');
 const job={input:{adMode:'commerce',presenterGender:'female',requirements:''},images:sources,referenceSetPlan:{slots:[{role:'presenter-product',action:'generate',sourceIds:[1],brief:'Adult presenter holding the product',checks}]}};
 const prompts=[];
 const engine={directory:()=>dir,json:async()=>{},visionImage:async()=>'',persistUsage:async()=>{},
  runtime:async()=>({sharp:()=>({metadata:async()=>({format:'png',width:1280,height:1920}),rotate(){return this;},png(){return this;},toBuffer:async()=>Buffer.from('candidate')})}),
  fetch:async(_url,request)=>{prompts.push([JSON.parse(request.body).parameters?.size,JSON.parse(request.body).input.messages[0].content.find(x=>x.text).text]);return Response.json({data:[{b64_json:'eA=='}]});},
  ask:async()=>({checks:Object.fromEntries(['fitsRole','sameProduct','clearDetails','accurateStructure','textPreserved','samePersonAcrossViews','appropriateProductInteractionEveryView','naturalHands','presenterMatchesSettings'].map(k=>[k,true])),issues:[],description:'Adult presenter holding the product'})};
 await prepareReferenceSet(engine,{preferences:{presenterSheet:'single'},referenceFailurePolicy:'fallback',imageRefinement:{model:'editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024,reviewRetries:0,options:{referenceRoles:{product:{size:'1280*1920'},'presenter-turnaround':{size:'2048*1152'}}}}},job,new AbortController().signal);
 assert.equal(prompts[0][0],'1280*1920');assert.match(prompts[0][1],/SINGLE adult presenter in one frontal or three-quarter view/);assert.match(prompts[0][1],/no turnaround/);
});
