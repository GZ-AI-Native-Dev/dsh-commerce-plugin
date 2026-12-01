/**
 * Estée Lauder ANR v2 — plugin 0.8.43 replicate / motion + set plate.
 * v2 修正：场景按参考帧逐项重写，并把原片 9.4s 的静帧（人脸/旧商品已模糊）作为
 * [Image 3]「仅环境」参考传入；5 镜拆分，把旋盖单独给一镜，避免 v1 的瓶盖/滴管重复。
 *
 *   node run-plugin-replicate-v2.mjs start [--dry]
 *   node run-plugin-replicate-v2.mjs resume <approvalId>
 *   node run-plugin-replicate-v2.mjs status
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'estee-anr-zh-15s-motion-20261130d';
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
      last = line;
      console.log(`[poll ${new Date().toISOString()}] ${line}`);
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
  'ONE PERSON, SINGLE FULL FRAME: exactly one instance of the woman from [Image 1]; never a second person, never a multi-panel layout.',
  'SET FIDELITY: [Image 3] is a set-and-lighting plate only. Reproduce its plain white walls and ceiling, three small round recessed downlights, the small white-framed window with the pale beige tiled wall under it on the left, the flat white door with a black lever handle on the right and the plain white counter. NEVER copy the person, robe, arms, hands, old perfume bottle or cream jar from [Image 3], and never add a bathtub, faucet, shower hose, toilet, sink basin, mirror frame, towel, wood-grain panel or wood door.',
  'HER COMPLETE OUTFIT IS LOCKED FROM [Image 1] in every shot: aqua scarf, pale aqua sheer long-sleeve top, white lace sleeveless vest, long aqua tiered skirt and cream flats. Never copy clothing from [Image 3] or the reference film.',
  'BOTH bottles are the same two amber Estée Lauder Advanced Night Repair bottles from [Image 2], with the ridged gold collar, off-white dropper bulb, transparent pipette and printed label kept exactly as shown; the used bottle and the sealed second bottle never duplicate, vanish, swap places or change size. The printed label is part of the product and must stay straight and readable; do not paint any sheet layout, caption or other text onto the frame.',
  'CAP STATE IS CONTINUOUS: the gold collar is closed in Shot 1, opens only through the visible unscrewing in Shot 2, stays open through Shot 3 while the loose dropper is in her hand, and closes only through the visible re-tightening in Shot 4. A bottle must never look capped while a loose dropper is still in a hand.',
  'CAMERA IS LOCKED CHEST-UP: phone selfie at chest height, slightly below eye level, medium close-up; never show feet, legs or full body; no push-in, no pull-back, no zoom, no distance change inside or between shots.',
  'No subtitles, no captions, no added on-screen text, no logos drawn over the frame, no music and no BGM; only her native lip-synced Mandarin speech and natural bathroom room tone; no audio from any reference film is reused.'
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
        `${base}/inputs/scene-plate-9.4s.jpg`
      ],
      presenterReferenceId: 1,
      productReferenceId: 2,
      productName: 'Estée Lauder Advanced Night Repair Synchronized Multi-Recovery Complex serum (two bottles)',
      productDescription:
        'Amber rectangular glass serum bottle with a ridged gold collar, off-white rubber dropper bulb and a transparent glass pipette; the printed label reads ESTEE LAUDER / Advanced Night Repair / Synchronized Multi-Recovery Complex. Two identical bottles are shown side by side. Used at night on clean skin: unscrew the dropper collar, squeeze the bulb to draw serum into the pipette, release two drops into the palm, press onto the face, then close the collar.',
      language: 'zh-CN',
      durationSec: 15,
      presenterGender: 'female',
      presenter:
        'a young adult East Asian woman with fair warm-undertone skin, an oval face, dark almond eyes, straight softly arched dark brows, small natural soft-pink lips and long black hair in a single side braid over one shoulder',
      requirements,
      replicateMode: 'motion',
      replicateReferenceVideo: `${base}/inputs/reference-14.9s.mp4`,
      replicateScene: `${base}/scene-and-script/scene-v2.json`,
      replicateScript: `${base}/scene-and-script/script-v2.json`,
      replicateBounds: [0, 3.0, 6.0, 9.0, 12.1, 15.0],
      subtitles: false,
      allowFallbackMulti: false,
      dryRun: dry
    });
    console.log('STARTED ' + JSON.stringify(result));
    await poll(dry ? 20 : 40);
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