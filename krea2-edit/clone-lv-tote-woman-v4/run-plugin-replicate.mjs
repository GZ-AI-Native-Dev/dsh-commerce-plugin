/**
 * LV Tote V4：走宿主已安装的 ClipForge 0.8.43「复刻爆款视频 / motion」。
 * 修复：4-5s 提手不放下；镜头 3 不拉全身广角；全片肤色/曝光锁一致。
 *
 * 用法：
 *   node run-plugin-replicate.mjs start
 *   node run-plugin-replicate.mjs resume <approvalId>
 *   node run-plugin-replicate.mjs status
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'lv-tote-v4-motion-20261130';
const base = '/root/video-make/krea2-edit/clone-lv-tote-woman';
const v4 = '/root/video-make/krea2-edit/clone-lv-tote-woman-v4';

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
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next }));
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
  'Exactly one target woman on screen, single full-frame composition, no split-screen and no diptych; no subtitles, no captions, no BGM and no added text; she looks into the lens while talking.',
  '[Image 1] defines only the target woman identity, hairstyle and face; [Image 2] defines only the complete outfit; [Image 3] defines only the tote structure, monogram canvas, leather trim, corner rivets and the two rolled handles. Never copy clothing, hair or styling from the reference film.',
  'Preserve the reference film scene, walk-in closet set dressing, warm window light, exposure level and selfie camera language, but design a new physically correct tote demonstration; do not copy the reference film action chain, contents, mouth rhythm or cut times.',
  'BOTH ROLLED LEATHER HANDLES MUST STAY UPRIGHT THROUGHOUT: the gripped handle never slips, the second handle is never released, folded down, dropped or allowed to fall forward or sideways; the bag is never tilted far enough for a handle to flop; there must be no visible handle-lowering or handle-dropping motion at any time in any shot.',
  'SKIN TONE AND EXPOSURE LOCK: the presenter\'s complexion must be exactly the same in every shot and every frame — the same fair skin, the same natural rosy blush, the same undertone and the same brightness. No shot may look paler, pinker, warmer, darker, more tanned or more saturated on her face than another; no white-balance shift, no exposure flicker of the face and no change of beauty filtering at cuts; the face is lit by the same warm window light from the same direction at the same intensity throughout. NEVER change her skin colour, blush, tan level or face brightness between shots.',
  'CAMERA DISTANCE LOCK: the camera distance and height are fixed for the whole film; never pull back, never move farther away, never lower the camera and never change zoom; every shot stays a selfie-style medium waist-up shot with the presenter and the bag at the same size in frame; never show her feet, the floor or a full-body wide shot; she never steps backward or changes her distance from the camera.',
  'The tote has a plain open canvas top: NO lock, NO padlock, NO clasp, NO turn-lock and NO metal hardware on the opening; only the two leather handle mounts and the small corner rivets shown in [Image 3].',
  'The bag stays empty in every shot, nothing is put in or taken out; fingers wrap around the handle with continuous contact and never pass through it.',
  'Natural unbroken hand and object motion, continuous grip and contact points, no teleporting, no duplicated handles or deformed handle roots; one main action per beat with a settle beat.'
].join(' ');

const phase = process.argv[2] || 'status';
try {
  if (phase === 'start') {
    const result = await jobs.start({
      requestId: jobId,
      adMode: 'replicate',
      images: [
        `${base}/scene-and-script/character-face.png`,
        `${base}/inputs/character-turnaround.png`,
        `${base}/scene-and-script/product.png`
      ],
      presenterReferenceId: 1,
      productReferenceId: 3,
      productName: 'Oversized brown Giant Monogram canvas tote bag',
      productDescription: 'Brown Giant Monogram coated canvas tote with dark brown leather trim, two rolled top handles, small gold corner rivets and a plain open canvas top with no lock, no padlock and no clasp.',
      language: 'en-US',
      durationSec: 15,
      presenterGender: 'female',
      presenter: 'a young adult woman with dark brown hair parted at the centre and swept back into a low loose bun with a few loose strands at the temples and cheeks, thick straight dark eyebrows, grey-green eyes, an oval face with fair skin and natural rosy blush, full rose-pink lips and a slender neck',
      outfitDescription: 'exactly the outfit worn by the presenter in [Image 2] (the multi-view sheet of the SAME ONE person, supplementary angles for body and clothing only): a pale peach-apricot cotton-linen midi dress with a V neckline, cream eyelet-lace trim bands running from the shoulders into a V on the chest, fine vertical pleats on the front, small round pearl-like buttons down the front placket, loose three-quarter sleeves and a matching midi skirt; cream flat shoes; a thin gold chain necklace with a small blue teardrop pendant; no other accessories; every visible piece locked from [Image 2] and never copied from the reference film',
      requirements,
      replicateMode: 'motion',
      replicateReferenceVideo: `${base}/inputs/reference-video.mp4`,
      replicateScene: `${v4}/scene-and-script/scene.json`,
      replicateScript: `${v4}/scene-and-script/script.json`,
      replicateBounds: [0, 4, 7.5, 11, 15],
      subtitles: false,
      allowFallbackMulti: false,
      dryRun: false
    });
    console.log('STARTED ' + JSON.stringify(result));
    await poll(30);
  } else if (phase === 'resume') {
    const approvalId = process.argv[3];
    if (!approvalId) throw new Error('resume 需要 approvalId');
    const result = await jobs.resume({ jobId, approvalId });
    console.log('RESUMED ' + JSON.stringify(result));
    await poll(60);
  } else if (phase === 'retry') {
    const result = await jobs.resume({ jobId });
    console.log('RETRIED ' + JSON.stringify(result));
    await poll(30);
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