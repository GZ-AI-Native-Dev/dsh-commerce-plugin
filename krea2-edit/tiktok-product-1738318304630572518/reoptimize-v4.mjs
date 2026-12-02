/**
 * 沿用 v4 任务的规划/台词与原生编译提示词，只重跑 wan3-pe 优化（改进后的指令），
 * 过提示词闸门后按插件审批协议重新进入视频闸门（不重新规划）。
 * 用法：node reoptimize-v4.mjs   （须从 /root/video-make 运行）
 */
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { writeFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const jobId = 'dryshampoo-th-plugin-commerce-15s-v4';
const outDir = '/root/video-make/krea2-edit/tiktok-product-1738318304630572518/outputs-plugin-gy';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));

try {
  const c = await jobs.config();
  const job = await jobs.read(c, jobId);
  if (job.status !== 'awaiting_approval' || job.stage !== 'native_ugc_video_submit') throw new Error('v4 not at video gate: ' + job.status + '/' + job.stage);
  const promptText = job.nativePrompt || readFileSync(job.promptPath, 'utf8');
  const ctx = { ...c, usageJob: job, persistUsage: () => jobs.save(c, job) };
  job.wan3Prompt = await jobs.engine.optimizeWan3Prompt(ctx, { ...job, nativePrompt: promptText }, null);
  const gate = spawnSync(process.execPath, ['/root/video-make/scripts/gate-video-prompt.mjs', '/dev/stdin', '--strict', '--wan3pe', '--lipsync', '--single-person'], { input: job.wan3Prompt, encoding: 'utf8' });
  writeFileSync(outDir + '/prompt-v4-reoptimized.txt', job.wan3Prompt);
  console.log((gate.stdout + gate.stderr).trim());
  if (gate.status !== 0) throw new Error('re-optimized prompt failed gate; job not touched');
  for (const t of ['柔·醒免洗洗发巾', '速干清爽去油', '无需水洗', 'lululemonster']) if (!job.wan3Prompt.includes(t)) throw new Error('packaging text missing: ' + t);
  delete job.pendingApproval;
  await jobs.save(c, job);
  jobs.launch(c, job);
  for (let i = 0; i < 60; i++) {
    await sleep(5000);
    const s = await jobs.status({ jobId });
    if (s.status === 'awaiting_approval' && s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); break; }
    if (['failed', 'done'].includes(s.status)) { console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error })); break; }
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
