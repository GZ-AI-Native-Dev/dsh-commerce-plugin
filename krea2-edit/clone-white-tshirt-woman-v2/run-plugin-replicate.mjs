/**
 * White oversized tee — 同款复刻 v2（插件 0.8.43，replicate / motion）
 * 参考片只提供卧室场景、光线、机位语言、节奏与总时长（13s）；演示流程按白T真实穿法重写。
 * 场景：[Image 3] 为原片 10.5s 静帧（只复制房间）。
 * 转场：不传手写 transitions，由引擎按 ai-transition-prompts 设计（遮挡换装）。
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';

const jobId = 'white-tshirt-v2-motion-20261130a';
const base = '/root/video-make/krea2-edit/clone-white-tshirt-woman-v2';

const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000;
  let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { console.log(`[poll ${new Date().toISOString()}] ${line}`); last = line; }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); return s; }
    if (['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'].includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, qualityReport: s.qualityReport }));
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

const requirements = [
  'Exactly one person, the woman from [Image 1]; her face, low bun and face-framing strands stay identical in every frame. She wears the plain white tee from [Image 2] as the top and keeps the cream wide-leg trousers and black strappy heels from [Image 1]. Never copy the reference woman red hair, grey top, camo trousers or red boots, and never copy the model, jeans or handbag in [Image 2].',
  'The tee is plain white with no print, no stars, no logo; it is soft lightweight cotton with wide short sleeves and an uneven cropped hem. The reference film star-print tee must never appear.',
  'In the first frame she already holds the tee with both hands at its shoulders in front of her chest; she never drops it and never holds anything else. After the occlusion cut she is wearing the same tee; no second garment, no bag, no other prop appears.',
  'The camera stays fixed inside each shot: no zoom, no push-in, no pull-back; Shot 1 chest-up, Shots 2-3 full body.',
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
        `${base}/inputs/product-source.webp`,
        `${base}/inputs/scene-10.5s.jpg`
      ],
      presenterReferenceId: 1,
      productReferenceId: 2,
      productName: 'Oversized plain white cotton T-shirt',
      productDescription:
        'A plain white oversized cotton T-shirt: wide short sleeves, soft crew neck, uneven cropped hem, lightweight matte white cotton, no print and no logo. Worn as a top with wide-leg trousers.',
      language: 'zh-CN',
      durationSec: 13,
      presenterGender: 'female',
      presenter:
        'a young East Asian woman with black hair pulled back into a low bun and loose face-framing strands, an oval face, straight dark brows, almond eyes with double lids, a straight nose, soft full lips and fair warm-undertone skin',
      requirements,
      replicateMode: 'motion',
      replicateReferenceVideo: `${base}/inputs/reference-12.9s.mp4`,
      replicateScene: `${base}/scene-and-script/scene.json`,
      replicateScript: `${base}/scene-and-script/script.json`,
      replicateBounds: [0, 3.7, 8.3, 12.9],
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