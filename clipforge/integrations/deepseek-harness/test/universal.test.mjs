import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, stat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { selectRuntime, assertNativeBinary, digest, prepareUniversalBackend } from '../universal-runtime.mjs';

test('all ten platform/ABI combinations select only their matching payload', () => {
  const targets = Object.fromEntries(['win32-x64','darwin-x64','darwin-arm64','linux-x64','linux-arm64'].flatMap(t => ['127','137'].map(abi => [`${t}-abi${abi}`, { platform:t.split('-')[0], arch:t.split('-')[1], nodeAbi:abi }])));
  for (const [key, t] of Object.entries(targets)) assert.equal(selectRuntime({targets}, {...t,abi:t.nodeAbi,glibc:true}).key, key);
  assert.throws(()=>selectRuntime({targets},{platform:'linux',arch:'x64',abi:'137',glibc:false}),/musl/);
  assert.throws(()=>selectRuntime({targets},{platform:'win32',arch:'arm64',abi:'137'}),/Unsupported/);
  assert.throws(()=>selectRuntime({targets},{platform:'darwin',arch:'arm64',abi:'999'}),/Unsupported/);
});
test('native headers reject wrong OS/CPU instead of accepting a .node filename', () => {
  const elf=Buffer.alloc(64);elf.set([127,69,76,70,2,1]);elf.writeUInt16LE(183,18);
  assertNativeBinary(elf,'linux','arm64');assert.throws(()=>assertNativeBinary(elf,'linux','x64'));
  assert.throws(()=>assertNativeBinary(elf,'win32','arm64'));
  const mac=Buffer.alloc(64);mac.writeUInt32LE(0xfeedfacf);mac.writeUInt32LE(16777228,4);
  assertNativeBinary(mac,'darwin','arm64');assert.throws(()=>assertNativeBinary(mac,'darwin','x64'));
});
async function fixture(corrupt=false) {
  const root=await mkdtemp(join(tmpdir(),'universal-test-'));const source=join(root,'backend');await mkdir(source);await mkdir(join(root,'native-assets'));
  await writeFile(join(source,'server.js'),'shared backend');
  const bytes=Buffer.from('isolated runtime fixture');const sha256=digest(bytes);
  await writeFile(join(root,'native-assets',`${sha256}.gz`),gzipSync(corrupt?Buffer.from('bad'):bytes));
  const key=`${process.platform}-${process.arch}-abi${process.versions.modules}`;
  await writeFile(join(root,'universal-runtime.json'),JSON.stringify({version:'test',targets:{[key]:{platform:process.platform,arch:process.arch,nodeAbi:process.versions.modules,files:[{path:'media/tool',sha256,executable:true,native:false}]}}}));
  return {root,source,cache:join(root,'cache')};
}
test('concurrent cold starts share an atomic writable cache and leave source untouched',async()=>{
  const f=await fixture();try {
    const [a,b]=await Promise.all([prepareUniversalBackend(f.source,f.cache),prepareUniversalBackend(f.source,f.cache)]);
    assert.equal(a,b);assert.equal(await readFile(join(a,'server.js'),'utf8'),'shared backend');
    assert.equal(await readFile(join(a,'media/tool'),'utf8'),'isolated runtime fixture');
    await assert.rejects(stat(join(f.source,'media/tool')),/ENOENT/);
    if(process.platform!=='win32')assert.equal((await stat(join(a,'media/tool'))).mode&0o111,0o111);
  }finally{await rm(f.root,{recursive:true,force:true});}
});
test('corrupt bundled payload never publishes a runnable cache',async()=>{
  const f=await fixture(true);try{await assert.rejects(prepareUniversalBackend(f.source,f.cache),/checksum mismatch/);}finally{await rm(f.root,{recursive:true,force:true});}
});
