import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,access} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
const root=resolve(process.argv[2]);const mod=async name=>import(pathToFileURL(join(root,name)));
const {prepareNativeRuntime,assertNativeBinary,digest}=await mod('native-runtime.mjs');const {readTar}=await mod('native-archive.mjs');
const {NativeEngine,runMedia}=await mod('engine.mjs');assert.equal(typeof NativeEngine.prototype.compileWan3Prompt,'function','installed package must compile the wan3 five-section prompt without a model call');const {CommerceJobs}=await mod('jobs.mjs');
const manifest=JSON.parse(await readFile(join(root,'native-manifest.json')));assert.equal(Object.keys(manifest.targets).length,5);
// A repository install keeps no assets in the package; they are fetched and checked by prepareNativeRuntime below.
let packedAssets=true;try{await access(join(root,'native-assets'));}catch{packedAssets=false;}
for(const [key,target]of Object.entries(manifest.targets)){if(!packedAssets)continue;const archive=await readFile(join(root,'native-assets',target.archive.name));assert.equal(digest(archive),target.archive.sha256);const entries=readTar(gunzipSync(archive));assert.deepEqual([...entries.keys()].sort(),target.files.map(f=>f.path).sort());for(const f of target.files){const bytes=entries.get(f.path);assert.equal(digest(bytes),f.sha256);if(f.native)assertNativeBinary(bytes,target.platform,target.arch,f.path);assert.ok(!/sqlite/.test(f.path));}}
await assert.rejects(access(join(root,'backend')));assert.ok(!(await readFile(join(root,'engine.mjs'),'utf8')).includes('async review('));
const dir=await mkdtemp(join(tmpdir(),'clipforge-native-smoke-'));const runtime=await prepareNativeRuntime(root,join(dir,'cache'));
const input=join(dir,'product.png');await runtime.sharp({create:{width:1024,height:1536,channels:3,background:'#2a79ac'}}).png().toFile(input);
const video=join(dir,'fixture.mp4');await runMedia(runtime.ffmpeg,['-v','error','-y','-f','lavfi','-i','color=c=blue:s=90x160:r=10:d=15','-f','lavfi','-i','sine=frequency=440:duration=15','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',video]);
const videoBytes=await readFile(video);let llmCalls=0,submits=0,edits=0;
const plan={presenter:'Adult presenter',voice:'English',environment:'Home',productLocks:['Blue product'],scenes:[0,3,7,11].map((start,i)=>({start,end:[3,7,11,15][i],...(i?{transition:{type:'continuous',outgoing:'Product held at chest height',incoming:'Continue holding product at chest height'}}:{}),framing:'Close-up selfie with face and product',action:'Hold product naturally',dialogue:'Here is the product.',referenceIds:[1],presenterVisible:true,mouthVisible:true}))};
let submittedMedia;
const engine=new NativeEngine({runtime:async()=>runtime,pollMs:1,downloadImpl:async()=>new Response(videoBytes),fetchImpl:async(url,options)=>{
 if(url.endsWith('/image-edit-fixture')){edits++;assert.equal(JSON.parse(options.body).model,'configurable-image-editor');return Response.json({data:[{b64_json:(await readFile(input)).toString('base64')}]});}
 if(url.endsWith('/chat/completions')){
  llmCalls++;const request=JSON.parse(options.body),instruction=request.messages.map(m=>typeof m.content==='string'?m.content:m.content.filter(x=>x.type==='text').map(x=>x.text).join(' ')).join(' ');
  assert.equal(request.model,'Xcoder1.0');assert.equal(url,'https://api.xcodex.vip/v1/chat/completions');let data;
  if(instruction.includes('REFERENCE_SET_ASSESSMENT'))data={slots:['product-detail','presenter-product'].map((role,i)=>({role,action:i===0?'keep':'generate',sourceIds:[1],checks:{fitsRole:true,sameProduct:true,clearDetails:true},usage:{function:'Hold object',evidence:'Visible handheld object',environment:'Studio table',operation:'Hold in hand'},brief:'Blue product reference'}))};
  else if(instruction.includes('REFERENCE_SET_REVIEW'))data={checks:Object.fromEntries(['fitsRole','sameProduct','clearDetails','accurateStructure','textPreserved','samePersonAcrossViews','appropriateProductInteractionEveryView','naturalHands','presenterMatchesSettings','functionSupported','sceneAppropriate','correctOperation','naturalInteraction','samePresenter','noUnsupportedEffects','noAdvertisingOverlay'].map(k=>[k,true])),issues:[],description:'Blue product reference'};
  else if(instruction.includes('请逐句评审')){data={scores:[1,2,3,4].map(shot=>({shot,score:5})),summary:'fixture dialogue pass'};}
  else if(instruction.includes('编号为 ')){const ids=instruction.match(/编号为 ([\d,]+)/)[1].split(',').map(Number);data={images:ids.map(id=>({id,description:'Blue product',packagingText:[],advertisingText:[],uncertainText:[]}))};}
  else if(instruction.includes('成片内容一致性审核')){const keys=[...new Set([...instruction.slice(0,1200).matchAll(/"([A-Za-z]+)":(?:true|false)/g)].map(m=>m[1]))];data={checks:Object.fromEntries(keys.map(k=>[k,true])),issues:[],description:'fixture content check'};}
  else{assert.ok(instruction.includes('五条优化原则'));assert.ok(instruction.includes('inner_monologue'));data=plan;}
  return Response.json({choices:[{message:{content:JSON.stringify(data)}}]});
 }
 if(url.endsWith('/video-synthesis')){submits++;const request=JSON.parse(options.body);submittedMedia=request.input.media;assert.equal(submittedMedia.length,2);assert.equal(request.model,'future-compatible-video');assert.equal(request.parameters.audio,true);assert.equal('audioEnabled' in request.parameters,false);const meta=await runtime.sharp(Buffer.from(request.input.media[0].url.split(',')[1],'base64')).metadata();assert.equal(meta.width,1024);assert.equal(meta.height,1536);const prompt=JSON.parse(options.body).input.prompt;assert.match(prompt,/Shot 1 \(00:00-00:03\)/);for(const shot of prompt.split('\n').filter(x=>/^\d+\. Shot /.test(x))){assert.ok(shot.includes('Blue product'));assert.ok(shot.includes('Sound:'));assert.ok(!shot.includes('Voice:'));}assert.equal((prompt.match(/Voice: /g)||[]).length,1);assert.ok(prompt.includes('Audio: only the per-shot physical sounds'));return Response.json({output:{task_id:'fixture-task'}});}
 if(url.endsWith('/tasks/fixture-task'))return Response.json({output:{task_status:'SUCCEEDED',video_url:'https://example.com/video.mp4'}});
 throw new Error('Unexpected request');
}});
const c={jobsDir:join(dir,'jobs'),preferences:{language:'en-US',durationSec:15,generationMode:'generate',subtitles:false},llm:{model:'Xcoder1.0',baseUrl:'https://api.xcodex.vip/v1',apiKey:'fixture'},imageTranslation:{enabled:false},imageRefinement:{enabled:true,model:'configurable-image-editor',baseUrl:'https://image.example',endpoint:'/image-edit-fixture',protocol:'dashscope-multimodal',apiKey:'fixture',minSide:1024},videoGenerationEnabled:true,video:{provider:'alibaba',model:'future-compatible-video',baseUrl:'https://video.example/api/v1',apiKey:'fixture',options:{audioEnabled:true}}};
const jobs=new CommerceJobs(async()=>c,{engine,publishFile:async path=>({attachmentId:'fixture',name:'ad.mp4',bytes:(await readFile(path)).length})});
await jobs.start({images:[input],requestId:'native-smoke-123'});let result;
// 计费闸门：每次 pendingApproval 都视为用户已同意（夹具环境），逐次 resume 直到终态。
for(let i=0;i<10;i++){await Promise.all(jobs.active.values());result=await jobs.status({jobId:'native-smoke-123'});if(result.status==='awaiting_approval'&&result.pendingApproval){await jobs.resume({jobId:'native-smoke-123',approvalId:result.pendingApproval.id});continue;}break;}
assert.equal(result.status,'done',result.error);assert.ok(result.artifact.bytes>0);assert.equal(llmCalls,7,'selection, edited-image review, inventory, draft, script review, dialogue review, content check');assert.equal(edits,1);assert.equal(result.images.length,2);assert.equal(result.images[0].referenceAction,'kept');assert.equal(result.images[0].qualityVerified,true);assert.match(result.images[1].path,/reference-2.png$/);assert.equal(submits,1);assert.equal(result.quality,undefined);assert.equal(result.videoPath,result.nativeVideoPath);assert.deepEqual(await readFile(result.videoPath),videoBytes);for(const [index,image]of result.images.entries())assert.deepEqual(Buffer.from(submittedMedia[index].url.split(',')[1],'base64'),await readFile(image.path),'video gets each approved full image byte-for-byte');await assert.rejects(engine.submit(c,{...result,images:result.images.map((x,i)=>i===1?{...x,qualityVerified:false}:x)},new AbortController().signal),/全部通过用途质量审核/);assert.equal(submits,1);
result=await jobs.postprocess({jobId:result.jobId,subtitles:true});assert.ok(result.artifact.bytes>0);assert.equal(llmCalls,7);assert.equal(submits,1);assert.equal((await jobs.doctor()).credentialsVerified,false);await jobs.close();
console.log('PASS: five-platform asset checks, actual Sharp + FFmpeg/FFprobe, local image → configurable image edit + visual acceptance → configurable script model → simulated Wan response → real MP4 + subtitles + attachment; no frame review or backend. Cloud responses mocked.');

// Fashion accepts genuine silent video, preserves its timeline and can add music later.
const silent=join(dir,'fashion-silent.mp4');
await runMedia(runtime.ffmpeg,['-v','error','-y','-f','lavfi','-i','color=c=red:s=90x160:r=10:d=8','-c:v','libx264','-pix_fmt','yuv420p',silent]);
assert.equal((await engine.gate(silent,8,undefined,{requireAudio:false})).nativeAudio,false);
await assert.rejects(engine.gate(silent,8),/音轨/);
const fashionJob={jobId:'fashion-smoke',input:{adMode:'fashion',durationSec:8,subtitles:false},nativeVideoPath:silent,plan:{scenes:[{start:0,end:4,dialogue:''},{start:4,end:8,dialogue:''}]}};
await import('node:fs/promises').then(fs=>fs.mkdir(engine.directory(c,fashionJob),{recursive:true}));
const fashionFinal=await engine.compose(c,fashionJob);
assert.equal((await engine.gate(fashionFinal,8,undefined,{requireAudio:false})).nativeAudio,false);
const withMusic=await engine.compose(c,fashionJob,{bgmPath:video});
assert.equal((await engine.gate(withMusic,8)).nativeAudio,true);
console.log('PASS: silent fashion video and optional music compose with real FFmpeg, no TTS or subtitles forced.');
