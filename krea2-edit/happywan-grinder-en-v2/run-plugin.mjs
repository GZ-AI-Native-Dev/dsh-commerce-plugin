/**
 * 多功能研磨机 20s 英文口播 v2：同 v1 角色与商品，修复 v1 光线偏暗问题——要求明亮通透的日光厨房。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   DRY_RUN=1 node run-plugin.mjs submit   → 只跑规划与闸门，停在 prepared（不提交视频）
 *   node run-plugin.mjs resume <approvalId> → 付费提交（须先经用户确认）
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0860/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0860/package/jobs.mjs';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({
  overrides: {
    videoModel: 'happywan-prime',
    videoGenerationEnabled: true,
    imageTranslationMode: 'off',
  },
}));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phase = process.argv[2] || 'status';
const jobId = 'happywan-grinder-en-v2' + (process.env.JOB_SUFFIX || '');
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
  images: [join(base, 'inputs/1-presenter.png'), join(base, 'inputs/2-product.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: 'Versatile Electric Grinder',
  productDescription: 'Compact electric dry grinder with a brushed stainless steel grinding cup, black side handle, clear plastic viewing lid, polished chrome middle ring and a glossy black motor base with a simple push-control. Stainless steel four-blade unit inside. Grinds coffee beans, fine spices and whole grains. No prices, discounts, ingredients or certifications.',
  presenter: 'ONE adult presenter only: the young man in Image 1 (early twenties, short dark brown textured hair, thick dark eyebrows, light gray heather crew-neck short-sleeve t-shirt, charcoal gray relaxed sweatpants, gray felt slip-on slippers). His outfit and hair stay identical for the whole film. No other person on camera. Setting: a bright airy white kitchen flooded with generous soft daylight from a large side window; white walls, light stone countertop, cheerful luminous morning look. The whole film stays bright, airy and evenly lit — every shot has a lively well-lit exposure, never dim, dark or underexposed, while keeping true-to-life skin texture.',
  voice: 'Adult male, American English, casual and confident, natural pace, like a friend sharing a find',
  requirements: 'English (en-US) UGC commerce ad, 20 seconds. IMPORTANT LIGHTING DIRECTION: bright and airy throughout — generous soft window daylight, luminous white kitchen, natural but lively exposure on face and environment; avoid any dim, moody or underexposed look (the previous take was too dark and is being redone). Keep realistic skin texture and real materials, just well-lit. The planner writes the colloquial English script itself from the product facts (benefit-led, natural spoken English, one short line per shot, max 2.5 words per second of the shot, leave breathing room, do not rush lines) and designs the shot list. Must-have shots, in this order: (a) opening product close-up of the grinder on the counter (voice-over is fine, no face needed); (b) close-up of coffee beans being poured into the stainless steel cup; (c) lid on, he presses the control and the grinder runs with beans visibly grinding; (d) close-up of fine ground coffee when the lid comes off; end with him on camera presenting the grinder. On-camera speaking with face and mouth visible in at least 4 shots including the final shot. Transitions: clean hard cuts with matching object states on both sides; every cut states its type and cut condition; the same beans/grounds state carries across cuts. One man only; same face, hair, outfit in every shot. No music, no burned-in text (subtitles are added later by the plugin).',
  language: 'en-US', durationSec: 20,
  subtitles: false, dryRun: process.env.DRY_RUN === '1',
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
