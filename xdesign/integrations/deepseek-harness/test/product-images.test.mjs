import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { prepareImageInputs, validateImageSources, harnessImageReader } from '../product-images.mjs';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aU1cAAAAASUVORK5CYII=', 'base64');
test('direct images accept local attachment paths and public URLs in supplied order', async () => {
  const dir = await mkdtemp(join(tmpdir(),'commerce-images-')); const path=join(dir,'product.png'); await writeFile(path,png);
  const images=await prepareImageInputs([path,'https://cdn.example/p.png']);
  assert.equal(images[0].mime,'image/png');assert.equal(images[0].data,png.toString('base64'));
  assert.deepEqual(images[1],{url:'https://cdn.example/p.png'});
});
test('invalid sources and non-image files fail before upload', async () => {
  for(const values of [[],Array(10).fill('/image.png'),['file:///etc/passwd'],['https://key@cdn.example/p.png'],['data:image/png;base64,aaaa']]) assert.throws(()=>validateImageSources(values));
  await assert.rejects(prepareImageInputs(['/file'],async()=>Buffer.from('not an image')));
  await assert.rejects(prepareImageInputs(['/file'],async()=>Buffer.alloc(21*1024*1024)));
});
test('Harness attachment paths are read through its filesystem backend',async()=>{
 const calls=[];
 const fs={resolve:async(path,options)=>{calls.push([path,options.cwd]);return {displayPath:path}},stat:async()=>({type:'file'}),readBytes:async(_target,_signal,limit)=>{assert.equal(limit,20*1024*1024);return png}};
 const ctx={get:name=>name==='fs'?fs:name==='workingDirectory'?{ensure:async()=>'/workspace'}:undefined};
 const read=harnessImageReader(ctx,{agent:{id:'session-1'}});
 assert.equal((await prepareImageInputs(['/readonly/attachment.png'],read))[0].mime,'image/png');
 assert.deepEqual(calls,[['/readonly/attachment.png','/workspace']]);
});
