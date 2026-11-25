import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../index.mjs';

test('native Cordis loads the plugin, registers five tools and disposes them', async () => {
  const ctx = new Context();
  const registered = new Map();
  ctx.provide('tools', { register(tool) { registered.set(tool.name, tool); return () => registered.delete(tool.name); } });
  const fiber = ctx.plugin(plugin, {});
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(registered.size, 5);
  assert.equal(typeof registered.get('clipforge_commerce_create').execute, 'function');
  await fiber.dispose();
  assert.equal(registered.size, 0);
});

test('registered Host tool reads updated volatile preferences without re-registering tools',async()=>{
 const ctx=new Context(),registered=new Map();ctx.provide('tools',{register(tool){registered.set(tool.name,tool);return()=>registered.delete(tool.name);}});
 const initial={presenterGender:'female',language:'en-US',generationMode:'prepare',imageTranslationMode:'off'};
 const injected={XCODER_MODEL:'selected-script',XCODER_BASE_URL:'https://script.example',XCODER_API_KEY:'fixture',CLIPFORGE_IMAGE_MODEL:'selected-image',CLIPFORGE_IMAGE_BASE_URL:'https://image.example',CLIPFORGE_IMAGE_API_KEY:'fixture',CLIPFORGE_RUNTIME_OPTIONS:'{"requestTimeoutMs":0}',CLIPFORGE_IMAGE_RUNTIME:'{"requestTimeoutMs":1800000}'};const prior=Object.fromEntries(Object.keys(injected).map(key=>[key,process.env[key]]));Object.assign(process.env,injected);
 const fiber=ctx.plugin(plugin,initial);await new Promise(resolve=>setTimeout(resolve,30));
 try{
  const doctor=registered.get('clipforge_commerce_doctor');const before=await doctor.execute();assert.equal(before.preferences.presenterGender,'female');
  await fiber.update({...initial,presenterGender:'male',language:'ja-JP',generationMode:'generate',videoGenerationEnabled:true,presenter:'Adult man in black coat',xcoderModel:'selected-script',imageModel:'selected-image',runtimeOptionsJson:'{"requestTimeoutMs":0}',imageRuntimeJson:'{"requestTimeoutMs":1800000}'});
  const after=await registered.get('clipforge_commerce_doctor').execute();
  assert.equal(after.preferences.presenterGender,'male');assert.equal(after.preferences.language,'ja-JP');assert.equal(after.preferences.generationMode,'generate');assert.equal(after.preferences.presenter,'Adult man in black coat');assert.equal(after.videoGenerationEnabled,true);assert.equal(after.model,'selected-script');assert.equal(after.imageRefinementModel,'selected-image');assert.equal(after.configurationSource.kind,'host-live');assert.equal(after.runtimeOptions.image.requestTimeoutMs,1800000);assert.equal(after.runtimeOptions.script.requestTimeoutMs,0);
 }finally{await fiber.dispose();for(const [key,value]of Object.entries(prior))value===undefined?delete process.env[key]:process.env[key]=value;}
});
