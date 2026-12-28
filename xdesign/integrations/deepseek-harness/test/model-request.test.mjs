import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NativeEngine} from '../engine.mjs';
for(const model of ['Xcoder1.0','custom-vision-model','Xmodel-LLM-coder1.0'])test(`configured model reaches generation endpoint unchanged: ${model}`,async()=>{
 let calls=0;const engine=new NativeEngine({fetchImpl:async(url,options)=>{calls++;assert.equal(url,'https://api.xcodex.vip/v1/chat/completions');assert.equal(JSON.parse(options.body).model,model);assert.equal(options.headers.Authorization,'Bearer fixture-key');return Response.json({choices:[{message:{content:'{"ok":true}'}}]});}});
 assert.deepEqual(await engine.ask({llm:{model,baseUrl:'https://api.xcodex.vip/v1',apiKey:'fixture-key'}},[{type:'text',text:'fixture'}],new AbortController().signal),{ok:true});assert.equal(calls,1);
});
test('generation 401 is an authentication error and never retried or masked by /models',async()=>{
 let calls=0;const engine=new NativeEngine({fetchImpl:async()=>{calls++;return new Response('secret upstream body',{status:401});}});
 await assert.rejects(engine.ask({llm:{model:'Xcoder1.0',baseUrl:'https://api.xcodex.vip/v1',apiKey:'fixture-key'}},[],new AbortController().signal),e=>/401/.test(e.message)&&/鉴权失败/.test(e.message)&&!e.message.includes('secret'));assert.equal(calls,1);
});

test('configured token budget reaches the model and truncated JSON fails explicitly after one bounded concise retry',async()=>{
 let calls=0;const bodies=[];const engine=new NativeEngine({fetchImpl:async(_url,options)=>{calls++;const body=JSON.parse(options.body);bodies.push(body);assert.equal(body.max_tokens,8192);return Response.json({choices:[{finish_reason:'length',message:{content:'{"unfinished":'}}]});}});
 await assert.rejects(engine.ask({llm:{model:'configurable-script',baseUrl:'https://model.example',apiKey:'fixture',options:{max_tokens:8192}}},[{type:'text',text:'Return JSON'}],new AbortController().signal),/token 上限截断/);
 assert.equal(calls,2);assert.ok(bodies[1].messages[0].content.some(x=>x.type==='text'&&typeof x.text==='string'&&x.text.includes('__concise_retry__')));
});
test('truncated JSON gets exactly one concise retry and succeeds when the retry completes',async()=>{
 let calls=0;const engine=new NativeEngine({fetchImpl:async()=>{calls++;return calls===1?Response.json({choices:[{finish_reason:'length',message:{content:'{"unfinished":'}}]}):Response.json({choices:[{finish_reason:'stop',message:{content:'{"ok":true}'}}]});}});
 assert.deepEqual(await engine.ask({llm:{model:'configurable-script',baseUrl:'https://model.example',apiKey:'fixture'}},[{type:'text',text:'Return JSON'}],new AbortController().signal),{ok:true});assert.equal(calls,2);
});
test('transient 503 is retried with backoff and succeeds; abort stops retrying',async()=>{
 let calls=0;const engine=new NativeEngine({fetchImpl:async()=>{calls++;return calls===1?new Response('busy',{status:503}):Response.json({choices:[{message:{content:'{"ok":true}'}}]});}});
 assert.deepEqual(await engine.ask({llm:{model:'configurable-script',baseUrl:'https://model.example',apiKey:'fixture'}},[{type:'text',text:'Return JSON'}],new AbortController().signal),{ok:true});assert.equal(calls,2);
 let aborted=0;const controller=new AbortController();const engine2=new NativeEngine({fetchImpl:async()=>{aborted++;controller.abort();throw new Error('socket hang up');}});
 await assert.rejects(engine2.ask({llm:{model:'configurable-script',baseUrl:'https://model.example',apiKey:'fixture'}},[{type:'text',text:'Return JSON'}],controller.signal),/socket hang up/);assert.equal(aborted,1);
});
