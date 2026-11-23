import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
const root=process.argv[2];
await import(pathToFileURL(join(root,'index.mjs'))); // Must resolve only packaged runtime dependencies.
const {prepareUniversalBackend}=await import(pathToFileURL(join(root,'universal-runtime.mjs')));
const {mediaPaths}=await import(pathToFileURL(join(root,'runtime.mjs')));
const {launchBundledBackend,shutdownBundledBackends}=await import(pathToFileURL(join(root,'backend.mjs')));
const dataDir=await mkdtemp(join(tmpdir(),'clipforge-universal-smoke-'));
const dir=await prepareUniversalBackend(join(root,'backend'));
const binary=mediaPaths(dir,{});
try{
 const backend=await launchBundledBackend({dataDir});
 const response=await fetch(backend.baseUrl+'/api/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Universal runtime test',contentType:'product'})});
 assert.equal(response.status,201);const project=await response.json();assert.ok(project.id);
 assert.equal((await fetch(backend.baseUrl+'/api/project/'+project.id)).status,200);
 execFileSync(process.execPath,['-e',"require('sharp')({create:{width:4,height:4,channels:3,background:'#fff'}}).png().toBuffer().then(b=>{if(!b.length)process.exit(1)})"],{cwd:dir,stdio:'pipe'});
 const png=execFileSync(process.execPath,['-e',"require('sharp')({create:{width:32,height:32,channels:3,background:'#fff'}}).png().toBuffer().then(b=>process.stdout.write(b))"],{cwd:dir,stdio:'pipe'});
 const imported=await fetch(backend.baseUrl+'/api/ingest/images',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({images:[{data:png.toString('base64'),mime:'image/png'}],productName:'Image-only acceptance'})});
 assert.equal(imported.status,200); const product=await imported.json();assert.equal(product.productImages.length,1);assert.equal(product.imageSources[0].originalUrl,product.productImages[0]);
 assert.equal((await fetch(backend.baseUrl+product.productImages[0])).status,200);
 const video=join(dataDir,'test.mp4');
 execFileSync(binary.ffmpeg,['-v','error','-f','lavfi','-i','color=c=black:s=64x64:r=10','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',video],{stdio:'pipe',timeout:30000});
 const streams=JSON.parse(execFileSync(binary.ffprobe,['-v','error','-show_streams','-of','json',video])).streams;
 assert.ok(streams.some(s=>s.codec_type==='video'));assert.ok(streams.some(s=>s.codec_type==='audio'));
 const filters=execFileSync(binary.ffmpeg,['-hide_banner','-filters'],{encoding:'utf8',stdio:['ignore','pipe','pipe']});assert.match(filters,/subtitles/);
 console.log(JSON.stringify({node:process.version,abi:process.versions.modules,platform:process.platform,arch:process.arch,packagedDependencies:true,sqliteRootAndNext:true,sharp:true,directImageImport:true,ffmpegAudioVideo:true,ffprobe:true,subtitlesFilter:true,runtime:dir}));
}finally{shutdownBundledBackends();}
