/**
 * LV Giant Monogram 托特包 15s 英文口播（happywan-prime 对照 wan3 复刻版 clone-lv-tote-woman-v2）。
 * 同一角色转面图 + 同一商品图 + 同场景（豪华步入式衣柜）+ 同 4 句英文台词，仅换模型，供逐组对比。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   DRY_RUN=1 node run-plugin.mjs submit   → 只跑规划与闸门，停在 prepared（不提交视频）
 *   AUTO_RESUME=1 node run-plugin.mjs submit → prepared 后自动付费提交（须先经用户确认）
 *   node run-plugin.mjs resume <approvalId> → 手动付费提交
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0860/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0860/package/jobs.mjs';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({
  overrides: {
    videoModel: 'happywan-prime',
    videoGenerationEnabled: true,
    imageTranslationMode: 'off',
  },
}));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phase = process.argv[2] || 'status';
const jobId = 'happywan-lv-tote-en-v1' + (process.env.JOB_SUFFIX || '');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); return s; }
    if (TERMINAL.includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings }, null, 1));
      if (s.videoPath) { mkdirSync(join(base, 'outputs'), { recursive: true }); copyFileSync(s.videoPath, join(base, 'outputs/final.mp4')); console.log('COPIED ' + join(base, 'outputs/final.mp4')); }
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

const common = {
  adMode: 'commerce',
  images: [join(base, 'inputs/1-presenter.png'), join(base, 'inputs/2-product.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: 'Louis Vuitton Giant Monogram 托特包',
  productDescription: '超大号棕色 Giant Monogram 涂层帆布托特包：深棕色皮革饰边、两根滚圆皮质顶部提手、宽阔开口、软质有型帆布包身；正面满印超大 Monogram 图案。空包展示（不装取物品），不虚构价格、优惠、材质认证。',
  presenter: 'ONE adult presenter only: the young woman in Image 1 (dark brown hair parted at the centre and swept back into a low loose bun with a few loose strands at the temples and cheeks, thick straight dark eyebrows, grey-green eyes, oval face with fair skin and natural rosy blush, full rose-pink lips). Outfit: pale peach-apricot cotton-linen midi dress with a V neckline, cream eyelet-lace trim bands, fine vertical front pleats, small pearl-like buttons down the front placket, loose three-quarter sleeves; cream flat shoes; a thin gold chain necklace with a small blue teardrop pendant. Her outfit, hair and necklace stay identical for the whole film. No other person on camera. Setting: a luxury walk-in closet with light oak built-in shelving, open cubbies holding handbags and folded clothes, a tall window at the back left with warm soft daylight mixing with warm indoor light; medium-low warm exposure, soft shadows kept on the wood, not overlit.',
  voice: '自然年轻女声英文口播，随性自信，像朋友分享最爱的一只包',
  requirements: '英文（en-US）UGC 商品口播，15 秒。动作链必须按以下顺序自然连贯（与 wan3 原版一致，供模型对照）：(1) 她站在衣柜前，右手握住一根顶部提手将托特包提在胸前，完整 Monogram 正面朝镜头，轻轻一提后稳住，微笑对镜头说话；(2) 同一只右手将包向前倾，宽阔开口面向镜头展示空包内部，停一拍后放回垂直；(3) 放低托特包，右前臂穿过两根提手，让包挂在臂弯一侧，低头看提手再回望镜头；(4) 将包抬到右前臂上与脸同高，Monogram 正面朝镜头，轻晃一次后停稳，微笑收尾。【台词逐字锁定（每镜一句，英文）】Shot 1: "Okay, this is the bag everyone keeps asking me about." Shot 2: "It is huge. It fits absolutely everything." Shot 3: "And the handles are actually really comfy to carry." Shot 4: "Honestly, it goes with every single thing I wear."【硬性物理规范】软质有型帆布包：受重力下垂，任何动作后轻微摆动再停稳；滚圆皮质提手受力弯曲、绝不僵硬漂浮；全片空包，不装不取任何物品；手指持续真实环绕提手、不穿透；每镜单一主要动作，缓起缓停带自然运动模糊；包、项链、裙装每帧恒存不变、不消失不复制。转场为干净硬切，每个切点写明类型与切点条件，切点两侧物体状态一致（提手握持、包身倾角、项链、光线逐镜衔接）。出镜说话（脸与口型可见）每镜都要；台词完整句跨切点，不截断音节。画面只有她一人；每镜同脸同发型同穿搭。无音乐、无烧字。',
  language: 'en-US', durationSec: 15, presenterGender: 'female',
  subtitles: false, dryRun: process.env.DRY_RUN === '1',
};

try {
  if (phase === 'submit') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    let s = await poll(30);
    if (s.status === 'prepared' || s.pendingApproval) {
      const approvalId = s.pendingApproval?.approvalId || s.next?.approvalId;
      console.log('PREPARED ' + JSON.stringify({ next: s.next, promptPath: s.promptPath, planPath: s.planPath, approvalId }));
      if (process.env.AUTO_RESUME === '1' && approvalId) {
        console.log('AUTO_RESUME → paid submission (user pre-approved this session)');
        const r2 = await jobs.resume({ jobId, approvalId });
        console.log('RESUMED ' + JSON.stringify(r2));
        s = await poll(90);
      }
    }
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(90);
  } else if (phase === 'paid') {
    // 已在本会话获用户批准：resume（无 approvalId）→ 触发计费审批卡 → 带 id 续跑 → 出片
    let r = await jobs.resume({ jobId });
    console.log('RESUME1 ' + JSON.stringify(r));
    let s = await poll(5);
    if (s.pendingApproval) {
      const approvalId = s.pendingApproval.id;
      console.log('APPROVAL_CARD ' + JSON.stringify(s.pendingApproval));
      const r2 = await jobs.resume({ jobId, approvalId });
      console.log('RESUME2 ' + JSON.stringify(r2));
      s = await poll(90);
    } else if (s.status === 'prepared' || s.status === 'awaiting_approval') {
      console.log('NO_APPROVAL_CARD ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next }));
    }
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
