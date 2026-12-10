import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';import {tmpdir,homedir} from 'node:os';import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {CommerceJobs,toolDefinitions} from '../jobs.mjs';import {resolveConfig,jobsLocation} from '../config.mjs';import {NativeEngine} from '../engine.mjs';
async function fixture({translate=false,failure}={}){const dir=await mkdtemp(join(tmpdir(),'native-commerce-test-'));const calls=[];const c={jobsDir:dir,llm:{model:'Xcoder1.0',baseUrl:'https://api.xcodex.vip/v1',apiKey:'test-key'},videoGenerationEnabled:true,video:{provider:'alibaba',model:'wan3.0-video-prime',baseUrl:'https://video.example/api/v1',apiKey:'video-key',options:{}},imageTranslation:{enabled:translate,apiKey:'image-key',region:'intl'},preferences:{language:'ja-JP',generationMode:'generate'}};let fail=failure;
 const engine={directory:()=>dir};const steps={ingest:{product:{title:'商品'},images:[{id:1,path:'/product.png'}]},translate:{id:1,path:'/translated.png'},plan:{plan:{scenes:[]},images:[{id:1}],prompt:'native voice prompt',planPath:'/plan.json',promptPath:'/prompt.txt'},compileWan3Prompt:'[Core Task]\noptimized five-section request',promptGate:{mode:'basic'},dialogueGate:{skipped:'fixture'},submit:'wan-task-123',poll:'https://cdn.example/video.mp4',saveVideo:join(dir,'native.mp4'),gate:{status:'pass'},review:{verdict:'accept',issues:[]},compose:join(dir,'final.mp4'),doctor:{hosting:'harness',standaloneBackendRequired:false,listeningPort:null}};
 for(const [name,result]of Object.entries(steps))engine[name]=async(...args)=>{calls.push({name,args});if(fail===name)throw new Error('fixture error');return result;};
 const jobs=new CommerceJobs(async()=>c,{engine,publishFile:async()=>({attachmentId:'sha256:'+'a'.repeat(64),name:'ad.mp4',bytes:100})});return {jobs,c,calls,engine,clearFailure:()=>{fail=undefined}};
}
const args={url:'https://shop.example/product',requestId:'request-123'};async function wait(jobs){await Promise.all([...jobs.active.values()]);}
for(const images of [undefined,['/readonly/product.png']])for(const translate of [true,false])test(`complete native pipeline images=${!!images} translate=${translate}`,async()=>{const {jobs,calls}=await fixture({translate});await jobs.start({...args,...(images?{url:undefined,images}:{})});await wait(jobs);const status=await jobs.status({jobId:args.requestId});assert.equal(status.status,'done');assert.ok(!calls.some(x=>x.name==='review'));assert.ok(status.artifact);assert.equal(status.videoTaskId,'wan-task-123');assert.equal(calls.some(x=>x.name==='translate'),translate);assert.equal(calls.find(x=>x.name==='plan').args[0].llm.model,'Xcoder1.0');assert.equal(calls.filter(x=>x.name==='submit').length,1);if(translate)assert.ok(calls.findIndex(x=>x.name==='translate')<calls.findIndex(x=>x.name==='plan'));assert.equal(calls.find(x=>x.name==='plan').args[1].input.language,'ja-JP');});
test('duplicate request never resubmits a paid video',async()=>{const {jobs,calls}=await fixture();await Promise.all([jobs.start(args),jobs.start(args)]);await wait(jobs);await jobs.start(args);assert.equal(calls.filter(x=>x.name==='submit').length,1);await assert.rejects(jobs.start({...args,language:'en-US'}),/different/);});
test('prepared script can resume explicitly after enabling video',async()=>{const {jobs,c,calls}=await fixture();c.videoGenerationEnabled=false;await jobs.start(args);await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).status,'prepared');assert.ok(!calls.some(x=>x.name==='submit'));await assert.rejects(jobs.resume({jobId:args.requestId}));c.videoGenerationEnabled=true;await jobs.resume({jobId:args.requestId});await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).status,'done');});
test('poll failure retains receipt and resumes without another submit',async()=>{const {jobs,calls,clearFailure}=await fixture({failure:'poll'});await jobs.start(args);await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).videoTaskId,'wan-task-123');clearFailure();await jobs.resume({jobId:args.requestId});await wait(jobs);assert.equal(calls.filter(x=>x.name==='submit').length,1);assert.equal((await jobs.status({jobId:args.requestId})).status,'done');});
test('unknown submission outcome cannot be resubmitted',async()=>{const {jobs,calls}=await fixture({failure:'submit'});await jobs.start(args);await wait(jobs);await assert.rejects(jobs.resume({jobId:args.requestId}),/回执/);assert.equal(calls.filter(x=>x.name==='submit').length,1);});
test('errors identify stage and redact secrets',async()=>{const {jobs,engine}=await fixture();engine.plan=async()=>{throw new Error('model error test-key')};await jobs.start(args);await wait(jobs);const status=await jobs.status({jobId:args.requestId});assert.match(status.error,/ugc_plan/);assert.match(status.error,/model error/);assert.ok(!status.error.includes('test-key'));});
test('doctor describes the hosted engine without a backend or port',async()=>{const {jobs}=await fixture();const status=await jobs.doctor();assert.equal(status.standaloneBackendRequired,false);assert.equal(status.listeningPort,null);assert.equal(status.model,'Xcoder1.0');});
test('profile-independent dotenv model id and endpoint are preserved exactly',async()=>{const dir=await mkdtemp(join(tmpdir(),'model-config-'));const path=join(dir,'.env');await writeFile(path,'XCODER_MODEL=Xcoder1.0\nXCODER_BASE_URL=https://api.xcodex.vip/v1\nXCODER_API_KEY=fake\n');const c=await resolveConfig({},{CLIPFORGE_ENV_FILE:path});assert.equal(c.llm.model,'Xcoder1.0');assert.equal(c.llm.baseUrl,'https://api.xcodex.vip/v1');assert.ok(c.llm.apiKey==='fake');assert.equal(c.baseUrl,undefined);});
test('invalid input makes no remote calls; missing link accepts images',async()=>{const {jobs,calls}=await fixture();for(const input of [{requestId:'request-123'},{...args,images:[]},{...args,durationSec:31},{...args,language:'bad'},{...args,subtitles:'yes'}])await assert.rejects(jobs.start(input));assert.equal(calls.length,0);});
test('file artifacts use the Harness file output contract',async()=>{const {jobs}=await fixture();const tool=toolDefinitions(jobs).find(x=>x.name==='clipforge_commerce_status');const artifact={attachmentId:'sha256:'+'b'.repeat(64),name:'ad.mp4',bytes:99};assert.deepEqual(tool.output.render({}, {artifact})[1],{type:'file',attachment:artifact});});
test('status stamps the moment the artifact reaches the conversation, once and idempotently',async()=>{
 const {jobs}=await fixture();
 await jobs.start(args);await wait(jobs);
 const stored=JSON.parse(await readFile(join((await jobs.config()).jobsDir,args.requestId+'.json'),'utf8'));
 assert.ok(stored.artifact);assert.equal(stored.artifactDeliveredAt,undefined,'running to done does not by itself claim the conversation received the file');
 const first=await jobs.status({jobId:args.requestId});
 assert.equal(first.status,'done');assert.ok(first.artifactDeliveredAt,'the first status call that carries the artifact stamps the delivery');
 const stamp=first.artifactDeliveredAt;
 const second=await jobs.status({jobId:args.requestId});
 assert.equal(second.artifactDeliveredAt,stamp,'a later status call never moves the stamp');
 const summary=(await jobs.list()).jobs.find(job=>job.jobId===args.requestId);
 assert.ok(summary.artifactDeliveredAt>=Date.parse(stamp)-1000);assert.equal(summary.artifactPublished,true);
 const detail=await jobs.detail({jobId:args.requestId});
 assert.equal(detail.delivery.published,true);assert.equal(detail.delivery.deliveredAt,stamp);
});

test('fashion panel is propagated and remains pinned on resume',async()=>{
 const {jobs,c,calls}=await fixture();c.preferences.adMode='fashion';c.preferences.durationSec=8;c.videoGenerationEnabled=false;const uploaded={...args,url:undefined,images:['/readonly/product.png']};
 await jobs.start(uploaded);await wait(jobs);let result=await jobs.status({jobId:args.requestId});
 assert.equal(result.input.adMode,'fashion');assert.equal(result.input.subtitles,false);assert.equal(result.input.durationSec,8);
 c.preferences.adMode='commerce';c.preferences.durationSec=30;c.videoGenerationEnabled=true;
 await jobs.resume({jobId:args.requestId});await wait(jobs);result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'done');
 assert.ok(!calls.some(x=>['gate','compose'].includes(x.name)));assert.equal(result.input.adMode,'fashion');
});

test('translation → verified refinement → plan → video uses selected settings and refined paths',async()=>{
 const {jobs,c,calls,engine}=await fixture({translate:true});c.preferences={adMode:'fashion',language:'ko-KR',presenterGender:'male',durationSec:8,voice:'低沉男声',requirements:'街头石墙',subtitles:false,generationMode:'generate'};
 c.imageRefinement={enabled:true,model:'any-editor',baseUrl:'https://edit.example',apiKey:'fixture'};
 engine.refine=async(...args)=>{calls.push({name:'refine',args});return {...args[2],path:'/verified-reference.png',qualityVerified:true};};
 await jobs.start({...args,url:undefined,images:['/readonly/product.png']});await wait(jobs);const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'done');
 const names=calls.map(x=>x.name);assert.ok(names.indexOf('translate')<names.indexOf('refine'));assert.ok(names.indexOf('refine')<names.indexOf('plan'));assert.ok(names.indexOf('plan')<names.indexOf('submit'));
 assert.equal(calls.find(x=>x.name==='translate').args[2],'ko-KR');
 for(const name of ['refine','plan','submit']){const job=calls.find(x=>x.name===name).args[1];assert.equal(job.input.presenterGender,'male');assert.equal(job.input.language,'ko-KR');assert.equal(job.input.voice,'低沉男声');assert.equal(job.input.durationSec,8);}
 assert.equal(calls.find(x=>x.name==='submit').args[1].images[0].path,'/verified-reference.png');
});
test('failed refinement blocks all planning and video submission and redacts image credentials',async()=>{
 const {jobs,c,calls,engine}=await fixture();c.imageRefinement={enabled:true,model:'editor',baseUrl:'https://edit.example',apiKey:'edit-secret'};
 engine.refine=async()=>{throw new Error('rejected edit-secret');};await jobs.start(args);await wait(jobs);
 const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'failed');assert.ok(!result.error.includes('edit-secret'));assert.ok(!calls.some(x=>['plan','submit'].includes(x.name)));
 await assert.rejects(jobs.resume({jobId:args.requestId}),/脚本未完成/);
});

test('old prepared jobs cannot bypass the new reference quality gate on resume',async()=>{
 const {jobs,c,calls}=await fixture();c.videoGenerationEnabled=false;await jobs.start(args);await wait(jobs);
 c.videoGenerationEnabled=true;c.imageRefinement={enabled:true};await jobs.resume({jobId:args.requestId});await wait(jobs);
 const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'failed');assert.match(result.error,/尚未精修审核/);assert.ok(!calls.some(x=>x.name==='submit'));
});
test('additional face sheet remains ordered after original product references',async()=>{
 const {jobs,c,calls,engine}=await fixture();c.imageRefinement={enabled:true,model:'editor',baseUrl:'https://edit.example',apiKey:'fixture'};
 engine.ingest=async()=>({product:{title:'Dress'},images:[{id:1,path:'/model.png'},{id:2,path:'/product.png'}]});
 engine.refine=async(_c,_j,image)=>({...image,qualityVerified:true,...(image.id===1?{referenceRole:'presenter-turnaround',additionalReferences:[{id:3,path:'/face.png',referenceRole:'presenter-face',qualityVerified:true}]}:{referenceRole:'product'})});
 await jobs.start({...args,presenterReferenceId:1,productReferenceId:2});await wait(jobs);
 assert.equal((await jobs.status({jobId:args.requestId})).status,'done');
 const images=calls.find(x=>x.name==='plan').args[1].images;assert.deepEqual(images.map(x=>x.id),[1,2,3]);assert.deepEqual(images.map(x=>x.referenceRole),['presenter-turnaround','product','presenter-face']);
});
test('variable reference preparation preserves request identity and rebinds effective references',async()=>{
 const {jobs,c,calls,engine}=await fixture();c.imageRefinement={enabled:true,model:'editor',baseUrl:'https://edit.example',apiKey:'fixture'};
 engine.prepareReferences=async(_c,_job,_signal,persist)=>{await persist();return [1,2].map(id=>({id,referenceRole:id===1?'presenter-product':'product-detail',path:`/reference-${id}.png`,qualityVerified:true,referenceAction:id===2||id===3?'kept':'edit'}));};
 const request={...args,presenterReferenceId:1,approvedProductReferenceIds:[1]};await jobs.start(request);await wait(jobs);await jobs.start(request);
 const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'done');assert.equal(result.input.presenterReferenceId,1);assert.equal(result.preparedReferenceBindings.presenterReferenceId,1);assert.deepEqual(result.input.approvedProductReferenceIds,[1]);assert.equal(calls.filter(x=>x.name==='submit').length,1);
});
test('one rejected reference prevents planning and video submission for the entire set',async()=>{
 const {jobs,c,calls,engine}=await fixture();c.imageRefinement={enabled:true,model:'editor',baseUrl:'https://edit.example',apiKey:'fixture'};
 engine.prepareReferences=async()=>[1,2,3,4,5].map(id=>({id,path:`/candidate-${id}.png`,qualityVerified:id!==5}));
 await jobs.start(args);await wait(jobs);const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'failed');assert.match(result.error,/参考素材/);assert.ok(!calls.some(x=>['plan','submit'].includes(x.name)));
});

test('generation without dialogue delivers the native original even when subtitles are configured',async()=>{
 const {jobs,c,engine,calls}=await fixture();c.preferences.subtitles=true;
 engine.gate=engine.compose=async()=>{throw new Error('automatic postprocessing must not run');};
 let published; jobs.publishFile=async path=>{published=path;return {name:'original.mp4'};};
 await jobs.start(args);await wait(jobs);const result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'done');assert.equal(result.stage,'finished');assert.equal(result.input.subtitles,true);
 assert.equal(result.videoPath,result.nativeVideoPath);assert.equal(published,result.nativeVideoPath);assert.equal(result.quality,undefined);
 assert.equal(calls.filter(x=>x.name==='saveVideo').length,1);
});
test('subtitle choice burns subtitles and delivers the composed file',async()=>{
 const {jobs,c,engine,calls}=await fixture();c.preferences.subtitles=true;
 engine.plan=async()=>({plan:{scenes:[{start:0,end:15,dialogue:'hello world',action:'hold',framing:'medium',presenterVisible:true,mouthVisible:true}]},images:[{id:1,path:'/p.png'}],prompt:'p',planPath:'/p.json',promptPath:'/p.txt'});
 const final=join(c.jobsDir,'final.mp4');
 engine.compose=async()=>{calls.push({name:'compose'});return final;};
 engine.gate=async()=>({status:'pass'});
 let published;jobs.publishFile=async path=>{published=path;return {name:'final.mp4'};};
 await jobs.start(args);await wait(jobs);const result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'done');assert.equal(result.subtitlesBurned,true);
 assert.equal(result.videoPath,final);assert.equal(result.nativeVideoPath,join(c.jobsDir,'native.mp4'));
 assert.equal(published,final);assert.equal(calls.filter(x=>x.name==='compose').length,1);
 assert.equal(result.quality.status,'pass');
});

test('panel videoResolution overrides runtime video options',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'resolution-'));const path=join(dir,'env');
 await writeFile(path,['XCODER_BASE_URL=https://api.example/v1','XCODER_MODEL=m','XCODER_API_KEY=k','CLIPFORGE_VIDEO_BASE_URL=https://video.example/v1','CLIPFORGE_VIDEO_MODEL=wan3.0-video-prime','CLIPFORGE_VIDEO_API_KEY=v','CLIPFORGE_VIDEO_OPTIONS={"resolution":"720P"}'].join('\n'));
 const c=await resolveConfig({videoResolution:'1080P'},{CLIPFORGE_ENV_FILE:path});
 assert.equal(c.preferences.videoResolution,'1080P');assert.equal(c.video.options.resolution,'1080P');
});

test('failed download resumes existing task and delivers without postprocessing',async()=>{
 const {jobs,calls,clearFailure}=await fixture({failure:'saveVideo'});
 await jobs.start(args);await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).status,'failed');
 clearFailure();await jobs.resume({jobId:args.requestId});await wait(jobs);
 const result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'done');assert.equal(result.videoPath,result.nativeVideoPath);
 assert.equal(calls.filter(x=>x.name==='submit').length,1);assert.ok(!calls.some(x=>['gate','compose'].includes(x.name)));
});

test('off skips reference preparation and missing image credentials do not block delivery',async()=>{
 const {jobs,c,engine,calls}=await fixture();c.referenceSetMode='off';c.imageRefinement={enabled:false};
 engine.prepareReferences=async()=>{throw new Error('must not run');};
 await jobs.start(args);await wait(jobs);const job=await jobs.status({jobId:args.requestId});assert.equal(job.status,'done');assert.equal(calls.find(x=>x.name==='submit').args[1].images[0].path,'/product.png');
});
test('assessment failure preserves completed material and uses uncovered originals',async()=>{
 const {jobs,c,engine,calls}=await fixture();c.referenceFailurePolicy='fallback';c.imageRefinement={enabled:true};
 engine.ingest=async()=>({product:{},images:[{id:1,path:'/one.png'},{id:2,path:'/two.png'}]});
 engine.prepareReferences=async(_c,job)=>{job.referenceOutputs=[{id:1,path:'/enhanced.png',sourceIds:[1],qualityVerified:true,referenceRole:'product-detail'}];throw new Error('fetch failed');};
 await jobs.start(args);await wait(jobs);const job=await jobs.status({jobId:args.requestId});assert.equal(job.status,'done');assert.deepEqual(job.images.map(x=>x.path),['/enhanced.png','/two.png']);assert.equal(job.images[1].qualityVerified,false);assert.equal(job.warnings.length,1);assert.equal(job.usageReport.cost,null);assert.equal(calls.filter(x=>x.name==='submit').length,1);
});
test('failed planning resumes without repeating image enhancement',async()=>{
 const {jobs,c,engine,clearFailure,calls}=await fixture({failure:'plan'});c.referenceFailurePolicy='fallback';c.imageRefinement={enabled:true};let edits=0;
 engine.prepareReferences=async(_c,job)=>{if(!job.referenceOutputs){edits++;job.referenceOutputs=[{id:1,path:'/ready.png',qualityVerified:true,referenceRole:'product-detail'}];}return job.referenceOutputs;};
 await jobs.start(args);await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).status,'failed');clearFailure();await jobs.resume({jobId:args.requestId});await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).status,'done');assert.equal(edits,1);assert.equal(calls.filter(x=>x.name==='submit').length,1);
});
test('auto translation failure falls back but required translation remains blocking',async()=>{
 for(const mode of ['auto','required']){const {jobs,c,engine}=await fixture({translate:true});c.referenceFailurePolicy='fallback';c.preferences.imageTranslationMode=mode;engine.translate=async()=>{throw new Error('translation unavailable');};
 await jobs.start(args);await wait(jobs);const job=await jobs.status({jobId:args.requestId});assert.equal(job.status,mode==='auto'?'done':'failed');if(mode==='auto')assert.equal(job.images[0].path,'/product.png');}
});
test('on never falls back after editor failure but accepts assessed originals without editing',async()=>{
 for(const failure of [true,false]){const {jobs,c,engine,calls}=await fixture();c.referenceSetMode='on';c.referenceFailurePolicy='fallback';c.imageRefinement={enabled:true,model:'configured-editor',baseUrl:'https://edit.example',apiKey:'fixture'};
 engine.prepareReferences=async()=>{if(failure)throw new Error('editor unavailable');return [{id:1,path:'/original.png',referenceRole:'product-detail',referenceAction:'kept',qualityVerified:true}];};
 await jobs.start(args);await wait(jobs);const job=await jobs.status({jobId:args.requestId});assert.equal(job.status,failure?'failed':'done');assert.equal(calls.some(x=>x.name==='submit'),!failure);if(!failure)assert.equal(calls.find(x=>x.name==='submit').args[1].images[0].path,'/original.png');}
});
test('link-only commerce and fashion always assess scraped references; uploaded images keep the configured mode',async()=>{
 const variants=[{mode:'commerce',ref:'off',images:false,expect:true,prepared:true},{mode:'fashion',ref:'on',images:false,expect:true,prepared:true},{mode:'commerce',ref:'off',images:true,expect:false,prepared:false},{mode:'commerce',ref:'on',images:true,expect:false,prepared:true}];
 for(const v of variants){const {jobs,c,engine,calls}=await fixture();c.referenceSetMode=v.ref;c.imageRefinement={enabled:v.ref==='on',model:'editor',baseUrl:'https://edit.example',apiKey:'fixture'};engine.ingest=async()=>({product:{title:'商品'},images:[{id:1,path:'/product.png'}]});
  let prepared=0;engine.prepareReferences=async(cfg,job)=>{prepared++;assert.equal(cfg.referenceSetMode,'on');if(v.expect)assert.equal(cfg.referenceFailurePolicy,'strict');assert.equal(cfg.imageRefinement.enabled,true);if(v.expect)assert.equal(job.referenceMode,'link_auto_assess');assert.equal(cfg.imageRefinement.model,'editor');return [{id:1,referenceRole:'presenter-product',path:'/reference.png',qualityVerified:true,referenceAction:'edit',refinementModel:'editor'}];};
  const request={...args,adMode:v.mode,...(v.images?{url:undefined,images:['/product.png']}:{})};
  await jobs.start(request);await wait(jobs);const job=await jobs.status({jobId:args.requestId});assert.equal(Boolean(job.referenceAutoAssess),v.expect);assert.equal(prepared,v.prepared?1:0);assert.equal(job.status,'done',JSON.stringify({v,error:job.error}));}
});

test('replicate pipeline builds and delivers without any video model call',async()=>{
 const {jobs,c,calls,engine}=await fixture();
 c.preferences.adMode='replicate';c.preferences.replicateTemplateId='motion-tpl-1';c.preferences.durationSec=30;
 c.openmotion={dir:'/openmotion',browser:'',url:'http://localhost:4173'};
 engine.replicate=async(c2,job)=>{calls.push({name:'replicate',args:[c2,job]});return {videoPath:'/tmp/replicate-test.mp4',exportJob:{verification:{sha256:'abc',checks:[]}},qualityReport:{status:'delivered_with_issues',path:'/tmp/quality-report.json',issues:[{check:'dialogue',details:['台词含混']}]}};};
 await jobs.start(args);await wait(jobs);const result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'done');assert.ok(result.artifact);
 assert.ok(calls.some(x=>x.name==='replicate'));
 assert.ok(!calls.some(x=>['plan','submit','poll','saveVideo','gate','compileWan3Prompt'].includes(x.name)));
 assert.equal(result.openmotionExport.sha256,'abc');
 assert.equal(result.stage,'finished_with_issues');assert.equal(result.qualityReport.issues[0].check,'dialogue');assert.match(result.next,/已交付/);
 const job=calls.find(x=>x.name==='replicate').args[1];assert.equal(job.input.replicateTemplateId,'motion-tpl-1');
});
test('replicate dry run prepares then resume exports exactly once',async()=>{
 const {jobs,c,calls,engine}=await fixture();
 c.preferences.adMode='replicate';c.preferences.replicateReferenceVideo='https://video.example/viral.mp4';
 c.openmotion={dir:'/openmotion',browser:'',url:'http://localhost:4173'};
 engine.replicate=async(c2,job)=>{calls.push({name:'replicate',args:[c2,job]});return job.openmotionProjectId?{videoPath:'/tmp/replicate-test.mp4',exportJob:{}}:{videoPath:null,prepared:true};};
 await jobs.start({...args,dryRun:true});await wait(jobs);let result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'prepared');assert.ok(!result.artifact);
 engine.replicate=async(c2,job)=>{job.openmotionProjectId='om-proj-1';calls.push({name:'replicate',args:[c2,job]});return {videoPath:null,prepared:true};};
 await jobs.resume({jobId:args.requestId});await wait(jobs);
 engine.replicate=async(c2,job)=>{calls.push({name:'replicate',args:[c2,job]});return {videoPath:'/tmp/replicate-test.mp4',exportJob:{}};};
 await jobs.resume({jobId:args.requestId});await wait(jobs);
 result=await jobs.status({jobId:args.requestId});assert.equal(result.status,'done');assert.ok(result.artifact);
 assert.equal(calls.filter(x=>x.name==='replicate').length,3);
});
test('replicate without template or link is rejected before any call',async()=>{
 const {jobs,c,calls}=await fixture();
 c.preferences.adMode='replicate';c.openmotion={dir:'/openmotion',browser:'',url:''};
 await assert.rejects(jobs.start(args),/模板库|爆款视频链接/);assert.equal(calls.length,0);
});
test('replicate duration accepts up to 120 seconds only for replicate',async()=>{
 const {jobs}=await fixture();
 const rep={...args,adMode:'replicate',replicateTemplateId:'motion-tpl-1',durationSec:120};
 await jobs.start(rep);await wait(jobs);assert.equal((await jobs.status({jobId:args.requestId})).input.durationSec,120);
 const other={...args,adMode:'fashion',durationSec:120};
 await assert.rejects(jobs.start(other),/时长/);
});

test('复刻入口默认 motion（规则24：不继承原片动作链）、角色图1商品图2、无字幕；非法模式拒绝',async()=>{
 const {jobs,engine}=await fixture();
 engine.replicate=async()=>({prepared:true});
 await jobs.start({requestId:'replica-defaults',adMode:'replicate',images:['/character.png','/product.png'],replicateReferenceVideo:'/reference.mp4'});await wait(jobs);
 const job=await jobs.status({jobId:'replica-defaults'});
 assert.equal(job.input.replicateMode,'motion');assert.equal(job.input.presenterReferenceId,1);assert.equal(job.input.productReferenceId,2);assert.equal(job.input.subtitles,false);assert.equal(job.input.presenter,'');
 await assert.rejects(jobs.start({requestId:'replica-bad-mode',adMode:'replicate',images:['/character.png','/product.png'],replicateReferenceVideo:'/reference.mp4',replicateMode:'bogus'}),/Invalid replicateMode/);
});
test('复刻两步（与 V1 一致）：未给手写场景→needsScene 就绪态并返回目检帧；手写场景/台词/自定边界逐字透传',async()=>{
 const {jobs,engine}=await fixture();let seen=null;
 engine.replicate=async(c2,job)=>{seen=job.input;return job.input.replicateScene?{prepared:true}:{prepared:true,needsScene:true,refCheckFrames:[{t:1.2,path:'/tmp/f1.jpg'}],next:'请目检后手写 replicateScene'};};
 await jobs.start({requestId:'replica-inspect',adMode:'replicate',images:['/character.png','/product.png'],replicateReferenceVideo:'/reference.mp4'});await wait(jobs);
 const first=await jobs.status({jobId:'replica-inspect'});
 assert.equal(first.status,'prepared');assert.equal(first.stage,'ready_for_scene');assert.equal(first.replicateRefCheck.frames[0].path,'/tmp/f1.jpg');assert.equal(first.next,'请目检后手写 replicateScene');
 const scene='{"environment":"warm kitchen","actions":["a","b"],"framings":["f1","f2"]}',script='["第一句","第二句"]';
 await jobs.start({requestId:'replica-written',adMode:'replicate',images:['/character.png','/product.png'],replicateReferenceVideo:'/reference.mp4',replicateScene:scene,replicateScript:script,replicateBounds:[0,3,6]});await wait(jobs);
 assert.deepEqual(seen,{...seen,replicateScene:scene,replicateScript:script,replicateBounds:[0,3,6],replicateMode:'motion'});
 assert.equal((await jobs.status({jobId:'replica-written'})).stage,'ready_for_video');
 await assert.rejects(jobs.start({requestId:'replica-bad-scene',adMode:'replicate',images:['/character.png','/product.png'],replicateReferenceVideo:'/reference.mp4',replicateScene:{environment:'x'}}),/Invalid replicateScene/);
});

test('panel refinement toggle and retry count map to image refinement',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'refine-map-'));const path=join(dir,'env');
 await writeFile(path,['XCODER_BASE_URL=https://api.example/v1','XCODER_MODEL=m','XCODER_API_KEY=k','CLIPFORGE_VIDEO_BASE_URL=https://video.example/v1','CLIPFORGE_VIDEO_MODEL=wan3.0-video-prime','CLIPFORGE_VIDEO_API_KEY=v'].join('\n'));
 const on=await resolveConfig({referenceSetMode:'on',referenceReviewRetries:3},{CLIPFORGE_ENV_FILE:path});
 assert.equal(on.imageRefinement.enabled,true);assert.equal(on.imageRefinement.reviewRetries,3);
 const off=await resolveConfig({referenceSetMode:'off',referenceReviewRetries:3},{CLIPFORGE_ENV_FILE:path});
 assert.equal(off.imageRefinement.enabled,false);
});

test('required image translation fails when the service is missing; auto stays off',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'translate-map-'));const path=join(dir,'env');
 await writeFile(path,['XCODER_BASE_URL=https://api.example/v1','XCODER_MODEL=m','XCODER_API_KEY=k','CLIPFORGE_VIDEO_BASE_URL=https://video.example/v1','CLIPFORGE_VIDEO_MODEL=wan3.0-video-prime','CLIPFORGE_VIDEO_API_KEY=v'].join('\n'));
 await assert.rejects(resolveConfig({imageTranslationMode:'required'},{CLIPFORGE_ENV_FILE:path}),/翻译配置不完整/);
 const auto=await resolveConfig({imageTranslationMode:'auto'},{CLIPFORGE_ENV_FILE:path});
 assert.equal(auto.imageTranslation.enabled,false);
});


test('replicate submit honors the panel video resolution',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'replicate-resolution-'));const png=join(dir,'p.png');
 await writeFile(png,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4GQAAAAASUVORK5CYII=','base64'));
 let captured;const engine=new NativeEngine({fetchImpl:async(_url,init)=>{captured=JSON.parse(init.body);return Response.json({output:{task_id:'t'}});}});
 const c={jobsDir:dir,referenceSetMode:'off',imageRefinement:{enabled:false},preferences:{videoResolution:'1080P'},videoGenerationEnabled:true,video:{provider:'alibaba',model:'wan3.0-video-prime',baseUrl:'https://video.example/v1',endpoint:'/services/aigc/video-generation/video-synthesis',apiKey:'k',options:{}}};
 const job={jobId:'r',images:[{id:1,path:png}],nativePrompt:'p',input:{adMode:'replicate',durationSec:15,aspectRatio:'9:16'}};
 await engine.submit(c,job);
 assert.equal(captured.parameters.resolution,'1080P');
});

test('reference refinement defaults off when no profile switch is saved',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'refine-default-'));const path=join(dir,'env');
 await writeFile(path,['XCODER_BASE_URL=https://api.example/v1','XCODER_MODEL=m','XCODER_API_KEY=k','CLIPFORGE_VIDEO_BASE_URL=https://video.example/v1','CLIPFORGE_VIDEO_MODEL=wan3.0-video-prime','CLIPFORGE_VIDEO_API_KEY=v'].join('\n'));
 const c=await resolveConfig({}, {CLIPFORGE_ENV_FILE:path});
 assert.equal(c.referenceSetMode,'off');assert.equal(c.imageRefinement.enabled,false);
});

test('paid video submission pauses for explicit approval and resumes with the matching id',async()=>{
 const {jobs,c,engine,calls}=await fixture();
 const native=new NativeEngine();let submitted=0;
 engine.submit=async(cc,job)=>{submitted++;await native.approvePaidCall(cc,{key:'video:approval-test',kind:'video',model:cc.video.model,purpose:'fixture video',requests:1,billedSeconds:15});return 'wan-task-approved';};
 await jobs.start(args);await wait(jobs);
 let status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'awaiting_approval');assert.equal(status.pendingApproval.kind,'video');assert.equal(status.pendingApproval.requests,1);assert.ok(status.pendingApproval.id);
 // 等待付费确认的那一步没有执行：记为 awaiting_approval，不得记成失败或完成（侧边栏据此显示「待确认后执行」）。
 assert.equal(status.operations.at(-1).stage,'native_ugc_video_submit');assert.equal(status.operations.at(-1).status,'awaiting_approval');
 assert.equal(submitted,1);
 await assert.rejects(jobs.resume({jobId:args.requestId}),/approvalId/);
 await jobs.resume({jobId:args.requestId,approvalId:status.pendingApproval.id});await wait(jobs);
 status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'done');assert.equal(status.videoTaskId,'wan-task-approved');assert.equal(status.pendingApproval,undefined);
});

test('cancelling an active job aborts the running stage and releases the lock',async()=>{
 const {jobs,c,engine}=await fixture();
 const seen={poll:false};
 engine.poll=async(_c,_id,signal)=>new Promise((_resolve,reject)=>{seen.poll=true;signal.addEventListener('abort',()=>{const error=new Error('aborted');error.name='AbortError';reject(error);},{once:true});});
 await jobs.start(args);
 for(let i=0;i<100&&!seen.poll;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(seen.poll,true);
 const cancelled=await jobs.cancel({jobId:args.requestId});
 assert.equal(cancelled.status,'cancelled');
 await wait(jobs);
 const status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'cancelled');
 await assert.rejects(readFile(join(c.jobsDir,args.requestId+'.run.lock')),/ENOENT/);
});

test('content check failure still delivers but marks finished_with_issues',async()=>{
 const {jobs,engine}=await fixture();
 engine.inspectContent=async()=>({status:'issues',checks:{onePerson:true,presenterIdentityMatches:false,productMatches:true},required:['onePerson','presenterIdentityMatches','productMatches'],issues:['成片内容检查未通过：presenterIdentityMatches'],description:'different person'});
 await jobs.start(args);await wait(jobs);
 const status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'done');assert.equal(status.stage,'finished_with_issues');assert.ok(status.artifact);
 assert.equal(status.contentCheck.status,'issues');assert.match(status.qualityReport.issues.join(';'),/presenterIdentityMatches/);
});

test('doctor exposes plugin version and host restart guidance',async()=>{
 const {jobs}=await fixture();
 const status=await jobs.doctor();
 assert.equal(typeof status.pluginVersion,'string');assert.ok(status.pluginVersion.length);
 assert.equal(typeof status.hostRestartRequired,'boolean');assert.equal(typeof status.hostRestartNote,'string');
});

test('reference image refinement pauses for approval and resumes without a false duplicate-charge block',async()=>{
 const {jobs,c,engine,calls}=await fixture();
 const native=new NativeEngine();
 c.referenceSetMode='off';c.referenceFailurePolicy='fallback';c.imageRefinement={enabled:true,model:'editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture'};
 engine.approvePaidCall=NativeEngine.prototype.approvePaidCall.bind(native);
 engine.refine=async(_c,_j,image)=>{calls.push({name:'refine',args:[_c,_j,image]});return {...image,path:'/refined.png',qualityVerified:true};};
 await jobs.start(args);await wait(jobs);
 let status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'awaiting_approval');assert.equal(status.pendingApproval.kind,'image_edit');assert.equal(status.pendingApproval.requests,1);
 await assert.rejects(jobs.resume({jobId:args.requestId}),/approvalId/);
 await jobs.resume({jobId:args.requestId,approvalId:status.pendingApproval.id});await wait(jobs);
 status=await jobs.status({jobId:args.requestId});
 assert.equal(status.status,'done');assert.equal(calls.filter(x=>x.name==='refine').length,1);
});

test('jobs.list projects receipts newest-first, skips unrelated or corrupt files and reports interrupted runs',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'commerce-list-'));
 const stamp=age=>new Date(Date.now()-age).toISOString();const receipt=(id,job,age)=>writeFile(join(dir,id+'.json'),JSON.stringify({jobId:id,createdAt:stamp(age+60000),updatedAt:stamp(age),...job}),{mode:0o600});
 await receipt('job-done-0001',{status:'done',stage:'finished_with_issues',input:{adMode:'replicate',language:'en-US',durationSec:47,productName:'Fable'},modelCalls:[{},{}],nativeVideoPath:'/x/y.mp4',videoModel:'wan3.0-video-prime',qualityReport:{issues:[{severity:'low'}]}},5000);
 await receipt('job-failed-002',{status:'failed',stage:'replicate_video',input:{adMode:'replicate',url:'https://shop.example/other'},error:'replicate_video: upstream HTTP 502'},1000);
 await receipt('job-running-03',{status:'running',stage:'plan',input:{url:'https://shop.example/p',adMode:'commerce'}},2000);
 await writeFile(join(dir,'notes.txt'),'{}');await writeFile(join(dir,'short.json'),JSON.stringify({jobId:'short',status:'done'}));
 await writeFile(join(dir,'corrupt-file.json'),'{not json');await writeFile(join(dir,'no-id-file.json'),JSON.stringify({status:'done'}));
 const jobs=new CommerceJobs(async()=>({jobsDir:dir}));
 const seen=await jobs.list();
 assert.deepEqual(seen.jobs.map(job=>job.jobId),['job-failed-002','job-running-03','job-done-0001']);
 assert.deepEqual(seen.jobs.map(job=>job.status),['failed','interrupted','done']);
 const done=seen.jobs[2];
 assert.equal(done.delivered,true);assert.equal(done.qualityStage,'finished_with_issues');assert.equal(done.qualityIssues,1);
 assert.equal(done.title,'Fable');assert.equal(done.usage.modelCalls,2);assert.equal(done.usage.videoSubmissions,1);assert.equal(done.videoModel,'wan3.0-video-prime');
 const failed=seen.jobs[0];assert.equal(failed.delivered,false);assert.equal(failed.qualityStage,'');assert.equal(failed.qualityIssues,0);assert.equal(failed.title,'shop.example');assert.equal(failed.videoModel,'');
 assert.equal(seen.total,3);assert.equal(seen.truncated,false);
 for(const forbidden of ['nativeVideoPath','"input"','"modelCalls":[','/x/y.mp4','shop.example/other'])assert.ok(!JSON.stringify(seen).includes(forbidden),forbidden);
 const capped=await jobs.list({limit:2});assert.equal(capped.jobs.length,2);assert.equal(capped.truncated,true);assert.equal(capped.total,3);
 jobs.active.set('job-running-03',Promise.resolve());
 assert.equal((await jobs.list()).jobs.find(job=>job.jobId==='job-running-03').status,'running');
 const empty=await new CommerceJobs(async()=>({jobsDir:join(dir,'missing')})).list();
 assert.deepEqual(empty,{jobs:[],total:0,truncated:false});
 const prior=process.env.CLIPFORGE_JOBS_DIR;process.env.CLIPFORGE_JOBS_DIR=dir;
 try{assert.deepEqual(await new CommerceJobs(async()=>{throw new Error('config down');}).list(),seen);}finally{prior===undefined?delete process.env.CLIPFORGE_JOBS_DIR:process.env.CLIPFORGE_JOBS_DIR=prior;}
});

test('job detail exposes prompts, scenes, approval facts and thumbnails to the sidebar without local paths or approval keys',async()=>{
 const {jobs,engine}=await fixture();engine.visionImage=async path=>'data:image/jpeg;base64,'+path.split('/').pop();
 await jobs.start(args);await wait(jobs);
 const detail=await jobs.detail({jobId:args.requestId});
 assert.equal(detail.status,'done');assert.equal(detail.prompts.source,'wan3-pe');assert.equal(detail.prompts.final,'[Core Task]\noptimized five-section request');assert.equal(detail.prompts.native,'native voice prompt');
 assert.equal(detail.promptGate.source,'wan3-pe');assert.deepEqual(detail.plan.scenes,[]);assert.equal(detail.product.title,'商品');
 assert.equal(detail.video.model,'wan3.0-video-prime');assert.equal(detail.video.taskId,'wan-task-123');assert.ok(detail.video.submittedAt);assert.equal(detail.video.submissionUncertain,false);
 assert.equal(detail.quality.status,null);assert.equal(detail.quality.issues.length,0);assert.equal(detail.delivery.qualityStage,'finished');assert.equal(detail.delivery.artifact.name,'ad.mp4');
 assert.ok(detail.images.some(image=>image.url==='data:image/jpeg;base64,product.png'));
 for(const forbidden of ['/product.png','/translated.png','/plan.json','/prompt.txt','native.mp4','video-key','test-key'])assert.ok(!JSON.stringify(detail).includes(forbidden),forbidden);
 await assert.rejects(jobs.detail({jobId:'../etc'}),/jobId/);
});

test('the job detail route answers the Harness rpc envelope and rejects foreign methods and bad ids',async()=>{
 const {JOB_DETAIL_ROUTE,JOBS_ROUTE,jobsFeedResponse,jobDetailResponse}=await import('../index.mjs');
 assert.equal(JOB_DETAIL_ROUTE.path,'/api/clipforge-commerce/job');assert.equal(JOBS_ROUTE.path,'/api/clipforge-commerce/jobs');
 const request=(method,payload,rpcId='rpc-7')=>({json:async()=>({type:'client-request',rpcId,method,payload})});
 const body=async response=>response.json();
 let seen;const response=await jobDetailResponse(request('clipforge-commerce/job',{jobId:'job-1'}),async payload=>{seen=payload;return {status:'running'};});
 assert.deepEqual(seen,{jobId:'job-1'});
 assert.deepEqual(await body(response),{type:'server-response',rpcId:'rpc-7',result:{ok:true,value:{status:'running'}}});
 const payloadMissing=await jobDetailResponse(request('clipforge-commerce/job',null),async payload=>payload);assert.deepEqual((await body(payloadMissing)).result.value,{jobId:''});
 const wrong=await body(await jobDetailResponse(request('clipforge-commerce/jobs',{}),async()=>({})));assert.equal(wrong.result.error.code,'gateway/bad-request');
 const broken=await body(await jobDetailResponse(request('clipforge-commerce/job',{jobId:'x'}),async()=>{throw new Error('任务不存在');}));
 assert.equal(broken.result.ok,false);assert.equal(broken.result.error.message,'任务不存在');
 const feed=await jobsFeedResponse(request('clipforge-commerce/jobs',null,'rpc-9'),async()=>({jobs:[],total:0,truncated:false}));
 assert.deepEqual(await body(feed),{type:'server-response',rpcId:'rpc-9',result:{ok:true,value:{jobs:[],total:0,truncated:false}}});
});

test('the task feed carries per-stage operations and the pending fee card, never the approval key',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'commerce-summary-'));const stamp=new Date().toISOString();
 await writeFile(join(dir,'job-appr.json'),JSON.stringify({jobId:'job-appr',status:'awaiting_approval',stage:'refine_reference_2_of_3',createdAt:stamp,updatedAt:stamp,input:{adMode:'commerce',productName:'保温杯'},operations:[{stage:'ingest',status:'completed',startedAt:stamp,finishedAt:stamp},{stage:'refine_reference_2_of_3',status:'awaiting_approval',startedAt:stamp}],pendingApproval:{id:'approval-77',key:'image-edit:secret',kind:'image_edit',model:'editor-x',purpose:'精修参考图',requests:2,billedSeconds:null,estimatedCost:0.4},approvalState:{remaining:1}}),{mode:0o600});
 const [job]= (await new CommerceJobs(async()=>({jobsDir:dir})).list()).jobs;
 assert.equal(job.title,'保温杯');assert.equal(job.pendingApproval.id,'approval-77');assert.equal(job.pendingApproval.model,'editor-x');assert.equal(job.pendingApproval.requests,2);assert.equal(job.pendingApproval.estimatedCost,0.4);assert.equal(job.pendingApproval.billedSeconds,null);
 assert.equal(job.approvalRemaining,1);assert.deepEqual(job.operations.map(o=>o.stage),['ingest','refine_reference_2_of_3']);assert.equal(job.operations[1].status,'awaiting_approval');
 assert.ok(!JSON.stringify(job).includes('image-edit:secret'));assert.equal(job.pendingApproval.key,undefined);
});

test('口播 replicatePrompt：手写全文不调规划模型、不编译、不精修，原样提交并按镜头表烧字幕',async()=>{
 const {jobs,engine,calls}=await fixture();
 const real=new NativeEngine({runtime:async()=>({ffmpeg:'ffmpeg',ffprobe:'ffprobe'})});
 for(const name of ['writtenPlan','directory','json','readTextArg','readJsonArg'])engine[name]=real[name].bind(real);
 engine.ingest=async()=>({product:{title:'免洗洗发巾'},images:[{id:1,path:'/model.png'},{id:2,path:'/product.png'}]});
 const dir=fileURLToPath(new URL('fixtures/written-commerce/',import.meta.url));
 const input={...args,url:undefined,adMode:'commerce',images:['/readonly/model.png','/readonly/product.png'],language:'zh-CN',durationSec:15,presenterReferenceId:1,productReferenceId:2,subtitles:true,replicatePrompt:join(dir,'prompt.txt'),replicateScript:join(dir,'script.json'),replicateBounds:[0,3,6.2,9.4,12.2,15]};
 await jobs.start(input);await wait(jobs);const result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'done',result.error);
 const names=calls.map(x=>x.name);for(const name of ['plan','compileWan3Prompt','refine','prepareReferences'])assert.ok(!names.includes(name),name);
 const submitted=calls.find(x=>x.name==='submit').args[1];
 assert.equal(submitted.wan3Prompt,await readFile(join(dir,'prompt.txt'),'utf8'),'提交稿与手写全文逐字相同');
 assert.deepEqual(submitted.images.map(x=>x.id),[1,2],'原图直传，不精修');
 assert.deepEqual(submitted.plan.scenes.map(s=>s.dialogue),['头油了，又没时间洗？','免洗洗发巾，撕开就行。','抽出来抖开，不用水。','顺着发根擦一擦。','速干清爽，蓬松又香。']);
 assert.deepEqual(submitted.plan.scenes.map(s=>s.end),[3,6.2,9.4,12.2,15]);
 assert.equal(result.subtitlesBurned,true);assert.equal(result.promptGate.status,'passed');
});
test('口播 replicatePrompt：超长或缺 replicateScript 时停报且不提交',async()=>{
 const dir=fileURLToPath(new URL('fixtures/written-commerce/',import.meta.url));
 const input={...args,url:undefined,adMode:'commerce',images:['/readonly/model.png','/readonly/product.png'],language:'zh-CN',durationSec:15,presenterReferenceId:1,productReferenceId:2,replicatePrompt:join(dir,'prompt.txt'),replicateScript:join(dir,'script.json'),replicateBounds:[0,3,6.2,9.4,12.2,15]};
 const long=await mkdtemp(join(tmpdir(),'cf-written-commerce-'));
 await writeFile(join(long,'prompt.txt'),(await readFile(join(dir,'prompt.txt'),'utf8'))+'x'.repeat(1000));
 for(const [patch,expected] of [[{replicatePrompt:join(long,'prompt.txt')},/手写提示词 \d+ 字符超过上限 10000/],[{replicateScript:undefined},/replicatePrompt 模式须同时提供 replicateScript/],[{replicateBounds:[0,3,6.2,9.4,12.2,14]},/须等于成片时长 15s/]]){
  const {jobs,engine,calls}=await fixture();const real=new NativeEngine({runtime:async()=>({ffmpeg:'ffmpeg',ffprobe:'ffprobe'})});
  for(const name of ['writtenPlan','directory','json','readTextArg','readJsonArg'])engine[name]=real[name].bind(real);
  await jobs.start({...input,...patch});await wait(jobs);
  const result=await jobs.status({jobId:args.requestId});
  assert.equal(result.status,'failed');assert.match(result.error,expected);assert.ok(!calls.some(x=>['submit','plan','compileWan3Prompt'].includes(x.name)));
 }
});

test('口播 replicatePrompt dryRun：只过闸停在 prepared，resume 后才提交一次',async()=>{
 const {jobs,engine,calls}=await fixture();
 const real=new NativeEngine({runtime:async()=>({ffmpeg:'ffmpeg',ffprobe:'ffprobe'})});
 for(const name of ['writtenPlan','directory','json','readTextArg','readJsonArg'])engine[name]=real[name].bind(real);
 engine.ingest=async()=>({product:{title:'免洗洗发巾'},images:[{id:1,path:'/model.png'},{id:2,path:'/product.png'}]});
 const dir=fileURLToPath(new URL('fixtures/written-commerce/',import.meta.url));
 await jobs.start({...args,url:undefined,adMode:'commerce',images:['/readonly/model.png','/readonly/product.png'],language:'zh-CN',durationSec:15,presenterReferenceId:1,productReferenceId:2,dryRun:true,replicatePrompt:join(dir,'prompt.txt'),replicateScript:join(dir,'script.json'),replicateBounds:[0,3,6.2,9.4,12.2,15]});await wait(jobs);
 let result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'prepared');assert.equal(result.promptGate,undefined,'dryRun 不跑提交前闸、不提交');assert.ok(!calls.some(x=>x.name==='submit'),'dryRun 不得走到提交或付费审批');
 await jobs.resume({jobId:args.requestId});await wait(jobs);
 result=await jobs.status({jobId:args.requestId});
 assert.equal(result.status,'done',result.error);assert.equal(calls.filter(x=>x.name==='submit').length,1);
});

test('receipts live in a directory of their own Harness profile unless one is set explicitly',()=>{
 const installed='file:///root/.dsh/profiles/web/node_modules/.pnpm/dsh-clipforge-commerce@file+x/node_modules/dsh-clipforge-commerce/config.mjs';
 const web=jobsLocation({}, {CLIPFORGE_PROFILE:'headless'}, installed);
 assert.equal(web.jobsDir,join(homedir(),'.dsh','clipforge-jobs','web'));assert.equal(web.legacyJobsDir,join(homedir(),'.dsh','clipforge-jobs'),'the former shared directory is remembered for take-over');
 assert.equal(jobsLocation({}, {}, 'file:///src/deepseek-harness/config.mjs').jobsDir,join(homedir(),'.dsh','clipforge-jobs','web'),'a source checkout falls back to the web profile');
 assert.equal(jobsLocation({}, {CLIPFORGE_PROFILE:'headless'}, 'file:///src/deepseek-harness/config.mjs').jobsDir,join(homedir(),'.dsh','clipforge-jobs','headless'));
 assert.equal(jobsLocation({}, {CLIPFORGE_PROFILE:'../etc'}, 'file:///src/deepseek-harness/config.mjs').jobsDir,join(homedir(),'.dsh','clipforge-jobs','web'),'an unsafe profile name is not used as a path');
 for(const explicit of [{jobsDir:'/shared/jobs'},{CLIPFORGE_JOBS_DIR:'/shared/jobs'}])assert.deepEqual(jobsLocation({jobsDir:explicit.jobsDir},{CLIPFORGE_JOBS_DIR:explicit.CLIPFORGE_JOBS_DIR},installed),{jobsDir:'/shared/jobs'},'an explicit directory is shared as configured');
});

test('a profile takes over unowned legacy receipts but never those a live process holds',async()=>{
 const root=await mkdtemp(join(tmpdir(),'legacy-jobs-')),jobsDir=join(root,'web');
 const receipt=(id,status)=>({jobId:id,status,stage:'deliver_video',input:{productName:id},createdAt:'2026-12-01T00:00:00.000Z',updatedAt:'2026-12-01T00:00:01.000Z'});
 await writeFile(join(root,'old-done-01.json'),JSON.stringify(receipt('old-done-01','done')));
 await writeFile(join(root,'old-held-02.json'),JSON.stringify(receipt('old-held-02','running')));
 await writeFile(join(root,'old-held-02.run.lock'),JSON.stringify({pid:process.pid}));
 await writeFile(join(root,'notes.txt'),'not a receipt');
 const jobs=new CommerceJobs(async()=>({jobsDir,legacyJobsDir:root}));
 const seen=await jobs.list();
 assert.deepEqual(seen.jobs.map(job=>job.jobId),['old-done-01'],'only the idle legacy receipt is listed');
 assert.deepEqual((await readdir(root)).sort(),['notes.txt','old-held-02.json','old-held-02.run.lock','web'],'a receipt held by a live process stays where that process writes it');
 await jobs.list();
 assert.equal((await jobs.list()).total,1,'a second read moves nothing twice');
 const untouched=new CommerceJobs(async()=>({jobsDir:root}));
 await untouched.list();
 assert.equal((await readFile(join(root,'old-held-02.json'),'utf8')).length>0,true,'an explicitly shared directory is never reorganised');
});
