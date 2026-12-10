import { readFile, writeFile, mkdir, mkdtemp, cp, rename, rm, chmod } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { DEFAULT_BASE } from './registry.mjs';
import { readTar } from './native-archive.mjs';
const root=dirname(fileURLToPath(import.meta.url));
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function assertNativeBinary(bytes,platform,arch,name='binary') {
 let cpu;
 if(platform==='win32'){const o=bytes.length>=64?bytes.readUInt32LE(60):bytes.length;if(bytes.toString('ascii',0,2)==='MZ'&&o+26<=bytes.length&&bytes.toString('ascii',o,o+4)==='PE\0\0'&&bytes.readUInt16LE(o+24)===0x20b)cpu=({0x8664:'x64',0xaa64:'arm64'})[bytes.readUInt16LE(o+4)];}
 else if(platform==='linux'){if(bytes.length>=20&&bytes.subarray(0,4).equals(Buffer.from([127,69,76,70]))&&bytes[4]===2&&bytes[5]===1)cpu=({62:'x64',183:'arm64'})[bytes.readUInt16LE(18)];}
 else if(platform==='darwin'){if(bytes.length>=8&&bytes.readUInt32LE(0)===0xfeedfacf)cpu=({16777223:'x64',16777228:'arm64'})[bytes.readUInt32LE(4)];}
 if(cpu!==arch)throw new Error(`${name}: invalid ${platform}/${arch} binary`);
}
export function selectNativeTarget(manifest,platform=process.platform,arch=process.arch){
 const key=`${platform}-${arch}`;if(!manifest.targets[key])throw new Error(`Unsupported platform ${key}`);
 if(platform==='linux'&&process.platform==='linux'){const glibc=process.report.getReport().header.glibcVersionRuntime;if(!glibc||Number(glibc.split('.')[0])<2||Number(glibc.split('.')[0])===2&&Number(glibc.split('.')[1])<26)throw new Error('Requires glibc >= 2.26');}
 return {key,...manifest.targets[key]};
}
// Host instance reuse: on Windows, loading two different sharp versions in one host process makes the
// second load bind its imports against the first libvips-42.dll (LoadLibrary dedupes by DLL base name)
// -> ERR_DLOPEN_FAILED "The specified procedure could not be found". Requiring the host's own sharp
// file returns the module Node already caches for the host, so both sides share one native copy no
// matter which sharp version the harness ships. Probing only works where a host install is resolvable
// (Electron resources path, or a node executable bundled beside its node_modules); otherwise the
// bundled copy loads and must match the host version (see build-native.mjs).
export function hostModuleBases(execPath=process.execPath,resourcesPath=process.resourcesPath){
 const bases=[];
 if(resourcesPath){
  bases.push(join(resourcesPath,'app.asar.unpacked','dsh','node_modules'));
  bases.push(join(resourcesPath,'dsh','node_modules'));
 }
 bases.push(join(dirname(execPath),'node_modules'));
 return [...new Set(bases)];
}
export function loadHostSharp(bases=hostModuleBases()){
 for(const base of bases){
  try{
   const sharp=createRequire(join(base,'package.json'))('sharp');
   if(typeof sharp==='function')return sharp; // a broken host copy throws or is not callable -> next base
  }catch{}
 }
 return null;
}
// Installs that carry no native-assets download the platform's archive by name from the plugin source, then the
// manifest checks below still apply.
export const assetBases = (version, base = DEFAULT_BASE) => [`${base}/native/${version}`];
const ASSET_TIMEOUT_MS = 15 * 60 * 1000;
const pending=new Map();
export async function prepareNativeRuntime(packageRoot=root,cacheRoot=process.env.CLIPFORGE_RUNTIME_CACHE||join(homedir(),'.dsh','clipforge-native'),{fetchImpl=fetch,bases=assetBases}={}){
 let raw;try{raw=await readFile(join(packageRoot,'native-manifest.json'));}catch(e){if(e.code!=='ENOENT')throw e;throw new Error(`Native runtime assets missing (no native-manifest.json in ${packageRoot}). The source tree is not a runnable runtime: run 'node build-native.mjs' to materialize bundled sharp/ffmpeg into it, or use the packaged plugin (pnpm pack:bundle).`);}const manifest=JSON.parse(raw);const target=selectNativeTarget(manifest);
 const dest=join(cacheRoot,`${manifest.version}-${target.key}-${digest(raw).slice(0,16)}`);
 if(pending.has(dest))return pending.get(dest);
 const work=(async()=>{
  const safe=p=>{if(!p||p.startsWith('/')||/[\\:]/.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'))throw new Error('Invalid native asset path');return join(dest,p)};
  // The platform's files arrive in one archive, kept beside the plugin or downloaded by name and checked as a whole.
  const packed=async name=>{try{return await readFile(join(packageRoot,'native-assets',name));}catch(e){if(e.code!=='ENOENT')throw e;return null;}};
  const entries=async()=>{
   const name=target.archive?.name;if(!/^[a-z0-9._-]+$/.test(name??''))throw new Error('Native manifest names no archive for this platform');
   let bytes=await packed(name);
   if(!bytes){let failure=null;
    for(const base of bases(manifest.version)){try{
     const response=await fetchImpl(`${base}/${name}`,{signal:AbortSignal.timeout(ASSET_TIMEOUT_MS),headers:{accept:'application/octet-stream'}});
     if(!response.ok)throw new Error(`HTTP ${response.status}`);bytes=Buffer.from(await response.arrayBuffer());break;
    }catch(e){failure=e;}}
    if(!bytes)throw new Error(`Native archive ${name} was not found next to the plugin and could not be downloaded (${failure?.message||'no source'}). The FFmpeg and image components are missing: install the packaged plugin, or check the network.`);}
   if(digest(bytes)!==target.archive.sha256)throw new Error('Native archive checksum mismatch');
   return readTar(gunzipSync(bytes));
  };
  async function verify(){const marker=JSON.parse(await readFile(join(dest,'manifest.json'),'utf8'));if(marker.hash!==digest(raw))throw new Error('Native cache identity mismatch');for(const f of target.files)if(digest(await readFile(safe(f.path)))!==f.sha256)throw new Error('Native cache checksum mismatch');}
  try{await verify();}catch(e){if(e.code!=='ENOENT')throw e;await mkdir(cacheRoot,{recursive:true,mode:0o700});const stage=await mkdtemp(join(cacheRoot,'.preparing-'));try{
   const files=await entries();
   await cp(join(packageRoot,'native'),stage,{recursive:true});
   for(const f of target.files){safe(f.path);if(!/^[a-f0-9]{64}$/.test(f.sha256))throw new Error('Invalid native digest');if(!files.has(f.path))throw new Error(`Native archive has no ${f.path}`);const bytes=files.get(f.path);if(digest(bytes)!==f.sha256)throw new Error('Native checksum mismatch');if(f.native)assertNativeBinary(bytes,target.platform,target.arch,f.path);const path=join(stage,f.path);await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);await chmod(path,f.executable?0o755:0o644);}
   await writeFile(join(stage,'manifest.json'),JSON.stringify({hash:digest(raw)}));try{await rename(stage,dest);}catch(e){if(!['EEXIST','ENOTEMPTY','EPERM'].includes(e.code))throw e;await verify();}
  }finally{await rm(stage,{recursive:true,force:true});}}
  const require=createRequire(join(dest,'package.json'));const host=loadHostSharp();return {sharp:host||require('sharp'),sharpSource:host?'host':'bundled',ffmpeg:join(dest,'media',process.platform==='win32'?'ffmpeg.exe':'ffmpeg'),ffprobe:join(dest,'media',process.platform==='win32'?'ffprobe.exe':'ffprobe'),directory:dest};
 })();pending.set(dest,work);try{return await work;}catch(e){pending.delete(dest);throw e;}
}
