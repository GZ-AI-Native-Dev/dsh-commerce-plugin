/**
 * lululemonster 柔·醒免洗洗发巾 30s 泰语口播：插件 0.8.49（实际提取的 universal 归档）标准流程，分镜与台词交给插件按品类调性规划。
 *   Image 1 = 角色转身图（Nanzhu）；Image 2 = 商品（白色独立软包正面）。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   node run-plugin.mjs submit   → 规划 → 停在 awaiting_approval（不提交 wan3）
 *   node run-plugin.mjs resume [approvalId]
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0849/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0849/package/jobs.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const [, , phase = 'status', approvalArg] = process.argv;
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, 'outputs-v1');
mkdirSync(outDir, { recursive: true });
const jobId = 'dry-shampoo-towel-30s-th-v1';
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];
const inputs = join(base, 'inputs');

const images = [join(inputs, 'presenter-nanzhu.jpg'), join(inputs, 'product-towel.png')];
const presenter = 'ONE adult woman only, exactly the woman in Image 1: young East Asian woman with a short black layered bob, middle-parted with fine wispy strands across the forehead, dark eyes, natural minimal makeup. Outfit locked piece by piece from Image 1: black square-neck cropped tank top, black shorts, black strappy heeled sandals. No other person on camera at any time. Image 1 is a four-view turnaround sheet with a small "Nanzhu" caption: use it only for identity and outfit, never copy the panel grid, grey studio background, the caption text or multiple figures into the video.';

const productFacts = 'lululemonster 柔·醒免洗洗发巾：一片装独立白色纸质软包，净含量 6g，包内是一块柔软的白色无纺布干发巾。包装上印有的功效只有：深层滋养、无需水洗、速干清爽去油（柔醒之间·蓬松与香同时发生）。用法：拆开包装取出干发巾，直接擦拭发根与头皮，不用水洗。只能使用这些包装事实，不要编造成分、香型名称、留香时长、适用发质、价格或认证。';

const packagingLock = '"lululemonster" / "柔·醒免洗洗发巾" / "Dry Shampoo Towel" / "深层滋养" / "无需水洗" / "速干清爽去油" / "1 PCS"';

const requirements = `泰语（th-TH）UGC 电商口播广告，总长 30 秒，6–8 镜，每镜 3–5 秒，镜头数以动作装得下为准，不要为了凑时长加空镜。画面中始终只有主播一人；每镜她都在镜头前、正脸或四分之三脸、嘴部清晰可见，用自然的泰语口语对镜头说话（on_camera，原生对口型）。
Image 1 只锁定主播身份、发型与服装；Image 2 锁定商品：白色独立软包正面、绿色 lululemonster 字样与中文品名，包装朝镜头时文字与 Image 2 一致。
演示按商品真实用法设计：手里已拿着软包开场，拆开取出白色干发巾，擦拭发根与头皮，最后蓬松收束；每个动作物理成立，拆包、取巾、擦拭的道具状态逐镜连贯，软包拆开后一直留在画面里或台面上，不凭空消失。
分镜要有节奏和景别变化，口播镜头与特写交替：至少 2 个商品特写（软包正面文字细节、干发巾的白色无纺布质感），至少 3 个使用特写（拆开软包取出干发巾、手持干发巾按压擦拭发根、手指穿过蓬松发丝）。特写镜头主播可以不入画或只露下半脸和手，台词以同一主播的画外音（voiceover）继续，不要无声空镜；露脸对镜头说话、口型同步的镜头不少于 4 个（开场与收尾必须露脸），其余为特写。每镜内机位固定，干净硬切，切点两侧同一道具状态一致。手指始终握着实物、不穿透；不要烟雾、光效或粒子特效。无 BGM、无画面文字、无 logo 贴纸。`;

const input = {
  requestId: jobId, images, presenterReferenceId: 1, productReferenceId: 2,
  presenter, language: 'th-TH', durationSec: 30, presenterGender: 'female',
  adMode: 'commerce', productName: 'lululemonster 柔·醒免洗洗发巾', productDescription: productFacts,
  packagingLock, requirements,
  voice: 'th-TH；年轻女声，清亮亲切，自然口语节奏，像朋友分享好物，近距离收音',
  subtitles: true, allowFallbackMulti: false, dryRun: false,
};

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, videoUrl: s.videoUrl, warnings: s.warnings, images: (s.images || []).map((i) => ({ id: i.id, path: i.path, referenceRole: i.referenceRole, referenceAction: i.referenceAction })), operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`), quality: s.quality, qualityReport: s.qualityReport && { status: s.qualityReport.status, issues: s.qualityReport.issues }, contentCheck: s.contentCheck && { status: s.contentCheck.status, issues: s.contentCheck.issues }, toneProfile: s.toneProfile, dialogueReview: s.dialogueReview });

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.status === 'awaiting_approval' && s.pendingApproval) {
      console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1));
      writeFileSync(join(outDir, 'pending-approval.json'), JSON.stringify({ jobId, status: s.status, pendingApproval: s.pendingApproval, toneProfile: s.toneProfile, dialogueReview: s.dialogueReview, warnings: s.warnings }, null, 2));
      writeFileSync(join(outDir, 'plan-snapshot.json'), JSON.stringify({ plan: s.plan, planPath: s.planPath, promptPath: s.promptPath, images: s.images }, null, 2));
      return s;
    }
    if (TERMINAL.includes(s.status)) { console.log('TERMINAL ' + JSON.stringify(brief(s), null, 1)); return s; }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

try {
  if (phase === 'submit') {
    const r = await jobs.start(input);
    console.log('STARTED ' + JSON.stringify({ jobId: r.jobId, status: r.status, stage: r.stage }));
    await poll(30);
  } else if (phase === 'resume') {
    const current = await jobs.status({ jobId });
    const approvalId = approvalArg || current.pendingApproval?.id;
    if (approvalArg && !current.pendingApproval) throw new Error('No pending approval; status=' + current.status);
    const r = await jobs.resume({ jobId, ...(approvalId ? { approvalId } : {}) });
    console.log('RESUMED ' + JSON.stringify({ status: r.status, stage: r.stage, error: r.error }));
    await poll(60);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify(brief(s), null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
