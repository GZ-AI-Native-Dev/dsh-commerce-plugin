/**
 * Ray-Ban Meta Wayfarer (Gen 2) 15s 英文广告：走宿主已安装插件的 commerce / fashion 模式。
 * 人物与商品均为 Qwen Image 3.0 Pro 编辑后的 2048x1152 设定图（inputs/refined/）。
 *
 * 用法：node run-ad.mjs <commerce|fashion> [submit | resume <approvalId> | status]
 *   submit  = 创建任务并轮询到 awaiting_approval 停下（不自动 resume）
 *   resume  = 用户逐次确认付费请求后继续
 *   status  = 只读状态
 * 须从 /root/video-make 运行（插件从 cwd 读取 .env）。
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2];
const phase = process.argv[3] || 'submit';
if (!['commerce', 'fashion'].includes(mode)) { console.error('mode 必须是 commerce 或 fashion'); process.exit(1); }
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, mode === 'commerce' ? 'outputs-commerce' : 'outputs-fashion');
mkdirSync(outDir, { recursive: true });
const jobId = `rayban-meta-wayfarer-gen2-${mode}-15s-en-v1`;
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

const presenter = 'Only ONE person in the entire film: an adult woman around 30, long straight bright crimson-red hair, black leather jacket with zips and silver hardware, black top, silver rings, natural makeup, real skin texture. In every shot she wears the exact matte black Ray-Ban Meta Wayfarer (Gen 2) Large sunglasses with clear lenses. No other person, no doubles, no split screen.';
const voice = 'Adult female, American English, mid-low, slightly husky, confident, relaxed, natural pace';
const packagingLock = 'Ray-Ban Meta Wayfarer (Gen 2) Large: matte black rectangular frame, clear transparent lenses, small round camera at the front corner of the LEFT temple, Meta touch pad along the RIGHT temple, genuine Ray-Ban mark only. Tan leather charging case. No added advertising text, price tags, stickers or UI overlays.';
const productDescription = 'Ray-Ban Meta Wayfarer (Gen 2) Large smart sunglasses, matte black frame with clear lenses. Features from the listing: Meta AI assistant, built-in 12 MP camera, open-ear audio. Do not invent unlisted features or medical claims.';

const commerceRequirements = `English (en-US) UGC commerce ad, exactly 5 shots, total 15 seconds, do not add, merge or drop shots. All on-camera dialogue is spoken by the ONE presenter with her mouth visible; keep every line in braces verbatim, no extra words, no filler.
1) 0–3s Product close-up: the matte black Wayfarer Gen 2 glasses open and standing on a dark grey stone ledge in a bright loft, soft window light from the right, camera locked, no person. Voice-over (same female voice): {Meet the Ray-Ban Meta Wayfarer Gen Two.}
2) 3–6s Medium close-up, front: the presenter turns her head to camera and adjusts the right temple with her index finger, glasses already on her face. On-camera: {Iconic frames. Clear lenses.}
3) 6–9.5s Three-quarter close-up from her left side, framing the left temple so the small round camera is visible, mouth still in frame; she speaks to camera. On-camera: {Twelve megapixel camera, built right in.}
4) 9.5–12.5s Medium shot: she taps the right temple once with her index finger and smiles as music plays in her ears, slight head nod. On-camera: {Open-ear audio, plus Meta AI.}
5) 12.5–15s Front medium close-up: she holds the tan leather case at chest level with both hands, glasses on, looks straight into camera. On-camera: {Ray-Ban Meta. Style, made smarter.}
Consistency: one woman only; same face, crimson hair, black leather jacket and the same matte black Wayfarer in every shot; glasses never change shape, colour or lens tint. Environment is the same bright loft with warm window light throughout. Do not copy the turnaround sheet or multi-view product sheet layouts.
Physics: finger slides along the temple without passing through it; the tap is a small, slow press and release; the case is held with continuous hand contact; no teleporting objects.
Transitions: 1→2 action match (hand rising into frame); 2→3 eyeline match; 3→4 cut on the temple tap; 4→5 eyeline match. Hard clean cuts only; no wipes, no zoom bursts. States on both sides of each cut must match.
Picture: Hasselblad medium-format realism, real skin texture, organic depth of field, fine grain, directional window light with physical falloff, leather and metal textures; skin never overexposed. No subtitles, no stickers, no watermark, no price, no UI graphics.
Sound: keep native speech and ambient sound (soft room tone, finger tap, case click). No BGM.`;

const fashionRequirements = `Fashion film for Ray-Ban Meta Wayfarer (Gen 2) Large, 15 seconds, English (en-US), no dialogue (default empty dialogue), 4–6 shots with varied rhythm: at least one product detail insert, one full-body shot and one tight portrait. Only ONE person in the whole film: the presenter from Image 1 (crimson-red hair, black leather jacket), always wearing the matte black Wayfarer Gen 2 with clear lenses. Product detail shots (Image 2) must show the real details: matte black frame, clear lenses, round camera on the left temple corner, touch pad on the right temple, Ray-Ban mark; the tan leather case may appear in one shot.
Concept: "City Golden Hour" — an urban rooftop and a concrete stairwell at golden hour, warm low sun with long shadows and cool shadow fill; she is relaxed and playful, not posing stiffly: tilts her head into the sun, slides the glasses up from her collarbone onto her nose with one hand, taps the right temple once, turns toward the sun with hair moving, walks two slow steps along the rooftop edge (camera static, she walks in frame), and ends with a tight portrait looking into the lens.
Physics: continuous hand contact when sliding the glasses; hair and jacket react to wind; no teleporting, no morphing frames. Each shot must carry a new piece of information (frame, camera, touch pad, case, style) — no repeated identical moves, no empty slow motion.
Transitions: clean hard cuts or action match cuts with explicit cut conditions; no wipes, no glitch, no speed ramps.
Picture: Hasselblad medium-format realism, natural skin texture, fine grain, organic depth of field, no colour grading beyond native wan3 look, no beauty filter. No text, no subtitles, no logo animation, no watermark, no UI overlays. No BGM; ambient city wind and small product sounds only.`;

const common = {
  adMode: mode,
  images: [join(base, 'inputs/refined/presenter-turnaround.png'), join(base, 'inputs/refined/product-views.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: 'Ray-Ban Meta Wayfarer (Gen 2) Large – Matte Black / Clear Lenses',
  productDescription, presenter, voice, packagingLock,
  requirements: mode === 'commerce' ? commerceRequirements : fashionRequirements,
  language: 'en-US', durationSec: 15, presenterGender: 'female',
  subtitles: false, allowFallbackMulti: false, dryRun: false,
};

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1)); return s; }
    if (TERMINAL.includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings }, null, 1));
      if (s.videoPath) { copyFileSync(s.videoPath, join(outDir, 'final.mp4')); console.log('COPIED ' + join(outDir, 'final.mp4')); }
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

try {
  if (phase === 'submit') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(30);
    writeFileSync(join(outDir, 'approval.json'), JSON.stringify({ jobId, pendingApproval: s.pendingApproval, plan: s.plan || s.scenes || undefined }, null, 2));
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[4] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(60);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
