/**
 * Estée Lauder ANR 15s Chinese UGC — plugin 0.8.43 replicate / motion.
 * Reference is used for local visual inspection only (scene / light / camera language);
 * demo flow is redesigned for the serum, no reference action chain, mouth rhythm or cut times.
 *
 *   node run-plugin-replicate.mjs start [--dry]
 *   node run-plugin-replicate.mjs resume <approvalId>
 *   node run-plugin-replicate.mjs status
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'estee-anr-zh-15s-motion-20261130c';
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
  'HER COMPLETE OUTFIT IS LOCKED FROM [Image 1] in every shot: aqua scarf, pale aqua sheer long-sleeve top, white lace sleeveless vest, long aqua tiered skirt with white lace and blue floral panels, cream flats. The reference film clothing is never copied.',
  'BOTH bottles are the same two amber Estée Lauder Advanced Night Repair bottles from [Image 2], with the ridged gold collar, off-white dropper bulb, transparent pipette and printed label kept exactly as shown; the used bottle and the sealed second bottle never duplicate, vanish, swap places or change size; never show the reference film perfume bottle or cream jar.',
  'The printed label on the bottle is part of the product and must stay straight and readable exactly as in [Image 2]; do not paint the character-sheet layout, any caption or any other text onto the frame.',
  'CAP STATE IS CONTINUOUS: the gold collar is closed in Shot 1, opens only through the visible unscrewing in Shot 2, and closes only through the visible re-tightening in Shot 3; the pipette always stays attached to the collar.',
  'No subtitles, no captions, no added on-screen text, no logos drawn over the frame, no music and no BGM; only her native lip-synced Mandarin speech and natural bathroom room tone; no audio from any reference film is reused.',
  'Camera distance, height and screen side stay fixed for the whole film; the product labels stay legible, straight and undistorted.'
].join(' ');

const phase = process.argv[2] || 'status';
const dry = process.argv.includes('--dry');
try {
  if (phase === 'start') {
    const result = await jobs.start({
      requestId: jobId,
      adMode: 'replicate',
      images: [`${base}/inputs/character-turnaround.png`, `${base}/inputs/product-duo.webp`],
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
      replicateScene: `${base}/scene-and-script/scene.json`,
      replicateScript: `${base}/scene-and-script/script.json`,
      replicateBounds: [0, 3.5, 7.0, 10.6, 15.0],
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