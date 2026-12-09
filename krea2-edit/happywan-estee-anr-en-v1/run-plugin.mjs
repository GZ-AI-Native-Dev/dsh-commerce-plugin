/**
 * Estée Lauder ANR 精华 15s 英文口播（happywan-prime 对照 wan3 版 commerce-estee-anr-v2）。
 * 同一角色转面图 + 同一商品图 + 同场景（现代浴室梳妆台）+ 同 3 句英文台词 + 硬身份锁（v2 修复换脸问题），仅换模型，供逐组对比。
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
const jobId = 'happywan-estee-anr-en-v1' + (process.env.JOB_SUFFIX || '');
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
  productName: 'Estée Lauder Advanced Night Repair 精华',
  productDescription: '雅诗兰黛小棕瓶：琥珀色方形玻璃瓶、金色金属瓶口环、白色滴管胶头、透明细长滴管与瓶身标签（ESTÉE LAUDER / Advanced Night Repair / Synchronized Multi-Recovery Complex），不虚构价格、优惠、成分或认证。',
  presenter: 'ONE adult presenter only: the East Asian woman in Image 1 (black long hair in a single side braid over one shoulder, cyan chiffon scarf, pale sheer light-blue fitted long-sleeve top under a white lace V-neck vest, long skirt, beige flats). HARD IDENTITY LOCK: her face, hair, braid, scarf and outfit stay identical in every shot of the whole film; no second model, no face switch, no mixed identity at any cut. No other person on camera. Setting: a bright modern bathroom vanity with a white countertop, a window on the left, warm wood wall and a white bathtub; real home feel, calm and personal.',
  voice: '自然年轻女声英文口播，平静亲切，语速从容，像晚间护肤分享',
  requirements: '英文（en-US）UGC 商品口播，15 秒。分 3 镜（0-5s / 5-10s / 10-15s），动作与台词如下（与 wan3 v2 原版一致，供模型对照）：(1) 她对镜微笑开口，手持小棕瓶举到胸前入画；(2) 特写展示琥珀方瓶：金色瓶口环、白色滴管胶头、透明滴管与标签，字样与 Image 2 一致、平整印刷不反光；(3) 她用滴管将精华点按到脸颊，轻按吸收，微笑收尾。【台词逐字锁定（英文）】Shot 1: "Tired skin? I start my night with this one serum." Shot 2: "This is the Estée Lauder bottle, gold cap, white dropper, clear pipette." Shot 3: "I press it to my cheek, and that\'s my real routine."【硬性身份与商品规范】全程同一张脸、同侧辫、同围巾同穿搭；瓶身不变形、滴管不漂浮、瓶盖不脱落、无第二只瓶；滴管接触皮肤动作连续真实，手指握持接触点连续，缓起缓停。转场为干净硬切，每个切点写明类型与切点条件，切点两侧物体状态一致（瓶的握持方式、滴管状态、光线逐镜衔接）。出镜说话（脸与口型可见）每镜都要；台词完整句跨切点，不截断音节。画面只有她一人。无音乐；成片自动烧英文字幕（与 wan3 版口径一致）。',
  language: 'en-US', durationSec: 15, presenterGender: 'female',
  subtitles: true, dryRun: process.env.DRY_RUN === '1',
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
