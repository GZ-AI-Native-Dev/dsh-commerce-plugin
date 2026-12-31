import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../index.mjs';

test('native Cordis loads the plugin, registers eight tools and disposes them', async () => {
  const ctx = new Context();
  const registered = new Map();
  ctx.provide('tools', { register(tool) { registered.set(tool.name, tool); return () => registered.delete(tool.name); } });
  const fiber = ctx.plugin(plugin, {});
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(registered.size, 8);
  assert.equal(typeof registered.get('xdesign_commerce_create').execute, 'function');
  assert.equal(typeof registered.get('xdesign_commerce_rsi').execute, 'function');
  assert.equal(typeof registered.get('xdesign_ui_design').execute, 'function');
  await fiber.dispose();
  assert.equal(registered.size, 0);
});

test('registered Host tool reads updated volatile preferences without re-registering tools',async()=>{
 const ctx=new Context(),registered=new Map();ctx.provide('tools',{register(tool){registered.set(tool.name,tool);return()=>registered.delete(tool.name);}});
 const initial={presenterGender:'female',language:'en-US',generationMode:'prepare',imageTranslationMode:'off'};
 const injected={XDESIGN_ENV_FILE:'/tmp/absent-xdesign.env',XCODER_MODEL:'selected-script',XCODER_BASE_URL:'https://script.example',XCODER_API_KEY:'fixture',XDESIGN_IMAGE_MODEL:'selected-image',XDESIGN_IMAGE_BASE_URL:'https://image.example',XDESIGN_IMAGE_API_KEY:'fixture',XDESIGN_RUNTIME_OPTIONS:'{"requestTimeoutMs":0}',XDESIGN_IMAGE_RUNTIME:'{"requestTimeoutMs":1800000}'};const prior=Object.fromEntries(Object.keys(injected).map(key=>[key,process.env[key]]));Object.assign(process.env,injected);
 const fiber=ctx.plugin(plugin,initial);await new Promise(resolve=>setTimeout(resolve,30));
 try{
  const doctor=registered.get('xdesign_commerce_doctor');const before=await doctor.execute();assert.equal(before.preferences.presenterGender,'female');
  await fiber.update({...initial,presenterGender:'male',language:'ja-JP',generationMode:'generate',videoGenerationEnabled:true,presenter:'Adult man in black coat',xcoderModel:'selected-script',imageModel:'selected-image',runtimeOptionsJson:'{"requestTimeoutMs":0}',imageRuntimeJson:'{"requestTimeoutMs":1800000}'});
  const after=await registered.get('xdesign_commerce_doctor').execute();
  assert.equal(after.preferences.presenterGender,'male');assert.equal(after.preferences.language,'ja-JP');assert.equal(after.preferences.generationMode,'generate');assert.equal(after.preferences.presenter,'Adult man in black coat');assert.equal(after.videoGenerationEnabled,true);assert.equal(after.model,'selected-script');assert.equal(after.imageRefinementModel,'selected-image');assert.equal(after.configurationSource.kind,'host-live');assert.equal(after.runtimeOptions.image.requestTimeoutMs,1800000);assert.equal(after.runtimeOptions.script.requestTimeoutMs,0);
 }finally{await fiber.dispose();for(const [key,value]of Object.entries(prior))value===undefined?delete process.env[key]:process.env[key]=value;}
});

const JOBS_ENVELOPE = { type: 'client-request', rpcId: 'rpc-1', method: 'xdesign-commerce/jobs', payload: null };
const jobsRequest = (body = JOBS_ENVELOPE, method = 'POST', path = 'jobs') => new Request(`https://harness.local/api/xdesign-commerce/${path}`, method === 'GET' ? { method } : { method, headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
async function connectionHarness(connection) {
 const ctx=new Context(),registered=new Map(),routes=new Map();ctx.provide('tools',{register(tool){registered.set(tool.name,tool);return()=>registered.delete(tool.name);}});
 if(connection)ctx.provide('connection',{fetch:{register(route){routes.set(route.path,route);return()=>routes.delete(route.path);}}});
 const jobsDir=process.env.XDESIGN_JOBS_DIR||await mkdtemp(join(tmpdir(),'commerce-route-'));
 const fiber=ctx.plugin(plugin,connection?{jobsDir}:{});await new Promise(resolve=>setTimeout(resolve,30));
 return {ctx,fiber,registered,routes};
}

test('host serves the task feed as one owner-only exact route on the shared /api channel',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'commerce-rpc-')),prior=process.env.XDESIGN_JOBS_DIR;process.env.XDESIGN_JOBS_DIR=dir;
 await writeFile(join(dir,'rpc-job-0001.json'),JSON.stringify({jobId:'rpc-job-0001',status:'done',stage:'finished',createdAt:'2026-11-20T00:00:00.000Z',updatedAt:'2026-11-20T00:00:05.000Z',input:{adMode:'commerce',language:'zh-CN'},product:{title:'项链'},prompt:'never leave the host'}));
 const {fiber,registered,routes}=await connectionHarness(true);
 try{
  assert.deepEqual([...routes.keys()],['/api/xdesign-commerce/jobs','/api/xdesign-commerce/update','/api/xdesign-commerce/job','/api/xdesign-commerce/showcase','/api/xdesign-commerce/detail']);
  const updateRoute=routes.get('/api/xdesign-commerce/update'),ask=(payload)=>updateRoute.fetch(jobsRequest({...JOBS_ENVELOPE,method:'xdesign-commerce/update',payload},'POST','update')).then(r=>r.json());
  const priorRegistry=process.env.XDESIGN_REGISTRY_URL;
  try{
   process.env.XDESIGN_REGISTRY_URL='http://127.0.0.1:9/plugins/registry';
   const status=await ask({action:'status'});
   assert.equal(status.result.ok,true);assert.equal(status.result.value.state,'idle');assert.equal(status.result.value.profile,null,'this checkout is not an installed profile');
   const offline=await ask({action:'check'});
   assert.equal(offline.result.ok,false);assert.equal(offline.result.error.code,'internal');assert.match(offline.result.error.message,/fetch failed/,'an unreachable registry is reported, never shown as up to date');
   const source=await ask({action:'install',version:'0.8.61'});
   assert.equal(source.result.ok,false);assert.match(source.result.error.message,/不在 Harness 的 profile 目录中/);
   const unknown=await ask({action:'remove'});
   assert.equal(unknown.result.ok,false);assert.match(unknown.result.error.message,/未知的更新操作/);
  }finally{priorRegistry===undefined?delete process.env.XDESIGN_REGISTRY_URL:process.env.XDESIGN_REGISTRY_URL=priorRegistry;}
  const route=routes.get('/api/xdesign-commerce/jobs');
  assert.deepEqual([...route.methods],['POST']);assert.equal(route.requestBody,'buffered');
  const response=await route.fetch(jobsRequest());
  assert.equal(response.status,200);
  const envelope=await response.json();
  assert.deepEqual(Object.keys(envelope).sort(),['result','rpcId','type']);assert.equal(envelope.type,'server-response');assert.equal(envelope.rpcId,'rpc-1');
  assert.equal(envelope.result.ok,true);assert.equal(envelope.result.value.total,1);
  assert.equal(envelope.result.value.jobs[0].title,'项链');assert.equal(envelope.result.value.jobs[0].elapsedSec,5);
  assert.deepEqual(Object.keys(envelope.result.value.jobs[0]).sort(),['adMode','approvalRemaining','artifactDeliveredAt','artifactPublished','createdAt','delivered','durationSec','elapsedSec','error','jobId','language','operations','pendingApproval','qualityIssues','qualityStage','stage','status','title','updatedAt','usage','videoModel'].sort());
  assert.ok(!JSON.stringify(envelope).includes('never leave the host'));
  const showcaseRoute=routes.get('/api/xdesign-commerce/showcase');
  assert.deepEqual([...showcaseRoute.methods],['POST']);assert.equal(showcaseRoute.requestBody,'buffered');
  const poster=await (await showcaseRoute.fetch(jobsRequest({...JOBS_ENVELOPE,method:'xdesign-commerce/showcase',payload:{name:'lv-original.jpg'}}))).json();
  assert.equal(poster.result.ok,true);assert.equal(poster.result.value.type,'image/jpeg');assert.ok(poster.result.value.bytes.length>100);
  const outside=await (await showcaseRoute.fetch(jobsRequest({...JOBS_ENVELOPE,method:'xdesign-commerce/showcase',payload:{name:'../package.json'}}))).json();
  assert.equal(outside.result.ok,false);assert.match(outside.result.error.message,/未知的展示文件/);
  const detailRoute=routes.get('/api/xdesign-commerce/job');
  assert.deepEqual([...detailRoute.methods],['POST']);assert.equal(detailRoute.requestBody,'buffered');
  const detail=await (await detailRoute.fetch(jobsRequest({...JOBS_ENVELOPE,method:'xdesign-commerce/job',payload:{jobId:'rpc-job-0001'}}))).json();
  assert.equal(detail.result.ok,true);assert.equal(detail.result.value.status,'done');assert.equal(detail.result.value.product.title,'项链');assert.deepEqual(detail.result.value.plan.scenes,[]);
  assert.ok(!JSON.stringify(detail).includes('never leave the host'),'legacy prompt fields are not exposed');
  const missing=await (await detailRoute.fetch(jobsRequest({...JOBS_ENVELOPE,method:'xdesign-commerce/job',payload:{}}))).json();
  assert.equal(missing.result.ok,false);assert.equal(missing.result.error.code,'internal');assert.match(missing.result.error.message,/jobId/);
  for(const [label,request]of [['another method name',jobsRequest({...JOBS_ENVELOPE,method:'jobs.start'})],['not JSON',jobsRequest('{not json')]]){
   const other=await route.fetch(request);
   const body=await other.json();assert.equal(body.result.ok,false,label);assert.equal(body.result.error.code,'gateway/bad-request',label);
  }
 }finally{await fiber.dispose();prior===undefined?delete process.env.XDESIGN_JOBS_DIR:process.env.XDESIGN_JOBS_DIR=prior;}
 assert.equal(routes.size,0);assert.equal(registered.size,0);
});

test('plugin still loads without a Harness connection service',async()=>{
 const {fiber,registered}=await connectionHarness(false);
 try{assert.equal(registered.size,8);}finally{await fiber.dispose();}
 assert.equal(registered.size,0);
});
