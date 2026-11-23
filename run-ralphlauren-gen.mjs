#!/usr/bin/env node
// 复用已 dry-run 的 job（抓取/规划/wan3-pe 已完成），翻 dryRun=false 后 resume，真正提交 Wan 3 生成 15 秒时尚广告。
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { readFile, writeFile } from 'node:fs/promises';

const c = await resolveStandaloneConfig({ profileFile: '/root/video-make/test6/clipforge.profile.yml' });
const id = 'pdp-ralphlauren-jacket-001';
const jobFile = '/root/video-make/test6/jobs/' + id + '.json';
const job = JSON.parse(await readFile(jobFile, 'utf8'));
if (job.input.dryRun) { job.input.dryRun = false; await writeFile(jobFile, JSON.stringify(job)); console.log('flipped dryRun=false'); }
console.log('ready to resume:', { status: job.status, stage: job.stage, hasPlan: !!job.plan, hasWan3: !!job.wan3Prompt, videoGen: c.videoGenerationEnabled });

const jobs = new CommerceJobs(async () => c, { publishFile: async () => undefined });
try {
  const r = await jobs.resume({ jobId: id });
  console.log('resume:', JSON.stringify(r));
  for (;;) {
    const s = await jobs.status({ jobId: id });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done', 'needs_review', 'blocked', 'failed', 'interrupted'].includes(s.status)) break;
    await new Promise(r2 => setTimeout(r2, 20_000));
  }
  const final = JSON.parse(await readFile(jobFile, 'utf8'));
  console.log('final:', JSON.stringify({ status: final.status, stage: final.stage, error: final.error, videoTaskId: final.videoTaskId, videoPath: final.videoPath, nativeVideoPath: final.nativeVideoPath, quality: final.quality }, null, 1));
} finally { jobs.close(); }
