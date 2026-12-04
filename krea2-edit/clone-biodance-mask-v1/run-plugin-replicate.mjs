/**
 * 复刻 mmexport1796177844677.mp4：走 ClipForge 插件 0.8.58「replicate / motion」流程。
 * 任务参数读本目录 task.json。
 *
 * 用法：node run-plugin-replicate.mjs scene | submit | resume <approvalId> | status
 *   scene  = 第一步：只抽参考片目检帧，返回 needsScene（不写稿、不提交）
 *   submit = 第二步：目检后手写 scene/script/bounds + replicateSceneFrame，走到付费审批暂停
 *   resume = 用户确认付费后继续
 */
import { resolveStandaloneConfig } from '/tmp/cf-0858fix/package-r4/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0858fix/package-r4/package/jobs.mjs';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const task = JSON.parse(readFileSync(join(base, 'task.json'), 'utf8'));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phase = process.argv[2] || 'status';
const suffix = { scene: '-s1', submit: '-s5', resume: '-s5', status: '-s5' }[phase] + (process.env.JOB_SUFFIX || '');
const jobId = task.job + suffix;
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
  adMode: 'replicate',
  images: [join(base, 'inputs/character.png'), join(base, 'inputs', task.productImage)],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: task.productName, productDescription: task.productDescription,
  productUsageNotes: task.productUsageNotes,
  language: task.language || 'zh-CN', durationSec: task.durationSec, presenterGender: 'female',
  presenter: task.presenter, outfitDescription: task.outfit,
  requirements: task.requirements,
  replicateMode: 'motion', replicateReferenceVideo: join(base, 'inputs/reference-video.mp4'),
  subtitles: false, allowFallbackMulti: false, dryRun: process.env.DRY_RUN === '1'
};

try {
  if (phase === 'scene') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(20);
    const rc = s.replicateRefCheck || s.refCheckFrames;
    if (rc) console.log('REF_CHECK ' + JSON.stringify(rc, null, 1));
  } else if (phase === 'submit') {
    // 手写五段式全文（≤10000 字符）原样提交：插件不编译、不优化，只跑闸门。
    const r = await jobs.start({ requestId: jobId, ...common,
      replicatePrompt: join(base, 'prompt-v4/prompt.txt'),
      replicateScript: join(base, 'prompt-v4/script.json'),
      replicateBounds: task.bounds,
      replicateSceneFrame: task.sceneFrame });
    console.log('STARTED ' + JSON.stringify(r));
    await poll(60);
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(90);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport, replicateRefCheck: s.replicateRefCheck }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
