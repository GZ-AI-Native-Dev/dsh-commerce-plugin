// Run against an EXTRACTED release, not source modules. Actual public web pages and image decoding.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]);
const {NativeEngine}=await import(pathToFileURL(join(root,'engine.mjs')));
const {prepareNativeRuntime}=await import(pathToFileURL(join(root,'native-runtime.mjs')));
const dir=await mkdtemp(join(tmpdir(),'clipforge-browser-release-'));
try{
 const runtime=await prepareNativeRuntime(root,join(dir,'cache'));
 const engine=new NativeEngine({runtime:async()=>runtime});
 const results=[];
 for(const [index,url]of [
  'https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html',
  'https://shop.tiktok.com/us/pdp/powerful-mini-turbo-jet-fan-handheld-blower/1732392794170430163',
 ].entries()){
  const c={jobsDir:join(dir,'jobs')},job={jobId:'browser-release-'+index,input:{url}};
  const result=await engine.ingest(c,job,undefined,AbortSignal.timeout(120000));
  assert.ok(result.product.title);assert.ok(result.images.length>0&&result.images.length<=9);
  for(const image of result.images){const m=await runtime.sharp(await readFile(image.path)).metadata();assert.equal(m.format,'png');assert.ok(m.width>0&&m.height>0);}
  const inventory=JSON.parse(await readFile(join(engine.directory(c,job),'browser-inventory.json')));
  assert.equal(inventory.product.sourceUrl,url);
  results.push({url,title:result.product.title,inventory:inventory.images.length,downloadedAndDecoded:result.images.length,passed:true});
 }
 if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({version:JSON.parse(await readFile(join(root,'package.json'),'utf8')).version,checks:results},null,2));
 console.log(JSON.stringify(results));
}finally{await rm(dir,{recursive:true,force:true});}
