import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolveRuntimeOptions,requestOptions,timedSignal,modelDispatcher} from '../runtime-options.mjs';
import {resolveConfig} from '../config.mjs';
import {editReference} from '../reference-images.mjs';
import {NativeEngine,runMedia} from '../engine.mjs';

test('zero means no deadline, explicit limits and parent cancellation remain effective',async()=>{
 const parent=new AbortController();assert.equal(timedSignal(parent.signal,0),parent.signal);
 const short=timedSignal(parent.signal,15);await new Promise(resolve=>setTimeout(resolve,30));assert.equal(short.aborted,true);assert.equal(parent.signal.aborted,false);
 const unlimited=requestOptions({},parent.signal);assert.equal(unlimited.signal,parent.signal);assert.equal(unlimited.dispatcher,modelDispatcher);parent.abort();assert.equal(unlimited.signal.aborted,true);
 for(const value of [{requestTimeoutMs:-1},{requestTimeoutMs:'600000'},{requestTimeoutMs:NaN},{pollIntervalMs:0},{unknownTimeoutMs:42}])assert.throws(()=>resolveRuntimeOptions(value));
});
test('environment and per-model dotenv settings control runtime without changing model payload',async()=>{
 const dir=await mkdtemp('/tmp/runtime-settings-');const envFile=dir+'/.env',imageFile=dir+'/image.env';
 await writeFile(envFile,'CLIPFORGE_RUNTIME_OPTIONS={"requestTimeoutMs":800000,"downloadTimeoutMs":150000}\nXCODER_RUNTIME={"requestTimeoutMs":900000}\n');
 await writeFile(imageFile,'CLIPFORGE_IMAGE_RUNTIME={"requestTimeoutMs":2400000}\n');
 const c=await resolveConfig({imageTranslationMode:'off'},{CLIPFORGE_ENV_FILE:envFile,CLIPFORGE_IMAGE_ENV_FILE:imageFile,CLIPFORGE_RUNTIME_OPTIONS:'{"requestTimeoutMs":1000000,"downloadTimeoutMs":190000}',CLIPFORGE_IMAGE_RUNTIME:'{"requestTimeoutMs":1800000}',CLIPFORGE_REVIEW_RUNTIME:'{"requestTimeoutMs":0}',CLIPFORGE_VIDEO_RUNTIME:'{"pollTimeoutMs":0,"pollIntervalMs":10000}'});
 assert.equal(c.runtime.requestTimeoutMs,1000000);assert.equal(c.runtime.downloadTimeoutMs,190000);assert.equal(c.llm.runtime.requestTimeoutMs,900000);assert.equal(c.review.runtime.requestTimeoutMs,0);assert.equal(c.imageRefinement.runtime.requestTimeoutMs,1800000);assert.equal(c.video.runtime.pollIntervalMs,10000);assert.equal(c.imageRefinement.options.runtime,undefined);
 const file=await resolveConfig({imageTranslationMode:'off'},{CLIPFORGE_ENV_FILE:envFile,CLIPFORGE_IMAGE_ENV_FILE:imageFile});assert.equal(file.imageRefinement.runtime.requestTimeoutMs,2400000);assert.equal(file.llm.runtime.downloadTimeoutMs,150000);
 await rm(dir,{recursive:true,force:true});
});

test('real transport handles delayed headers and delayed body; finite cutoff does not retry',async()=>{
 const dir=await mkdtemp('/tmp/runtime-http-'),path=dir+'/source.png';await writeFile(path,'fixture');let calls=0;
 const server=createServer((req,res)=>{calls++;req.resume();req.on('end',()=>setTimeout(()=>{if(res.destroyed)return;res.writeHead(200,{'Content-Type':'application/json'});res.flushHeaders();setTimeout(()=>res.end(JSON.stringify({data:[{b64_json:'eA=='}]})),30);},30));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const connection={model:'configured-model',apiKey:'fixture',baseUrl:`http://127.0.0.1:${server.address().port}`,endpoint:'/edit',protocol:'dashscope-multimodal',runtime:{requestTimeoutMs:0}};
 try{
  const result=await editReference({fetch,download:fetch},connection,path,'fixture',new AbortController().signal);assert.equal(result.bytes.toString(),'x');assert.equal(calls,1);
  await assert.rejects(editReference({fetch,download:fetch},{...connection,runtime:{requestTimeoutMs:10}},path,'fixture',new AbortController().signal),{name:'TimeoutError'});assert.ok(calls<=2);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
});

test('video polling uses configurable interval and deadline; cancellation stops indefinite polling',async()=>{
 let calls=0;const c={video:{baseUrl:'https://fixture.example',apiKey:'fixture',runtime:{pollIntervalMs:1,pollTimeoutMs:0,pollRequestTimeoutMs:0}}};
 const parent=new AbortController();const engine=new NativeEngine({fetchImpl:async(_url,init)=>{assert.equal(init.signal,parent.signal);calls++;return Response.json({output:{task_status:calls===3?'SUCCEEDED':'RUNNING',video_url:'https://fixture.example/video.mp4'}});}});
 assert.equal(await engine.poll(c,'task',parent.signal),'https://fixture.example/video.mp4');assert.equal(calls,3);
 const pending=new NativeEngine({fetchImpl:async()=>Response.json({output:{task_status:'RUNNING'}})});
 await assert.rejects(pending.poll({...c,video:{...c.video,runtime:{pollIntervalMs:1,pollTimeoutMs:15}}},'existing-task',new AbortController().signal),e=>['AbortError','TimeoutError'].includes(e.name));
 const abort=new AbortController();setTimeout(()=>abort.abort(),15);await assert.rejects(pending.poll(c,'existing-task',abort.signal),{name:'AbortError'});
});
test('media operations accept no deadline or a configurable finite deadline',async()=>{
 await runMedia(process.execPath,['-e','setTimeout(()=>{},30)'],{timeoutMs:0});
 await assert.rejects(runMedia(process.execPath,['-e','setTimeout(()=>{},1000)'],{timeoutMs:10}),/timed out/);
});

test('browser navigation and downloads receive selected runtime limits, including disabled deadlines',async()=>{
 const {scrapeProductViaAgentBrowser}=await import('../engine.mjs');const seen={};
 const page={goto:async(_url,options)=>{seen.navigation=options.timeout;},waitForLoadState:async(_event,options)=>{seen.idle=options.timeout;},waitForTimeout:async ms=>{seen.settle=ms;},evaluate:async script=>typeof script==='string'?JSON.stringify({title:'Fixture',gallery:['https://example.com/product.png'],detail:[],sku:[],imageHosts:['example.com']}):undefined,url:()=> 'https://example.com/product'};
 const context={route:async()=>{},newPage:async()=>page,close:async()=>{},request:{get:async(_url,options)=>{seen.request=options.timeout;return {status:()=>200,ok:()=>true,headers:()=>({}),body:async()=>Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]),dispose:async()=>{}};}}};
 const result=await scrapeProductViaAgentBrowser('https://example.com/product',{runtime:{browserTimeoutMs:0,browserNavigationTimeoutMs:650000,browserRequestTimeoutMs:700000,browserIdleTimeoutMs:1,browserSettleMs:2},validateUrl:async()=>{},launchBrowser:async runtime=>{assert.equal(runtime.browserTimeoutMs,0);return {newContext:async()=>context,close:async()=>{}};}});
 assert.deepEqual(seen,{navigation:650000,idle:1,settle:2,request:700000});assert.equal(result.files.length,1);await rm(result.workDir,{recursive:true,force:true});
});
