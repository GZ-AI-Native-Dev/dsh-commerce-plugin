/**
 * Pura 新生儿纸尿裤 Size N 15s 泰语口播广告：走插件 0.8.44（源码树）commerce 标准流程，
 * 只给商品链接、不上传任何参考图：抓图 → 参考集评估（合格原图直用/其余精修，多模特选一位）→ 规划 → 审批 → wan3 → 字幕。
 *
 * 用法：node run-plugin-commerce.mjs submit | resume [approvalId] | status
 * 须从 /root/video-make 运行（插件从 cwd 读取 .env）。
 * EXPLICIT_REFS=1：不用链接抓图，直接传已确认的四视图（主播）+ 包装图 + 实穿图，
 * 需求改为「给宝宝换纸尿裤」的使用演示（宝宝同框、不说话），走 referenceSetMode=off 不再生图。
 */
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const phase = process.argv[2] || 'status';
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, 'outputs-plugin');
mkdirSync(outDir, { recursive: true });
const jobId = 'diapers-th-plugin-commerce-15s-' + (process.env.JOB_TAG || 'v1');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];
const url = 'https://shop.tiktok.com/us/pdp/1732566086656234415';

const presenter = 'ONE adult presenter only: a mother in her late twenties who looks like the listing model chosen as the identity; keep that model\'s face, hairstyle and wardrobe. No baby, no child and no other person on camera at any time; only the adult presenter and the diaper. Setting: a bright, tidy nursery changing table with soft window daylight in every shot.';
const voice = 'Adult female, Thai, warm and friendly, lively young-mom tone, natural pace';
const packagingLock = 'The diaper exactly as in the approved reference images: same shape, colour, print and waistband, same package box if shown. No invented patterns, size labels, logos, price tags or advertising overlay.';
const productName = 'Pura newborn baby diapers Size N (up to 10 lbs), hypoallergenic, totally chlorine free, 84 count';
const productDescription = 'Newborn disposable diapers Size N: cloud-soft with organic cotton backsheet, umbilical cord cutout, wetness indicator line, super-absorbent core with stay-dry channels, Blowout Blocker back pouch with stretchy waistband, hypoallergenic, totally chlorine free, fragrance and latex free. Selling points to show: softness, wetness indicator, umbilical cutout, stretchy waistband / leak protection, hypoallergenic. Do not invent prices, discounts, certifications beyond the listing or sizes.';

const requirements = `Thai (th-TH) UGC commerce ad, exactly 5 shots of 3 seconds each (0-3, 3-6, 6-9, 9-12, 12-15), total 15 seconds; do not add, merge or drop shots. The ONE adult presenter is on camera in every shot with her mouth visible, speaking each line on camera in Thai. No baby or child appears; she demonstrates one clean, dry diaper with her hands. The five Thai lines in braces are the client's approved script: copy each one into the dialogue field byte-for-byte (same characters, same spaces), with no added punctuation, quotes, trailing period or extra words; the scene dialogue value must equal the brace content exactly.
1) 0-3s Medium close-up: she holds the open diaper up beside her face with one hand and strokes the inner surface with her other fingertips to show the softness, speaking to camera. On-camera: {ผ้าอ้อมเด็กแรกเกิด นุ่ม ไม่ระคายเคือง}
2) 3-6s Close-up of her hands over the changing table with her face visible at the top of the frame: she runs her fingertip along the wetness indicator line on the outside of the diaper. On-camera: {มีเส้นบอกเปียก เปลี่ยนผ้าได้ทันท่อง}
3) 6-9s Close-up: she turns the diaper to show the front waist area and points to the umbilical cord cutout notch with her index finger. On-camera: {เว้ากันสะดือ เพื่อสะดือลูกน้อย}
4) 9-12s Close-up: she holds the diaper by both sides of the waistband and pulls outward gently so the waistband stretches, then lets it spring back. On-camera: {เอวยืดหยุ่น กันล้น ทั้งวันทั้งคืน}
5) 12-15s Medium close-up: she holds the folded diaper up beside her face, smiles at the camera and gives a small nod. On-camera: {ผ้าปลอดภัย ไม่มีน้ำหอม ไม่ก่อภูมิแพ้}
Consistency: one woman only; same face, hair, outfit and the same diaper in every shot; the diaper never changes colour, print or shape; same nursery changing table and soft window daylight throughout; do not copy any turnaround sheet or multi-view layout.
Physics: fingers keep continuous contact with the diaper; the waistband stretches a little and returns; the diaper hangs with real fabric weight; every motion eases in and eases out; no teleporting objects. Camera fixed inside each shot.
Transitions: clean hard cuts only with matching object states on both sides; each Thai sentence starts after its cut and finishes before the next cut.
Sound: native Thai speech and soft room tone, fabric rustle. No music. No burned-in text, price tags, stickers or logos in the picture (subtitles are added later by the plugin).`;

const EXPLICIT = process.env.EXPLICIT_REFS === '1';
const refDir = join(outDir, 'reference');
const explicit = EXPLICIT ? {
  images: [join(refDir, 'presenter-turnaround-pura-diapers.png'), join(refDir, 'product-pack.png'), join(refDir, 'diaper-worn.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  presenter: 'ONE adult presenter only: the mother in Image 1 (keep her face, brown hair with bangs, white tee and light beige trousers). Allowed secondary subject: ONE newborn baby (about one month old) lying on the changing table in a plain white long-sleeve bodysuit; the baby never speaks and is only cared for. No other person on camera. Setting: a bright, tidy nursery changing table with soft window daylight in every shot.',
  supportingCast: 'a newborn baby (about one month old) lying on the nursery changing table wearing a plain white long-sleeve bodysuit; the baby never speaks, is never shown bare and only the mother talks',
  requirements: `Thai (th-TH) UGC commerce ad showing the real use of the diaper on the baby, exactly 5 shots of 3 seconds each (0-3, 3-6, 6-9, 9-12, 12-15), total 15 seconds; do not add, merge or drop shots. Image 1 only locks the mother's identity, hair and wardrobe; Image 2 only locks the Pura diaper pack; Image 3 only locks the white diaper as worn on a baby; the advertising text, badges and graphics printed over Image 3 must never appear in the video. The adult mother is on camera in every shot with her mouth visible, speaking each line on camera in Thai while she changes her baby's diaper. The baby (white long-sleeve bodysuit, lying on its back on the changing mat) is in frame from shot 1 to shot 5 and never speaks. The five Thai lines in braces are the client's approved script: copy each one into the dialogue field byte-for-byte (same characters, same spaces), with no added punctuation, quotes, trailing period or extra words; the scene dialogue value must equal the brace content exactly.
1) 0-3s Medium close-up: the mother stands at the changing table, looks at the camera and holds the open clean white diaper up beside her face, stroking the inner surface with her fingertips to show the softness; the baby lies on the mat in the foreground. On-camera: {ผ้าอ้อมเด็กแรกเกิด นุ่ม ไม่ระคายเคือง}
2) 3-6s Close-up over the changing table with her face visible at the top of the frame: she lays the open diaper flat and runs her fingertip along the wetness indicator line on the outside of the diaper. On-camera: {มีเส้นบอกเปียก เปลี่ยนผ้าได้ทันท่อง}
3) 6-9s Close-up with her face visible at the top of the frame: she gently lifts the baby's legs by the ankles with one hand, slides the diaper under the baby with the other hand, then pulls the front of the diaper up to just below the baby's navel and points to the curved umbilical cord cutout notch at the front top edge with her index finger. On-camera: {เว้ากันสะดือ เพื่อสะดือลูกน้อย}
4) 9-12s Close-up with her face visible at the top of the frame: she pulls the stretchy side tabs of the waistband outward, then fastens them onto the front panel so the waistband sits snugly around the baby's tummy. On-camera: {เอวยืดหยุ่น กันล้น ทั้งวันทั้งคืน}
5) 12-15s Medium close-up: the baby now wears the fastened diaper, lying on the changing table; the mother smiles at the camera and rests one hand gently on the baby's tummy, giving a small nod. On-camera: {ผ้าปลอดภัย ไม่มีน้ำหอม ไม่ก่อภูมิแพ้}
Consistency: one adult woman and one baby only; same faces, hair, outfit, same white diaper and same nursery changing table with soft window daylight in every shot; the diaper never changes colour, print or shape; the baby's bodysuit stays on; the baby is never shown bare; nothing suggestive; do not copy any turnaround sheet, multi-view layout or advertising graphic from the references.
Physics: hands keep continuous contact with the diaper and the baby's ankles; the baby's legs lift only a little; the tabs stretch and stick once; the diaper hangs with real fabric weight; every motion is slow, gentle and eases in and eases out; no teleporting objects. Camera fixed inside each shot.
Transitions: clean hard cuts only with matching object states on both sides (the diaper stays open in shots 1-3 and is fastened only inside shot 4); each Thai sentence starts after its cut and finishes before the next cut.
Sound: native Thai speech and soft room tone, fabric rustle, a soft baby coo. No music. No burned-in text, price tags, stickers or logos in the picture (subtitles are added later by the plugin).`,
} : {};

const common = {
  requestId: jobId, url,
  adMode: 'commerce',
  productName, productDescription, presenter, voice, packagingLock, requirements,
  language: 'th-TH', durationSec: 15, presenterGender: 'female',
  subtitles: true, allowFallbackMulti: false, dryRun: false,
  ...explicit,
};

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, referenceMode: s.referenceMode, images: (s.images || []).map((i) => ({ id: i.id, referenceRole: i.referenceRole, referenceAction: i.referenceAction, qualityVerified: i.qualityVerified })), operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`) });

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.status === 'awaiting_approval' && s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1)); writeFileSync(join(outDir, 'approval-' + Date.now() + '.json'), JSON.stringify({ jobId, status: s.status, pendingApproval: s.pendingApproval }, null, 2)); return s; }
    if (TERMINAL.includes(s.status)) { console.log('TERMINAL ' + JSON.stringify(brief(s), null, 1)); return s; }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

try {
  if (phase === 'submit') {
    const r = await jobs.start({ ...common });
    console.log('STARTED ' + JSON.stringify(r));
    await poll(25);
  } else if (phase === 'resume') {
    const current = await jobs.status({ jobId });
    const approvalId = process.argv[3] || current.pendingApproval?.id;
    if (!approvalId) throw new Error('No pending approval to resume; status=' + current.status);
    const r = await jobs.resume({ jobId, approvalId });
    console.log('RESUMED ' + JSON.stringify({ status: r.status, stage: r.stage, error: r.error }));
    await poll(40);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify(brief(s), null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
