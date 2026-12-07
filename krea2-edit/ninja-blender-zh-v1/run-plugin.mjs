/**
 * Ninja 破壁机 20s 中文口播：插件 0.8.60 口播模式 + 手写五段式全文（wan3-gate-rules）。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   DRY_RUN=1 node run-plugin.mjs submit   → 只跑闸门，停在 prepared（不提交 wan3）
 *   node run-plugin.mjs resume <approvalId> → 付费提交（须先经用户确认）
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0860/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0860/package/jobs.mjs';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const script = JSON.parse(readFileSync(join(base, 'script.json'), 'utf8'));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phase = process.argv[2] || 'status';
const jobId = 'ninja-blender-zh-v2' + (process.env.JOB_SUFFIX || '');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); return s; }
    if (TERMINAL.includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings }, null, 1));
      if (s.videoPath) { mkdirSync(join(base, 'outputs'), { recursive: true }); copyFileSync(s.videoPath, join(base, 'outputs/final.mp4')); console.log('COPIED ' + join(base, 'outputs/final.mp4')); }
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

const common = {
  adMode: 'commerce',
  images: [join(base, 'inputs/1-character.png'), join(base, 'inputs/2-product.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: 'Ninja 破壁机',
  language: 'zh-CN', durationSec: 20, presenterGender: 'female',
  subtitles: false, dryRun: process.env.DRY_RUN === '1',
  replicatePrompt: join(base, 'prompt.txt'),
  replicateScript: join(base, 'script.json'),
  replicateBounds: [0, 3.8, 7.6, 11.4, 15.5, 20],
  replicateScriptReview: 'flag',
};

try {
  if (phase === 'submit') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(30);
    if (s.status === 'prepared') console.log('PREPARED ' + JSON.stringify({ next: s.next, promptPath: s.promptPath, planPath: s.planPath }));
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(90);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
