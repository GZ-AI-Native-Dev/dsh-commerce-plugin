import { cp, mkdir, mkdtemp, readFile, writeFile, rm, rename, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildNative } from './build-native.mjs';
import { sanitizeVendoredManifests, verifyClosure } from './pack-closure.mjs';
const root=dirname(fileURLToPath(import.meta.url)),sourceRoot=resolve(root,'../..');
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));const destination=resolve(process.argv[2]||root);
const uiBaseIndex=process.argv.indexOf('--ui-base');
if(uiBaseIndex!==-1){
 const baseArg=process.argv[uiBaseIndex+1];if(!baseArg)throw new Error('--ui-base requires an existing universal archive');
 const base=resolve(baseArg),archive=join(destination,`dsh-commerce-plugin-${pkg.version}-universal.tgz`);
 try{await stat(archive);throw new Error('Refusing to overwrite existing archive: '+archive);}catch(e){if(e.code!=='ENOENT')throw e;}
 const entries=execFileSync('tar',['-tzf',base],{encoding:'utf8',maxBuffer:32*1024*1024}).trim().split('\n');
 if(entries.some(path=>!path.startsWith('package/')||path.split('/').includes('..')))throw new Error('Invalid base archive layout');
 const stage=await mkdtemp(join(tmpdir(),'clipforge-ui-package-'));
 try{
  execFileSync('tar',['--no-same-owner','-xzf',base,'-C',stage]);
  const payload=join(stage,'package'),metaPath=join(payload,'package.json');
  const meta=JSON.parse(await readFile(metaPath,'utf8'));
  if(meta.name!==pkg.name||meta.version===pkg.version)throw new Error('UI update requires the same plugin and a new version');
  meta.version=pkg.version;await writeFile(metaPath,JSON.stringify(meta,null,2)+'\n');
  const manifestPath=join(payload,'dsh-plugin.json'),manifest=JSON.parse(await readFile(manifestPath,'utf8'));
  manifest.version=pkg.version;await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  const catalog=JSON.parse(await readFile(join(payload,'languages.json'),'utf8'));
  const client=await readFile(join(root,'client.js'),'utf8');
  await writeFile(join(payload,'client.js'),client.replace(/const languages = .*?;\n/,`const languages = ${JSON.stringify(catalog)};\n`));
  await mkdir(destination,{recursive:true});
  execFileSync('tar',['-I','gzip -1','-cf',archive+'.tmp','-C',stage,'package']);
  await rename(archive+'.tmp',archive);console.log(archive);
 }finally{await rm(stage,{recursive:true,force:true});}
 process.exit(0);
}
execFileSync(join(sourceRoot,'node_modules/.bin/esbuild'),[join(root,'native-engine.mjs'),'--bundle','--platform=node','--format=esm','--target=node22','--external:./native-runtime.mjs','--external:./runtime-options.mjs','--external:./rsi/lessons.mjs','--external:playwright',`--outfile=${join(root,'engine.mjs')}`],{stdio:'inherit'});
const stage=await mkdtemp(join(tmpdir(),'clipforge-native-package-'));try{const payload=join(stage,'package');await mkdir(payload);
 for(const path of ['index.mjs','reference-set.mjs','reference-images.mjs','replicate-live.mjs','runtime-options.mjs','host-config.mjs','config.mjs','model-config-check.mjs','preferences.mjs','languages.json','jobs.mjs','engine.mjs','registry.mjs','update.mjs','native-runtime.mjs','native-archive.mjs','product-images.mjs','cli.mjs','client.js','rsi','show','show-template.html','transition-show.mjs','show-pip-template.html','pip-show.mjs','package.json','dsh-plugin.json','cordis.patch.yml','README.md','LICENSE','icon.svg','skills','locale','docs/detail.zh.md','docs/detail.en.md','docs/banner.zh.jpg','docs/banner.en.jpg','docs/icon.png','showcase','screenshots.json'])await cp(join(root,path),join(payload,path),{recursive:true});
  // The install repository links HISTORY.md from its README; generate it from README's version records so the two
  // never drift apart.
  {
    const readmeText=await readFile(join(payload,'README.md'),'utf8');
    const marker='## 版本记录';
    const markerAt=readmeText.indexOf(marker);
    if(markerAt===-1)throw new Error('README.md has no version records to generate HISTORY.md from');
    await writeFile(join(payload,'HISTORY.md'),`# 版本记录\n\n本文件由打包脚本从 README.md 的「版本记录」一节生成，发版时只需更新 README.md。\n\n${readmeText.slice(markerAt).trim()}\n`);
  }
 await mkdir(join(payload,'runtime'));for(const name of ['gate-video-prompt.mjs','gate-dialogue.mjs','transcribe-local.mjs'])await cp(join(sourceRoot,'../scripts',name),join(payload,'runtime',name));
 // The dependencies are inside the archive's node_modules. pnpm ignores bundledDependencies and asks the registry
 // for each declared dependency, so the published manifest declares none.
 const {dependencies,bundledDependencies,bundleDependencies,...published}=pkg;await writeFile(join(payload,'package.json'),JSON.stringify(published,null,2)+'\n');
const catalog=JSON.parse(await readFile(join(root,'languages.json'),'utf8'));const client=await readFile(join(payload,'client.js'),'utf8');await writeFile(join(payload,'client.js'),client.replace(/const languages = .*?;\n/,`const languages = ${JSON.stringify(catalog)};\n`));
 const dependencyRoots=[join(root,'node_modules'),join(sourceRoot,'node_modules'),join(sourceRoot,'../node_modules'),join(sourceRoot,'../openmotion/node_modules')];
 async function dependencySource(name){for(const base of dependencyRoots){const candidate=join(base,name);try{if((await stat(join(candidate,'package.json'))).isFile())return candidate;}catch{}}throw new Error('Packaged dependency not installed: '+name);}
 const bundled=new Set();async function dependency(name){if(bundled.has(name))return;bundled.add(name);const source=await dependencySource(name),meta=JSON.parse(await readFile(join(source,'package.json'),'utf8'));await mkdir(dirname(join(payload,'node_modules',name)),{recursive:true});await cp(source,join(payload,'node_modules',name),{recursive:true,dereference:true});for(const dep of Object.keys(meta.dependencies||{}))await dependency(dep);}
 for(const name of Object.keys(pkg.dependencies||{}))await dependency(name);await buildNative(payload,sourceRoot);await sanitizeVendoredManifests(join(payload,'node_modules'));await verifyClosure(join(payload,'node_modules'),join(payload,'package.json'));
 await mkdir(destination,{recursive:true});const archive=join(destination,`dsh-commerce-plugin-${pkg.version}-universal.tgz`);execFileSync('tar',['-I','gzip -1','-cf',archive+'.tmp','-C',stage,'package']);await rename(archive+'.tmp',archive);console.log(archive);
}finally{await rm(stage,{recursive:true,force:true});}
