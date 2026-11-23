// Explicit slow integration check: local HTTP only, no paid model call.
import {createServer} from 'node:http';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {editReference} from '../reference-images.mjs';
const delayMs=Number(process.env.CLIPFORGE_TEST_RESPONSE_DELAY_MS||310000);
const dir=await mkdtemp('/tmp/slow-image-');await writeFile(dir+'/source.png','fixture');
const server=createServer((request,response)=>{request.resume();request.on('end',()=>setTimeout(()=>{response.setHeader('Content-Type','application/json');response.end(JSON.stringify({data:[{b64_json:Buffer.from('generated-image').toString('base64')}]}));},delayMs));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const start=Date.now();
console.log(JSON.stringify({startedAt:new Date().toISOString(),delayMs,paidCall:false}));
try{
 const result=await editReference({fetch,download:fetch},{baseUrl:`http://127.0.0.1:${server.address().port}`,endpoint:'/edit',model:'slow-local-fixture',apiKey:'fixture',protocol:'dashscope-multimodal',runtime:{requestTimeoutMs:0}},dir+'/source.png','local transport test',new AbortController().signal);
 assert.equal(result.bytes.toString(),'generated-image');const elapsedMs=Date.now()-start;assert.ok(elapsedMs>=delayMs);console.log(JSON.stringify({passed:true,elapsedMs,paidCall:false}));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
