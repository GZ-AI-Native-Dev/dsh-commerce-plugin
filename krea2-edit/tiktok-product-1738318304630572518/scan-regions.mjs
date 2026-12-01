import { NativeEngine } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/engine.mjs';
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { copyFileSync, writeFileSync } from 'node:fs';
const ID='1738318304630572518';
const regions=process.argv.slice(2);
const c=await resolveStandaloneConfig({overrides:{imageTranslationMode:'off'}});
const engine=new NativeEngine();
try{
  for(const r of regions){
    const url=`https://shop.tiktok.com/${r}/pdp/p/${ID}`;
    try{
      const s=await engine.scrapeBrowser(url,{signal:new AbortController().signal,maxImages:60,runtime:c.runtime});
      if(!s.files.length){console.log(`${r}: no images (${(s.extracted.title||'').slice(0,60)})`);continue;}
      const files=[];
      for(const [i,f] of s.files.entries()){const name=`${r}-${String(i+1).padStart(2,'0')}.png`;copyFileSync(f.tmpPath,`/root/video-make/krea2-edit/tiktok-product-1738318304630572518/images/${name}`);files.push({name,url:f.url||null});}
      writeFileSync('/root/video-make/krea2-edit/tiktok-product-1738318304630572518/inventory.json',JSON.stringify({url,region:r,product:s.extracted,plan:s.plan,files},null,2));
      console.log(`FOUND ${r}: ${(s.extracted.title||'').slice(0,100)} | ${s.files.length} images | ${(s.extracted.priceText||'')}`);break;
    }catch(e){console.log(`${r}: ${String(e.message).slice(0,100)}`);}
  }
}finally{await engine.close?.();}
