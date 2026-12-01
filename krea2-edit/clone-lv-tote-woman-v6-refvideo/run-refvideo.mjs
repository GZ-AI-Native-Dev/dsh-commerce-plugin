/**
 * LV Tote V6：按用户明确要求，走「复刻爆款视频 / reference_video」全参考模式。
 * 参考片作为 [Video 1] 上传（默认剥离音轨），模型保留原片动作拓扑与镜头节奏。
 * 参考片 14.9167s + 输出 15s = 29.9167s，满足 ≤30s 硬限。
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'lv-tote-v6-refvideo-20261130';
const base = '/root/video-make/krea2-edit/clone-lv-tote-woman';
const v6 = '/root/video-make/krea2-edit/clone-lv-tote-woman-v6-refvideo';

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

const phase = process.argv[2] || 'start';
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
      requirements: [
        'Exactly one target woman on screen, single full-frame composition, no split-screen and no diptych; no subtitles, no captions, no BGM and no added text; she looks into the lens while talking.',
        '[Image 1] defines only the target woman identity and hairstyle; [Image 2] defines only the complete outfit; [Image 3] defines only the tote structure, monogram canvas, leather trim, corner rivets and the two rolled handles. Never copy clothing, hair or styling from the reference film.',
        'Keep the reference film scene, walk-in closet set dressing, warm window light, exposure level, camera language and ordered action phases, replacing only the presenter identity and the product identity.',
        'The tote has a plain open canvas top: NO lock, NO padlock, NO clasp, NO turn-lock and NO metal hardware on the opening; only the two leather handle mounts and the small corner rivets shown in [Image 3].',
        'The bag stays empty in every shot, nothing is put in or taken out; fingers wrap around the handle with continuous contact and never pass through it.',
        'SKIN TONE AND EXPOSURE LOCK: the presenter complexion must be exactly the same in every shot and every frame — same fair skin, same natural rosy blush, same undertone and brightness; no white-balance shift or face exposure change at cuts.',
        'Natural unbroken hand and object motion, continuous grip and contact points, no teleporting, no duplicated handles or deformed handle roots.'
      ].join(' '),
      replicateMode: 'reference_video',
      replicateReferenceVideo: `${v6}/inputs/reference-15s.mp4`,
      replicateBounds: [0, 7.167, 14.917],
      subtitles: false,
      allowFallbackMulti: false,
      dryRun: false
    });
    console.log('STARTED ' + JSON.stringify(result));
    await poll(45);
  } else if (phase === 'status') {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) {
  console.error('ERROR ' + (e?.stack || e?.message || e));
  process.exitCode = 1;
} finally {
  jobs.close();
}