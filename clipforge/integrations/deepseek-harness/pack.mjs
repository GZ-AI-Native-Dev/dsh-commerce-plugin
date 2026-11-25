import { cp, mkdir, mkdtemp, readFile, writeFile, rm, rename, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildNative } from './build-native.mjs';
const root=dirname(fileURLToPath(import.meta.url)),sourceRoot=resolve(root,'../..');
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));const destination=resolve(process.argv[2]||root);
execFileSync(join(sourceRoot,'node_modules/.bin/esbuild'),[join(root,'native-engine.mjs'),'--bundle','--platform=node','--format=esm','--target=node22','--external:./native-runtime.mjs','--external:./runtime-options.mjs','--external:playwright',`--outfile=${join(root,'engine.mjs')}`],{stdio:'inherit'});
const stage=await mkdtemp(join(tmpdir(),'clipforge-native-package-'));try{const payload=join(stage,'package');await mkdir(payload);
 for(const path of ['index.mjs','reference-set.mjs','reference-images.mjs','replicate-live.mjs','runtime-options.mjs','host-config.mjs','config.mjs','model-config-check.mjs','preferences.mjs','languages.json','jobs.mjs','engine.mjs','native-runtime.mjs','product-images.mjs','cli.mjs','client.js','package.json','dsh-plugin.json','cordis.patch.yml','README.md','LICENSE','skills'])await cp(join(root,path),join(payload,path),{recursive:true});
 await mkdir(join(payload,'runtime'));for(const name of ['gate-video-prompt.mjs','gate-dialogue.mjs','transcribe-local.mjs'])await cp(join(sourceRoot,'../scripts',name),join(payload,'runtime',name));
 const catalog=JSON.parse(await readFile(join(root,'languages.json'),'utf8'));const client=await readFile(join(payload,'client.js'),'utf8');await writeFile(join(payload,'client.js'),client.replace(/const languages = .*?;\n/,`const languages = ${JSON.stringify(catalog)};\n`));
 const dependencyRoots=[join(root,'node_modules'),join(sourceRoot,'node_modules'),join(sourceRoot,'../node_modules'),join(sourceRoot,'../openmotion/node_modules')];
 async function dependencySource(name){for(const base of dependencyRoots){const candidate=join(base,name);try{if((await stat(join(candidate,'package.json'))).isFile())return candidate;}catch{}}throw new Error('Packaged dependency not installed: '+name);}
 const bundled=new Set();async function dependency(name){if(bundled.has(name))return;bundled.add(name);const source=await dependencySource(name),meta=JSON.parse(await readFile(join(source,'package.json'),'utf8'));await mkdir(dirname(join(payload,'node_modules',name)),{recursive:true});await cp(source,join(payload,'node_modules',name),{recursive:true,dereference:true});for(const dep of Object.keys(meta.dependencies||{}))await dependency(dep);}
 for(const name of Object.keys(pkg.dependencies||{}))await dependency(name);await buildNative(payload,sourceRoot);
 await mkdir(destination,{recursive:true});const archive=join(destination,`${pkg.name}-${pkg.version}-universal.tgz`);execFileSync('tar',['-I','gzip -1','-cf',archive+'.tmp','-C',stage,'package']);await rename(archive+'.tmp',archive);console.log(archive);
}finally{await rm(stage,{recursive:true,force:true});}
