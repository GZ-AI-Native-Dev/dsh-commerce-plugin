import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { readFileSync } from 'node:fs';
const jobId='dryshampoo-th-plugin-commerce-15s-v4', F='/root/video-make/krea2-edit/tiktok-product-1738318304630572518/outputs-plugin-gy/prompt-v4-reoptimized.txt';
const jobs=new CommerceJobs(()=>resolveStandaloneConfig({overrides:{imageTranslationMode:'off'}}));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
try{const c=await jobs.config();const job=await jobs.read(c,jobId);
if(job.status!=='awaiting_approval')throw new Error('status '+job.status);
job.wan3Prompt=readFileSync(F,'utf8');delete job.pendingApproval;await jobs.save(c,job);jobs.launch(c,job);
for(let i=0;i<60;i++){await sleep(5000);const s=await jobs.status({jobId});if(s.status==='awaiting_approval'&&s.pendingApproval){console.log('PENDING_APPROVAL '+JSON.stringify(s.pendingApproval));break;}if(['failed','done'].includes(s.status)){console.log('TERMINAL '+JSON.stringify({status:s.status,stage:s.stage,error:s.error}));break;}}
}catch(e){console.error('ERROR '+(e?.stack||e?.message||e));process.exitCode=1;}finally{jobs.close();}
