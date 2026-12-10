/**
 * 时尚广告 20s · 男模 + 玫瑰金 Rolex Day-Date · 庄园 + 宾利 Flying Spur
 * 插件 0.8.81（最新时尚流程）+ happywan-prime，9:16、720P、无对白、无字幕、原生环境声。
 * 用法（必须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   DRY_RUN=1 node run-plugin.mjs submit      → 规划 + 提示词闸门，停在 prepared（不提交视频）
 *   node run-plugin.mjs resume                → 付费提交（须先经用户确认）
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0881/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0881/package/jobs.mjs';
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
const jobId = 'fashion-rolex-bentley-manor-20s-v2' + (process.env.JOB_SUFFIX || '');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); return s; }
    if (TERMINAL.includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport, quality: s.quality }, null, 1));
      if (s.videoPath) { mkdirSync(join(base, 'outputs'), { recursive: true }); copyFileSync(s.videoPath, join(base, 'outputs/final.mp4')); console.log('COPIED ' + join(base, 'outputs/final.mp4')); }
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

const requirements = `【整体调性】高级时装杂志 editorial 短片：克制、冷峻、优雅、有呼吸感；不是电商口播、不是街头走秀、不是炫技转场。自然光与建筑肌理为主，低饱和暖中性色，细颗粒，真实皮肤与织物纹理，controlled highlights，中低调曝光，绝不塑料感或 CG 感。

【场景】欧洲庄园（estate/manor）：浅色石砌立面、拱形窗、修剪整齐的绿篱、碎石车道、午后侧逆光。画面里只有一位男模和一堵庄园立面、一辆停着的车。

【人物锁】严格按 Image 1：深色中长卷发、浅橄榄肤色、白色细竖条纹衬衫（领口敞开两粒扣）、白色长裤、白色球鞋、细银链项链。同一张脸、同一发型、同一套衣服、同一条项链贯穿全片，不换装、不换脸。左手腕佩戴本品。

【商品锁】严格按 Image 2：玫瑰金 Rolex Day-Date 腕表——President 三格半圆链带、三角坑纹表圈、香槟玫瑰色表盘、金色罗马数字时标、12 点位星期窗显示 FRIDAY、3 点位日期窗显示 8 并带 Cyclops 放大镜。结构与颜色逐帧锁定，不增删按钮、不改字标、不换金属色。表戴在左手腕，袖口微微上推露出表盘。

【道具 · Image 3】一辆银色宾利 Flying Spur 轿车静止停在碎石车道上：黑色矩阵格栅、镀铬外框、黑色 22 寸轮毂、橙色刹车卡钳、车头 New Flying Spur 字牌、飞翼 B 立标。Image 3 只锁定这辆车的外观设计与配色，忽略它的白色影棚背景、棚拍构图与地面反光板；车在庄园碎石道上按自然日光停放。车只是场景道具，不抢商品；车身反光自然，不出现第二个司机或乘客。

【镜头清单】20 秒 5 镜，每镜 4 秒，时间连续：
Shot 1（0-4s）全景建立：庄园石墙立面 + 碎石车道 + 银色宾利 + 男模全身站在车侧。机位固定，人物已在画面中，不走进画面、无新开场；他一只手轻搭在车顶/车门上沿，重心稳定。观众一眼看清庄园、车、人三者的空间关系。
Shot 2（4-8s）中景：男模侧身倚靠在宾利前翼子板/车门旁，一侧肩膀贴车身，手臂自然搭在车身上；视线看向画外远处。衣料随呼吸与倚靠产生轻微褶皱，动作缓慢、克制。
Shot 3（8-12s）手腕特写：左手腕搭在车身腰线上，另一只手轻推衬衫袖口，露出玫瑰金表链与表盘；金属在侧逆光下出现受控高光，表链随手腕微动。
Shot 4（12-16s）极近特写（微距）：表盘正面——罗马数字、星期窗 FRIDAY、日期窗 8、三角坑纹表圈；手腕极缓慢转动，让光沿金属边缘移动。商品结构清楚可辨。
Shot 5（16-20s）收尾：回到中近景，男模抬眼看向镜头（或缓慢转头看向车前方），手腕自然停在胸前/身侧，表盘仍可见；一个干净、有生命力的轻落点，不用长时间静物定格。

【转场与切点】只用一个母题：从「人和车的空间关系」逐层收进「腕上的表」，最后回到人的视线。
- Cut 1→2（4.0s）：eyeline/action match。前镜他手搭车顶、身体朝车；后镜从同一侧身姿态继续，肩膀贴向车身，方向一致，不重置站姿。
- Cut 2→3（8.0s）：graphic match。用车身腰线/袖口的斜线接手腕特写；前镜手臂已搭在车身上，后镜同一只手、同一袖口、同一表，切点落在袖口刚被推起时。
- Cut 3→4（12.0s）：continuous match。后镜延续手腕极缓慢的转动，直接推成表盘微距；不换手、不换表、不换光向。
- Cut 4→5（16.0s）：eyeline match。从表盘抬起视线接回人物眼睛/半身；切点在他抬眼动作开始后、视线落稳前。
每个切点两侧：同一个人、同一套衣服、同一块表在同一只左手腕、同一光向；干净硬切，不用长叠化制造重影。

【声音】无对白、无旁白、无字幕、无 BGM。只有现场声：庄园微风、远处鸟鸣与树叶、衬衫与西裤布料摩擦、皮鞋踩碎石、手表机芯极轻的滴答。声音随动作出现，切点处环境声连续。

【禁止】不要第二个人、不要分屏/双人/镜像；不要走秀式连续转身、不要突然换景换装；不要商品变形、改色、改字标；不要塑料蜡感皮肤、磨皮、过曝、洪水光；不要字幕、水印、广告叠字；不要复制 Image 1 的拼版/白底四视图，也不要复制 Image 2 的白底产品图构图。`;

const presenter = 'the exact man in Image 1: dark wavy medium-length hair, light olive skin with freckles, white pinstripe shirt worn open at the collar, white trousers, white sneakers, thin silver chain necklace; identical face, hair and outfit in every shot.';

const productDescription = 'Rose-gold Rolex Day-Date wristwatch: three-link semi-circular President bracelet, fluted bezel, champagne rose dial, gold Roman numeral hour markers, day window at 12 o\'clock reading FRIDAY, date window at 3 o\'clock reading 8 with Cyclops lens. Lock structure, material, colour and dial details exactly to Image 2.';

const common = {
  adMode: 'fashion',
  images: [join(base, 'inputs/1-presenter.png'), join(base, 'inputs/2-product.webp'), join(base, 'inputs/3-car.jpg')],
  presenterReferenceId: 1,
  productReferenceId: 2,
  presenter,
  productName: 'Rolex Day-Date 玫瑰金腕表',
  productDescription,
  requirements,
  language: 'en-US',
  durationSec: 20,
  subtitles: false,
  dryRun: process.env.DRY_RUN === '1',
};

try {
  if (phase === 'submit') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(30);
    if (s.status === 'prepared') console.log('PREPARED ' + JSON.stringify({ next: s.next, promptPath: s.promptPath, planPath: s.planPath }));
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(90);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }