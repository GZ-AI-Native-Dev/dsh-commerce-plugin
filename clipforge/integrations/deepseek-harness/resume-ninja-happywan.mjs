import { resolveStandaloneConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';
import { copyFileSync, mkdirSync } from 'node:fs';

const jobId = 'ninja-blender-zh-30s-happywan-v2';
const approvalId = process.argv[2];
if (!approvalId) throw new Error('usage: node resume-ninja-happywan.mjs <approvalId>');

const jobs = new CommerceJobs(() =>
  resolveStandaloneConfig({
    overrides: {
      videoModel: 'happywan-prime',
      videoGenerationEnabled: true,
      imageTranslationMode: 'off',
    },
  })
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r = await jobs.resume({ jobId, approvalId });
console.log('RESUMED ' + JSON.stringify(r));

let last = '';
for (let i = 0; i < 720; i++) {
  await sleep(5000);
  const s = await jobs.status({ jobId });
  const line = `${s.status} / ${s.stage || ''}`;
  if (line !== last) { last = line; console.log(`[${new Date().toISOString()}] ${line}`); }
  if (['done', 'failed', 'cancelled', 'interrupted'].includes(s.status)) {
    if (s.videoPath) {
      mkdirSync('/root/video-make/krea2-edit/ninja-blender-happywan-30s-v2/outputs', { recursive: true });
      copyFileSync(s.videoPath, '/root/video-make/krea2-edit/ninja-blender-happywan-30s-v2/outputs/final.mp4');
      console.log('COPIED /root/video-make/krea2-edit/ninja-blender-happywan-30s-v2/outputs/final.mp4');
    }
    console.log('TERMINAL ' + JSON.stringify({
      status: s.status, stage: s.stage, error: s.error, videoPath: s.videoPath,
      subtitlesBurned: s.subtitlesBurned, quality: s.quality,
      qualityReport: s.qualityReport ? { status: s.qualityReport.status, issues: s.qualityReport.issues, dialogue: s.qualityReport.dialogue } : null,
      warnings: s.warnings,
    }, null, 2).slice(0, 12000));
    break;
  }
}
jobs.close();