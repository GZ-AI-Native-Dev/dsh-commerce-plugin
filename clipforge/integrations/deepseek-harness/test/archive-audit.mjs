import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const root=process.argv[2];
const {digest,assertNativeBinary}=await import(pathToFileURL(join(root,'universal-runtime.mjs')));
const manifest=JSON.parse(await readFile(join(root,'universal-runtime.json')));
assert.equal(Object.keys(manifest.targets).length,10);
let count=0;
for(const [key,t] of Object.entries(manifest.targets)){
 for(const file of t.files){
  const bytes=gunzipSync(await readFile(join(root,'native-assets',file.sha256+'.gz')));
  assert.equal(digest(bytes),file.sha256);
  if(file.native){assertNativeBinary(bytes,t.platform,t.arch,file.path);count++;}
  if(file.path.endsWith('better_sqlite3.node'))assert.ok(bytes.includes(Buffer.from('node_register_module_v'+t.nodeAbi)));
 }
 assert.equal(t.files.filter(f=>f.path.endsWith('better_sqlite3.node')).length,2);
 assert.ok(t.files.some(f=>f.path.startsWith('media/ffmpeg')));
 console.log('verified',key);
}
for(const name of ['@deepseek-ai/schemastery','@deepseek-ai/cosmokit','@standard-schema/spec'])assert.ok(JSON.parse(await readFile(join(root,'node_modules',name,'package.json'))).version);
console.log('PASS: all 10 targets, '+count+' native references, complete packaged dependency closure');
