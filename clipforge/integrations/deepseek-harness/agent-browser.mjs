import {resolveRuntimeOptions,timedSignal} from './runtime-options.mjs';
// Portable browser-backed product ingestion. Each task owns an isolated browser context.
// Playwright 只在需要抓商品链接时加载：它是插件里最重的一组依赖，启动时不该为它付内存和解析成本。
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { assertPublicUrl } from '../../src/lib/ssrf-guard.ts';
import { UNIVERSAL_EXTRACT_JS, REAL_CHROME_UA, buildImagePlan, isAllowedBrowserImageUrl, sniffImageExt } from '../../src/lib/agent-browser-scrape.ts';
const run = promisify(execFile);
let installation, chromiumLoader;
async function chromium() {
  chromiumLoader ||= import('playwright').then(module => module.chromium);
  return chromiumLoader;
}
async function launch(runtime=resolveRuntimeOptions()) {
  const chromiumApi = await chromium();
  const executablePath = process.env.CLIPFORGE_BROWSER_EXECUTABLE;
  const options = { headless:true, timeout:runtime.browserTimeoutMs, ...(process.getuid?.()===0?{args:['--no-sandbox']}:{}), ...(executablePath?{executablePath}:{channel:'chromium'}) };
  if (!executablePath && !existsSync(chromiumApi.executablePath())) {
    const require = createRequire(import.meta.url);
    installation ||= run(process.execPath,[join(dirname(require.resolve('playwright/package.json')),'cli.js'),'install','chromium'],{timeout:runtime.browserInstallTimeoutMs,maxBuffer:2*1024*1024}).catch(e=>{installation=undefined;throw new Error('浏览器安装失败，请检查网络或设置 CLIPFORGE_BROWSER_EXECUTABLE', {cause:e});});
    await installation;
  }
  return chromiumApi.launch(options);
}
export { launch as launchBrowser };
export async function scrapeProductViaAgentBrowser(url, { signal, timeoutMs, runtime, maxImages=60, launchBrowser=launch, validateUrl=assertPublicUrl } = {}) {
  runtime=resolveRuntimeOptions(runtime);
  await validateUrl(url);signal?.throwIfAborted();
  const workDir=await mkdtemp(join(tmpdir(),'clipforge-browser-'));
  let browser,context;
  const aborted=()=>{void browser?.close().catch(()=>{});};
  const deadline=timedSignal(signal,timeoutMs??runtime.browserTimeoutMs);
  deadline.addEventListener('abort',aborted,{once:true});
  try {
    browser=await launchBrowser(runtime);deadline.throwIfAborted();
    context=await browser.newContext({userAgent:REAL_CHROME_UA,viewport:{width:1280,height:900},serviceWorkers:'block'});
    // Re-check every redirect rather than allowing a public URL to navigate to an intranet.
    await context.route('**/*',async route=>{
      try {await validateUrl(route.request().url());const response=await route.fetch({maxRedirects:0,timeout:runtime.browserRequestTimeoutMs});await route.fulfill({response});}
      catch {await route.abort().catch(()=>{});}
    });
    const page=await context.newPage();
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:runtime.browserNavigationTimeoutMs});
    await page.waitForLoadState('networkidle',{timeout:runtime.browserIdleTimeoutMs}).catch(()=>{});
    // Trigger lazy product/gallery content without scrolling an unbounded recommendation feed.
    await page.evaluate(()=>window.scrollTo(0,Math.min(document.body.scrollHeight,1800)));
    await page.waitForTimeout(runtime.browserSettleMs);
    const extracted=JSON.parse(await page.evaluate(UNIVERSAL_EXTRACT_JS));
    if(extracted.challenged)throw new Error(`商品页需要验证或被站点拦截（${extracted.challengeKind||'verification_required'}），请上传商品图或在可访问该页面的网络重试`);
    const hosts=extracted.imageHosts||[];
    const plan=buildImagePlan(extracted).filter(p=>isAllowedBrowserImageUrl(p.url,url,hosts)).slice(0,maxImages);
    if(!plan.length)throw new Error('浏览器未发现当前商品图片，请直接上传商品图');
    const files=[];let total=0;await mkdir(join(workDir,'images'));
    for(const item of plan){
      deadline.throwIfAborted();
      try {
        let imageUrl=item.url,response;
        for(let hop=0;hop<5;hop++){
          await validateUrl(imageUrl);
          response=await context.request.get(imageUrl,{maxRedirects:0,timeout:runtime.browserRequestTimeoutMs,headers:{Referer:page.url()}});
          if(response.status()>=300&&response.status()<400){const location=response.headers().location;await response.dispose();response=undefined;if(!location)break;imageUrl=new URL(location,imageUrl).href;continue;}break;
        }
        if(!response)continue;
        try {
          if(!response.ok()||Number(response.headers()['content-length'])>20*1024*1024)continue;
          const bytes=await response.body();if(!bytes.length||bytes.length>20*1024*1024)continue;
          if(!sniffImageExt(bytes)&&!/^GIF8[79]a/.test(bytes.toString('ascii',0,6)))continue;
          total+=bytes.length;if(total>60*1024*1024)throw new Error('商品图片总量超过60MB');
          const tmpPath=join(workDir,'images',item.name+'.img');await writeFile(tmpPath,bytes);files.push({...item,tmpPath});
        }finally{await response.dispose();}
      }catch(error){if(deadline.aborted||total>60*1024*1024)throw error;}
    }
    if(!files.length)throw new Error('商品图片下载失败，请上传商品图');
    return {extracted,plan,files,workDir};
  }catch(error){await rm(workDir,{recursive:true,force:true});throw error;}
  finally{deadline.removeEventListener('abort',aborted);await context?.close().catch(()=>{});await browser?.close().catch(()=>{});}
}
