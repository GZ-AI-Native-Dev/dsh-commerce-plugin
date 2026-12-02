/**
 * lululemonster 干发洗发巾 15s 泰语口播广告：插件 0.8.44（源码树）commerce 标准流程，显式传参考图
 * （不抓链接、不触发生图精修）：规划 → wan3-pe 优化 → 审批 → wan3 → 字幕 → 质检。
 * 参考图与 outputs-gy-v4 一致（模特四视图 + 商品图）；台词与分镜由插件规划器按商品事实自动生成。
 *
 * 用法：node run-plugin-commerce-gy.mjs submit | resume [approvalId] | status   （须从 /root/video-make 运行）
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
const outDir = join(base, 'outputs-plugin-gy');
mkdirSync(outDir, { recursive: true });
const jobId = 'dryshampoo-th-plugin-commerce-15s-' + (process.env.JOB_TAG || 'v1');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

const presenter = 'ONE adult presenter only: the young East Asian woman in Image 1 (early twenties, sleek black hair in a low bun with a few loose strands, small silver stud earrings, sheer white floral-lace mock-neck long-sleeve top with a solid white camisole panel, cream wide-leg trousers). Her hair stays in the same low bun for the whole film. No other person on camera. Setting: a bright minimal vanity with a white countertop beside a window, soft daylight from the left, a sliced lime and one white rose on the counter.';
const voice = 'Adult female, Thai, warm and friendly, natural pace, like a friend sharing a find; same voice for VO';
const productName = 'lululemonster 柔·醒免洗洗发巾 Dry Shampoo Towel, 6g, 1 piece';
const productDescription = 'Single flat sachet of lululemonster Dry Shampoo Towel: a soft white pillow-shaped paper sachet; inside is a soft white non-woven towel. Printed face carries exactly: the green "lululemonster" wordmark, the green title "柔·醒免洗洗发巾", "Soft · Awake Dry Shampoo Towel", "柔醒之间·蓬松与香同时发生", "深层滋养 / Deep Nourishment", "无需水洗 / Quick-Drying", "速干清爽去油 / Refreshing and Degreasing without washing", "净含量:6g / 1 PCS". Usage: tear the top open, pull the folded towel out, wipe the greasy roots; the hair becomes clean, matte and fluffy. Do not invent prices, discounts, ingredients or certifications.';
const packagingLock = 'The sachet printed face is a rigid flat card: every printed character (including "速干清爽去油", "无需水洗", "柔·醒免洗洗发巾", "lululemonster") keeps the exact stroke shapes, font, colour, size and position of Image 2; gripped only by its side edges; never tilted, bent, crumpled, re-lettered, warped, blurred or covered by fingers, hair or the towel.';

const requirements = `Thai (th-TH) UGC commerce ad, 15 seconds. The planner writes the colloquial Thai script itself from the product facts (benefit-led, natural spoken Thai, one short line per shot, within the speech density limit) and designs the shot list. Must-have shots, in this order: (a) opening product close-up of the sachet with the whole printed face flat and readable (voice-over is fine, no face needed); (b) close-up of her wiping the greasy roots at the parting with the towel, the wiped hair turning clean, matte and fluffy under the stroke; (c) close-up of the used towel after wiping with one clearly visible soft greyish-brown grease stain where it wiped the roots. Also show the before state (greasy roots) and the after state (clean bouncy hair) and end with her on camera presenting the sachet. This is an on-camera 口播 ad: she speaks to camera with face and mouth visible (on_camera, presenterVisible=true, mouthVisible=true) in at least 4 shots, including the wipe shot and the final shot; ONLY the opening product close-up and the used-towel close-up may be voiceover with presenterVisible=false. Transitions: clean hard cuts with matching object states on both sides; every cut states its type and cut condition; the towel carries the same single grey grease mark on both sides of every cut after the wipe. Sachet print lock: rigid flat card, every printed character exactly as Image 2, gripped only by its side edges, never covered, tilted, bent or re-lettered. One woman only; same face, hair bun, outfit and towel in every shot. No music, no burned-in text (subtitles are added later by the plugin).`;

const common = {
  requestId: jobId, adMode: 'commerce',
  images: [join(base, 'inputs/presenter-turnaround.png'), join(base, 'inputs/product-gy.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName, productDescription, presenter, voice, packagingLock, requirements,
  language: 'th-TH', durationSec: 15, presenterGender: 'female',
  subtitles: true, allowFallbackMulti: false, dryRun: false,
};

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`) });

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
