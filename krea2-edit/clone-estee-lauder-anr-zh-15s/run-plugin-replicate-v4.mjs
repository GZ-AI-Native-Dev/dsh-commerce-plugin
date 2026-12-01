/**
 * Estée Lauder ANR v3 — plugin 0.8.43 replicate / motion.
 * - 场景：ffmpeg 原片 9.4s 静帧原图作为 [Image 3]，提示词只用一句「这是场景」绑定；
 *   不再写长篇排除清单，把提示词预算留给动作与物理。
 * - 物理：首帧两瓶都用本品金环+白球盖好；第二瓶全程不打开/不触碰/不换盖；
 *   使用瓶的盖态链写死；角色运动写成连续路径。
 * - 转场：不传手写 transitions，交由引擎按 ai-transition-prompts skill 设计。
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'estee-anr-zh-15s-motion-20261130f';
const base = '/root/video-make/krea2-edit/clone-estee-lauder-anr-zh-15s';

const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000;
  let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) {
      console.log(`[poll ${new Date().toISOString()}] ${line}`);
      last = line;
    }
    if (s.pendingApproval) {
      console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval));
      return s;
    }
    if (['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'].includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, qualityReport: s.qualityReport }));
      return s;
    }
    if (Date.now() > deadline) {
      console.log('TIMEOUT still ' + line);
      return s;
    }
    await sleep(5000);
  }
}

const requirements = [
  'Exactly one person, the woman from [Image 1]; her outfit is locked piece by piece from [Image 1] and never copied from [Image 3].',
  'Both bottles are from [Image 2]; in the first frame BOTH are closed with the product gold collar and white dropper bulb; the sealed second bottle is never opened, touched, lifted or moved and its cap never changes.',
  'The used bottle cap chain: closed in Shot 1, unscrewed only by the visible rotation in Shot 2, left open through Shot 3 with the loose dropper in her hand, closed only by the visible rotation in Shot 4; a bottle is never capped while a loose dropper is still in a hand.',
  'Camera stays chest-up at a fixed distance and height inside each shot; no push-in, no pull-back, no zoom, never feet or full body.',
  'No subtitles, no captions, no added text, no music or BGM; native lip-synced Mandarin speech and natural room tone only.'
].join(' ');

const phase = process.argv[2] || 'status';
const dry = process.argv.includes('--dry');
try {
  if (phase === 'start') {
    const result = await jobs.start({
      requestId: jobId,
      adMode: 'replicate',
      images: [
        `${base}/inputs/character-turnaround.png`,
        `${base}/inputs/product-duo.webp`,
        `${base}/inputs/scene-9.4s.jpg`
      ],
      presenterReferenceId: 1,
      productReferenceId: 2,
      productName: 'Estée Lauder Advanced Night Repair Synchronized Multi-Recovery Complex serum (two bottles)',
      productDescription:
        'Amber rectangular glass serum bottle with a ridged gold collar, off-white rubber dropper bulb and transparent glass pipette; the printed label reads ESTEE LAUDER / Advanced Night Repair / Synchronized Multi-Recovery Complex. Two identical bottles. Used at night: unscrew the collar, squeeze the bulb to draw serum into the pipette, release two drops into the palm, press onto the face, close the collar.',
      language: 'zh-CN',
      durationSec: 15,
      presenterGender: 'female',
      presenter:
        'a young adult East Asian woman with fair warm-undertone skin, an oval face, dark almond eyes, straight softly arched dark brows, small natural soft-pink lips and long black hair in a single side braid over one shoulder',
      requirements,
      replicateMode: 'motion',
      replicateReferenceVideo: `${base}/inputs/reference-14.9s.mp4`,
      replicateScene: `${base}/scene-and-script/scene-v4.json`,
      replicateScript: `${base}/scene-and-script/script-v4.json`,
      replicateBounds: [0, 3.2, 6.2, 9.4, 12.4, 15.0],
      subtitles: false,
      allowFallbackMulti: false,
      dryRun: dry
    });
    console.log('STARTED ' + JSON.stringify(result));
    await poll(dry ? 25 : 45);
  } else if (phase === 'resume') {
    const approvalId = process.argv[3];
    if (!approvalId) throw new Error('resume 需要 approvalId');
    const result = await jobs.resume({ jobId, approvalId });
    console.log('RESUMED ' + JSON.stringify(result));
    await poll(60);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) {
  console.error('ERROR ' + (e?.stack || e?.message || e));
  process.exitCode = 1;
} finally {
  jobs.close();
}