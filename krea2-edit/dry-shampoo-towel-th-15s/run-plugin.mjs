/**
 * lululemonster 柔·醒免洗洗发巾 15s 泰语口播：插件 0.8.47（源码树）标准流程，全新提示词与分镜。
 *   与 tiktok-product-1738318304630572518/outputs-gy-v4 同角色（Image 1 转身图）与同商品（Image 2 包装正面）。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   node run-plugin.mjs submit [v1|v2]   → 规划 → 停在 awaiting_approval（不提交 wan3）
 *   node run-plugin.mjs resume  [v1|v2] [approvalId]
 *   node run-plugin.mjs status  [v1|v2]
 */
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const [, , phase = 'status', tag = 'v1', approvalArg] = process.argv;
if (!['v1', 'v2'].includes(tag)) throw new Error('tag must be v1|v2');
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, 'outputs-' + tag);
mkdirSync(outDir, { recursive: true });
const jobId = `dry-shampoo-towel-th-15s-${tag}`;
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];
const inputs = join(base, 'inputs');

const images = [join(inputs, 'presenter-turnaround.png'), join(inputs, 'product-gy.png')];
const presenter = 'ONE adult woman only, exactly the woman in Image 1: young East Asian woman in her early twenties, sleek black hair pulled back into a low bun with a few fine loose strands at the cheeks, small silver stud earrings, natural makeup. Outfit locked piece by piece from Image 1: sheer white floral-lace mock-neck long-sleeve top with a solid white camisole panel at the front, cream wide-leg trousers, black strappy heeled sandals. Her hair stays in the same low bun for the whole film. Image 1 is a multi-view turnaround sheet of this one person: use it only for identity and outfit, never copy the panel grid, white studio background or multiple figures into the video.';

const productFacts = 'lululemonster 柔·醒免洗洗发巾：一片装独立白色纸质软包，净含量 6g，包内是一块柔软的白色无纺布干发巾。包装上印有的功效只有：深层滋养、无需水洗、速干清爽去油（柔醒之间·蓬松与香同时发生）。用法：拆开包装取出干发巾，直接擦拭发根与头皮，不用水洗。只能使用这些包装事实，不要编造成分、香型名称、留香时长、适用发质、价格或认证。';

const imageBindings = 'Image 1 只锁定主播身份、发型与服装；Image 2 锁定商品：白色软包的外观、配色、结构与全部印刷文字，包装正面朝镜头时每个字都要与 Image 2 一致。';

const packagingLock = '"lululemonster" / "柔·醒免洗洗发巾" / "Soft · Awake" / "Dry Shampoo Towel" / "柔醒之间·蓬松与香同时发生" / "深层滋养" / "Deep Nourishment" / "无需水洗" / "Quick-Drying" / "速干清爽去油" / "Refreshing and Degreasing without washing" / "净含量：6g" / "1 PCS"';

const requirements = `泰语（th-TH）UGC 电商口播广告，总长 15 秒，正好 4 镜（0-4、4-8、8-12、12-15 秒），不要增删或合并镜头。画面中始终只有主播一人；每镜她都在镜头前、正脸或四分之三脸、嘴部清晰可见，用自然的泰语口语对镜头说话（on_camera，原生对口型）。${imageBindings}
台词是客户确认的脚本：四句泰语逐字复制进各镜 dialogue（同样的字、不加引号、不加任何其他词），每句只说一遍，句首句尾不重复任何词；台词里不要出现数字或尺寸读法。
1) 0-4s 中近景：她坐在窗边的梳妆台前，右手捏起头顶一小缕头发对着镜头，发根看起来油腻、扁塌、无光泽。台词：{วันนี้รีบ ไม่ได้สระ ผมมันชี้แบน}
2) 4-8s 手部近景（她的脸在画面上方、嘴可见）：左手只捏着已撕开的白色软包侧边，右手把折叠的白色干发巾从包顶缓缓抽出、抖开。台词：{คลี่ผ้าออกมา ใช้ได้เลย ไม่ต้องล้างน้ำ}
3) 8-12s 近景（额头与双眼在画面下方、嘴可见）：白色干发巾贴着发际线与头顶分发线，沿分发线缓慢来回擦拭；擦过的发根变得干爽蓬松。台词：{เช็ดโคนผม ผมสะอาด ฟูขึ้น}
4) 12-15s 中近景：她的发根已干爽蓬松，右手把软包举到胸前、印刷正面平正对镜，左手捏着一缕蓬松的头发，对着镜头微笑。台词：{พกได้ทุกที่ หอมซ่าสดชื่น}
卖点是：不用水洗、随时随地可用、擦拭后发根干爽蓬松、留有清香。不要编造成分、香型、留香时长、价格。包装印刷面全程是硬挺平整的卡面：只捏侧边、手指不压字，正面只在第 2、4 镜朝向镜头，不弯曲不皱。手指始终不穿透头发与包装；干发巾全程同一块，不变形不变色。每镜一个主要动作，缓起缓停。环境：清晨卧室的浅色梳妆台，圆形镜子，窗纱透进的柔和日光从左侧照入，米白与浅木色，背景简洁。机位每镜固定，干净硬切，切点两侧头发、包装与服装状态一致。无 BGM、无画面文字、无 logo 贴纸。`;

const input = {
  requestId: jobId, images, presenterReferenceId: 1, productReferenceId: 2,
  presenter, language: 'th-TH', durationSec: 15, presenterGender: 'female',
  adMode: 'commerce', productName: 'lululemonster 柔·醒免洗洗发巾', productDescription: productFacts,
  packagingLock, requirements,
  voice: '泰语；年轻女声，清亮亲切，自然口语节奏，像朋友分享好物，近距离收音',
  subtitles: true, allowFallbackMulti: false, dryRun: false,
};

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, videoUrl: s.videoUrl, warnings: s.warnings, images: (s.images || []).map((i) => ({ id: i.id, path: i.path, referenceRole: i.referenceRole, referenceAction: i.referenceAction })), operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`), quality: s.quality, qualityReport: s.qualityReport, contentCheck: s.contentCheck && { status: s.contentCheck.status, issues: s.contentCheck.issues } });

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.status === 'awaiting_approval' && s.pendingApproval) {
      console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1));
      writeFileSync(join(outDir, 'pending-approval.json'), JSON.stringify({ jobId, status: s.status, pendingApproval: s.pendingApproval }, null, 2));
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
    console.log('STARTED ' + JSON.stringify(r));
    await poll(30);
  } else if (phase === 'resume') {
    const current = await jobs.status({ jobId });
    const approvalId = approvalArg || current.pendingApproval?.id;
    if (approvalArg && !current.pendingApproval) throw new Error('No pending approval; status=' + current.status);
    const r = await jobs.resume({ jobId, ...(approvalId ? { approvalId } : {}) });
    console.log('RESUMED ' + JSON.stringify({ status: r.status, stage: r.stage, error: r.error }));
    await poll(40);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify(brief(s), null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
