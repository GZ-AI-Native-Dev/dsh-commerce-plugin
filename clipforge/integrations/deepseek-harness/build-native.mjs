import { readFile, writeFile, mkdir, cp, readdir, mkdtemp, rm } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { gunzipSync, gzipSync } from 'node:zlib';
import { assertNativeBinary,digest } from './native-runtime.mjs';
import { fileURLToPath } from 'node:url';
// 直接运行（node build-native.mjs）时把原生资产就地写入源码树，使源码本身成为可运行运行时；打包仍走 pack.mjs 的临时 payload。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
 const dir = dirname(fileURLToPath(import.meta.url));
 // sharp 依赖与 pack.mjs 一致，从上层工作区（clipforge/）的 node_modules 取
 await buildNative(dir, resolve(dir, '../..'));
 console.log('Native runtime materialized in source tree; cli.mjs doctor should now pass.');
 process.exit(0);
}
async function walk(root,prefix=''){const out=[];for(const e of await readdir(join(root,prefix),{withFileTypes:true})){const p=prefix?prefix+'/'+e.name:e.name;if(e.isDirectory())out.push(...await walk(root,p));else out.push(p);}return out;}
export async function buildNative(payload,sourceRoot,cache=join(tmpdir(),'clipforge-universal-assets')){
 const lock=JSON.parse(await readFile(new URL('./native-assets-lock.json',import.meta.url),'utf8'));
 const assets=lock.assets.filter(x=>!x.name.startsWith('better-sqlite3-'));
 const native=join(payload,'native');await mkdir(native,{recursive:true});await writeFile(join(native,'package.json'),'{"private":true}');
 const bundled=new Set();async function dependency(name){if(bundled.has(name))return;bundled.add(name);const source=join(sourceRoot,'node_modules',name);const meta=JSON.parse(await readFile(join(source,'package.json'),'utf8'));await mkdir(dirname(join(native,'node_modules',name)),{recursive:true});await cp(source,join(native,'node_modules',name),{recursive:true,dereference:true});for(const dep of Object.keys(meta.dependencies||{}))await dependency(dep);}
 await dependency('sharp');
 const manifest={version:JSON.parse(await readFile(join(payload,'package.json'),'utf8')).version,hosting:'harness',targets:{},sources:assets};
 await mkdir(join(payload,'native-assets'),{recursive:true});const stored=new Set();
 for(const target of lock.targets){const [platform,arch]=target.split('-');const files=[];
  async function add(path,bytes,executable=false){const native=executable||/\.(node|dll|dylib)$|\.so(?:\.|$)/.test(path);if(native)assertNativeBinary(bytes,platform,arch,path);const sha256=digest(bytes);if(!stored.has(sha256)){await writeFile(join(payload,'native-assets',sha256+'.gz'),gzipSync(bytes));stored.add(sha256);}files.push({path,sha256,native,executable});}
  for(const a of assets.filter(x=>x.target===target)){const path=join(cache,a.name);await mkdir(cache,{recursive:true});try{await readFile(path);}catch(e){if(e.code!=='ENOENT')throw e;execFileSync('curl',['-fsSL','--retry','2',a.url,'-o',path]);}const bytes=await readFile(path);if(digest(bytes)!==a.sha256)throw new Error('Upstream checksum mismatch');
   if(/^ffmpeg-|^ffprobe-/.test(a.name))await add(`media/${a.name.split('-')[0]}${platform==='win32'?'.exe':''}`,gunzipSync(bytes),true);
   else if(/\.(LICENSE|README)$/.test(a.name))await add('media/FFMPEG-'+a.name.split('.').at(-1),bytes);
   else{const stage=await mkdtemp(join(tmpdir(),'clipforge-native-build-'));try{execFileSync('tar',['--no-same-owner','-xzf',path,'-C',stage]);for(const p of await walk(join(stage,'package')))await add(`node_modules/${a.package}/${p}`,await readFile(join(stage,'package',p)));}finally{await rm(stage,{recursive:true,force:true});}}
  }manifest.targets[target]={platform,arch,files};console.log('Verified native tools:',target);
 }
 const shared=[];for(const p of (await walk(native)).sort()){if(/\.node$/.test(p))throw new Error('Build-machine addon leaked');shared.push([p,digest(await readFile(join(native,p)))]);}manifest.sharedHash=digest(Buffer.from(JSON.stringify(shared)));
 await writeFile(join(payload,'native-manifest.json'),JSON.stringify(manifest,null,2));
}
