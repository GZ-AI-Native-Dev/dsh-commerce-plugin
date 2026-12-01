/**
 * 塑料手提袋 15s 泰语口播广告：走宿主已安装插件 dsh-clipforge-commerce 的 commerce（口播）标准流程。
 * 人物 Image 1 = inputs/presenter-turnaround.png，商品 Image 2/3 = inputs/product-a.png / product-b.png。
 *
 * 用法：node run-plugin-commerce.mjs submit | resume <approvalId> | status
 *   submit  = 创建任务并轮询到 awaiting_approval 停下（视频提交前不自动 resume）
 *   resume  = 用户确认付费请求后继续
 *   status  = 只读状态
 * 须从 /root/video-make 运行（插件从 cwd 读取 .env）。
 */
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { CommerceJobs } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/jobs.mjs';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const phase = process.argv[2] || 'status';
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, 'outputs-plugin');
mkdirSync(outDir, { recursive: true });
const jobId = 'bag-th-plugin-commerce-15s-' + (process.env.JOB_TAG || 'v1');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

const presenter = 'Only ONE person in the entire film: the young East Asian woman in Image 1 (early twenties, sleek black hair pulled back into a low bun with a few fine loose strands at the cheeks, small silver stud earrings, sheer white floral-lace mock-neck long-sleeve top with a solid white camisole panel, natural makeup, real skin texture). Use Image 1 for face/hair identity and outfit only; its panels are different angles of the same one person, never copy the turnaround layout. No other person, no doubles, no split screen. Setting: a bright cafe counter with soft window daylight in every shot.';
const voice = 'Adult female, Thai, warm and friendly, lively shop-owner tone, natural pace';
const packagingLock = 'The bag exactly as in Image 2 and Image 3: clear frosted plastic film, integrated rigid die-cut handle, flat bottom, satin ribbon strip decoration. No printed text, logo, sticker, price tag or advertising overlay.';
const productName = 'Clear plastic takeaway cup-carrier tote bag with rigid handle and ribbon';
const productDescription = 'Clear frosted plastic takeaway tote bag for drinks: integrated rigid die-cut handle, flat bottom that stands upright, satin ribbon strip decoration. Client-requested selling points: film quality/thickness and durability (show a stretch close-up), strong handle, flat standing bottom, pretty ribbon. Do not invent sizes, material grades, certifications or prices.';

const requirements = `Thai (th-TH) UGC commerce ad, exactly 5 shots of 3 seconds each (0-3, 3-6, 6-9, 9-12, 12-15), total 15 seconds; do not add, merge or drop shots. The ONE presenter is on camera in every shot with her mouth visible, speaking each line on camera in Thai. The five Thai lines in braces are the client's approved script: copy each one into the dialogue field byte-for-byte (same characters, same spaces), with no added punctuation, quotes, trailing period or extra words; the scene dialogue value must equal the brace content exactly. The product is the clear plastic tote bag with rigid handle and ribbon from Image 2 and Image 3; the same sealed drink cup sits inside the bag in every shot.
1) 0-3s Close-up: she holds the bag up beside her face with one hand and tilts it so the camera sees the rigid handle, the sealed side seam and the frosted film texture clearly; she speaks to camera. On-camera: {ถุงหูหิบใส ฟิล์มหนา ทนทาน}
2) 3-6s Close-up of her hands over the counter with her face visible at the top of the frame: she pinches the side film between both thumbs and forefingers and pulls outward slowly so the film stretches a little and springs back intact without tearing, then hooks her right index finger into the handle. On-camera: {ดึงยืดได้ ไม่ขาด ไม่ฉีก หูหิบแข็ง}
3) 6-9s Close-up: she lifts the bag by the handle with the cup inside at chest height and gives it one small gentle swing; the handle keeps its shape. On-camera: {รับน้ำหนักได้ ถนัดมือ}
4) 9-12s Close-up: she lowers the bag onto the counter and lets go; the flat bottom keeps it standing upright with the cup steady. On-camera: {ก้นแบน ตั้งได้ น้ำไม่หก}
5) 12-15s Close-up: she lifts the bag up beside her face by the handle so the frosted film and the satin ribbon strip catch the window light and smiles at the camera. On-camera: {ฟิล์มขุ่นใส ริบบิ้นสวย ต้องมีติดร้าน}
Consistency: one woman only; same face, hair, outfit and the same bag in every shot; the bag never changes shape, transparency or ribbon colour except the small stretch inside shot 2; same cafe counter and soft window daylight throughout; do not copy the turnaround sheet or multi-view layouts.
Physics: fingers keep continuous contact with the film and then the handle; the film stretches a little and returns, never tearing or morphing; the bag hangs with real weight; the bottom touches the counter before the hand releases; every motion eases in and eases out; no teleporting objects. Camera fixed inside each shot.
Transitions: clean hard cuts only with matching object states on both sides; each Thai sentence starts after its cut and finishes before the next cut.
Sound: native Thai speech and ambient room tone, film rustle, cup touching the counter. No music. No burned-in text, price tags, stickers or logos in the picture (subtitles are added later by the plugin).`;

const common = {
  requestId: jobId,
  adMode: 'commerce',
  images: [join(base, 'inputs/presenter-turnaround.png'), join(base, 'inputs/product-a.png'), join(base, 'inputs/product-b.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName, productDescription, presenter, voice, packagingLock,
  requirements,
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
    if (s.status === 'awaiting_approval' && s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1)); return s; }
    if (TERMINAL.includes(s.status)) { console.log('TERMINAL ' + JSON.stringify(brief(s), null, 1)); return s; }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

try {
  if (phase === 'submit') {
    const r = await jobs.start({ ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(20);
    writeFileSync(join(outDir, 'approval.json'), JSON.stringify({ jobId, status: s.status, pendingApproval: s.pendingApproval }, null, 2));
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify({ status: r.status, stage: r.stage, error: r.error }));
    await poll(40);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify(brief(s), null, 2));
    writeFileSync(join(outDir, 'status.json'), JSON.stringify(brief(s), null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
