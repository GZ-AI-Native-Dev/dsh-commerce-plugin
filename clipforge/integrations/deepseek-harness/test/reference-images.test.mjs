import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {editReference,refineReference} from '../reference-images.mjs';
const signal=new AbortController().signal;
async function source(){const dir=await mkdtemp('/tmp/clipforge-edit-');const path=dir+'/source.png';await writeFile(path,'fixture');return {dir,path};}
test('image editor preserves arbitrary model, custom endpoint and configured parameters',async()=>{
 const {path}=await source();let calls=0;
 const engine={fetch:async(url,req)=>{calls++;assert.equal(url,'https://edit.example/custom');const b=JSON.parse(req.body);assert.equal(b.model,'future-image-model');assert.equal(b.parameters.size,'1024*1536');assert.ok(b.input.messages[0].content[0].image.startsWith('data:image/png;base64,'));return Response.json({data:[{b64_json:Buffer.from('edited').toString('base64')}]});}};
 const r=await editReference(engine,{model:'future-image-model',baseUrl:'https://edit.example',endpoint:'/custom',apiKey:'fixture',options:{size:'1024*1536'}},path,'Keep product',signal);assert.equal(r.bytes.toString(),'edited');assert.equal(calls,1);
});
test('OpenAI-compatible editing uses multipart and never substitutes the model',async()=>{
 const {path}=await source();const engine={fetch:async(_url,req)=>{assert.ok(req.body instanceof FormData);assert.equal(req.body.get('model'),'another-image-model');assert.ok(req.body.get('image') instanceof Blob);return Response.json({data:[{b64_json:'eA=='}]});}};
 await editReference(engine,{model:'another-image-model',baseUrl:'https://edit.example',endpoint:'/images/edits',protocol:'openai-images-edit',apiKey:'fixture'},path,'Retouch',signal);
});
test('rejected editing request is not retried',async()=>{const {path}=await source();let calls=0;await assert.rejects(editReference({fetch:async()=>{calls++;return new Response('secret',{status:401});}},{model:'editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture'},path,'Retouch',signal),/401/);assert.equal(calls,1);});
test('refinement fails closed on visual mismatch and on undersized output',async()=>{
 for(const small of [true,false]){
 const {dir,path}=await source();let asks=0;const engine={directory:()=>dir,visionImage:async()=> 'data:image/png;base64,eA==',json:async()=>{},fetch:async()=>Response.json({data:[{b64_json:'eA=='}]}),runtime:async()=>({sharp:()=>({metadata:async()=>({format:'png',width:small?500:1200,height:1600}),rotate(){return this;},png(){return this;},toBuffer:async()=>Buffer.from('image')})}),ask:async()=>++asks===1?{usable:true,description:'Blue bag',locks:['Blue leather'],packagingText:[],hasPerson:false}:{checks:{sameProduct:false},issues:['Wrong clasp'],description:'Wrong bag'}};
 await assert.rejects(refineReference(engine,{imageRefinement:{model:'editor',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024}},{input:{},product:{}},{id:1,path},signal),small?/低于1024/:/未通过/);
 }
});
test('presenter creates one audited identity sheet with stable IDs and exact configured model',async()=>{
 const {dir,path}=await source();const prompts=[];let reviews=0;
 const engine={directory:()=>dir,visionImage:async()=> 'data:image/png;base64,eA==',json:async()=>{},fetch:async(_url,req)=>{const body=JSON.parse(req.body);assert.equal(body.model,'configured-editor');assert.equal(body.parameters.size,'2048*1152');assert.equal(body.parameters.referenceRoles,undefined);prompts.push(body.input.messages[0].content[1].text);return Response.json({data:[{b64_json:'eA=='}]});},runtime:async()=>({sharp:()=>({metadata:async()=>({format:'png',width:2048,height:1152}),rotate(){return this;},png(){return this;},toBuffer:async()=>Buffer.from('image')})}),ask:async(_c,content)=>{
 if(content[0].text.includes('仅分析商品事实'))return {usable:true,description:'Adult model in navy embroidered dress',locks:['braided hair','navy embroidered dress'],packagingText:[],hasPerson:true};
 reviews++;return {checks:Object.fromEntries(['identityPreserved','consistentAcrossViews','requiredViews','naturalAnatomy','wardrobePreserved','productPreserved','cleanComposition','sharpDetails'].map(k=>[k,true])),issues:[],description:'Same adult model identity sheet'};
 }};
 const result=await refineReference(engine,{imageRefinement:{model:'configured-editor',options:{referenceRoles:{'presenter-turnaround':{size:'2048*1152'},'presenter-face':{size:'2048*1152'}}},baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture',minSide:1024}},{input:{presenterReferenceId:1},product:{},refinementSources:[{id:1},{id:2},{id:3}]},{id:1,path},signal);
 assert.equal(prompts.length,1);assert.equal(reviews,1);assert.match(prompts[0],/front, side, and back/);assert.match(prompts[0],/Preserve the actual product/);assert.doesNotMatch(prompts[0],/Do not carry over held products/);assert.equal(result.referenceRole,'presenter-turnaround');assert.equal(result.id,1);assert.equal(result.additionalReferences,undefined);
});
test('presenter binding rejects product-only source before charging image editor',async()=>{
 const {dir,path}=await source();let edited=false;
 const engine={directory:()=>dir,visionImage:async()=>'',ask:async()=>({usable:true,description:'Bag',locks:['green'],packagingText:[],hasPerson:false}),fetch:async()=>{edited=true;}};
 await assert.rejects(refineReference(engine,{},{input:{presenterReferenceId:1},product:{}},{id:1,path},signal),/没有可确认的人物/);assert.equal(edited,false);
});
test('multiple visual sources are sent together without replacing configured model',async()=>{
 const {path}=await source();const engine={fetch:async(_url,req)=>{const body=JSON.parse(req.body);assert.equal(body.model,'configured-multi-image');assert.equal(body.input.messages[0].content.filter(x=>x.image).length,2);return Response.json({data:[{b64_json:'eA=='}]});}};
 await editReference(engine,{model:'configured-multi-image',baseUrl:'https://edit.example',endpoint:'/edit',apiKey:'fixture'},[path,path],'Hold exact product',signal);
});
