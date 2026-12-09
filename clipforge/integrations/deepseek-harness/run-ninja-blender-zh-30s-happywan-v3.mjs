import { resolveStandaloneConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';
import { copyFileSync, mkdirSync } from 'node:fs';

const jobId = 'ninja-blender-zh-30s-happywan-v3';
const jobs = new CommerceJobs(() =>
  resolveStandaloneConfig({
    overrides: {
      videoModel: 'happywan-prime',
      videoGenerationEnabled: true,
      imageTranslationMode: 'off',
    },
  })
);

const requirements = `30 秒中文电商口播，竖屏 9:16，同一台 NINJA 搅拌机，同一位女性，明亮居家厨房，浅木台面，左侧窗户自然光。严格按以下 9 个镜头与台词执行；花括号内的台词逐字使用，不得改写、不得增删：
1) 0-3s 打开器具：她揭开主壶的灰色壶盖，把盖子放在台面。台词：{早上就这一杯，一天都顺！}
2) 3-7s 倒入牛奶特写（壶口液面）：牛奶连续倒进壶口，液面升到 LIQUID FILL 线附近停住，不溢出。台词：{牛奶倒到刻度，一杯的量刚刚好。}
3) 7-11s 放入水果特写：草莓整颗连续倒入壶口，逐颗落下不瞬移不悬浮。台词：{草莓整颗放，不用切，超省事！}
4) 11-15s 合盖锁定特写：灰色壶盖对准壶口、顺时针拧紧至齐平锁定。台词：{盖子一拧就锁紧，怎么打都不洒！}
5) 15-19s 按动按钮特写：手指按下搅拌键，屏幕亮起，刀片转动。台词：{按一下，细腻程度它自己调！}
6) 19-23s 搅拌漩涡特写：牛奶与草莓在透明壶壁内旋成均匀顺滑的奶昔。台词：{打出来超顺滑，一点颗粒都没有！}
7) 23-25s 揭盖：取下壶盖。台词：{趁新鲜，开盖就倒！}
8) 25-28s 倒出特写：主壶从底座抬起倾倒，浓稠奶昔连续流入玻璃杯，底座留在台面原位。台词：{稠得挂杯，这一口太满足了！}
9) 28-30s 露脸品尝：她举杯微笑、喝一口并看向镜头。台词：{这杯，早上真爽！}

【必须避开的三个问题】
A. 露脸太少：全片至少 3 个镜头露出她的脸并对镜头说话（含结尾镜），任何连续两镜之间必须出现一次可识别的面部；关键步骤特写（倒牛奶、放草莓、拧盖、按按钮、倒出）尽量把脸或上半身保留在画面边缘。
B. 下装颜色漂移：每一镜都逐件写死她穿浅粉色亚麻直筒长裤（与参考图一致）；负面清单点名白裤子、浅灰长裤、裤色变浅或变色。
C. 台词呆板：台词已逐字给定，只讲喝到嘴里的好处，不许写手部动作或操作步骤；不得改写花括号内容。
【表情与语气】她的表情要生动有感染力：自然的笑容、眼神看向镜头、有情绪起伏；口播语气明亮有热情、像真心推荐好物，不面无表情念稿、不喊麦、不夸张。
【动作流畅度】倒牛奶和倒水果连续、由手腕倾斜驱动，不瞬移不穿模不漂浮；壶盖沿螺纹连续旋转、接触点连续；手不穿过壶身或水果；每镜只做一个主动作，缓起缓停；电机底座全程立在台面原位，壶被抬起时底座不得消失。
【其他】全片只出现这一位女性；每镜机位固定，切换用动作匹配或硬切，切点两侧物体状态一致；商品只用主壶+电机底座，参考图里的两个随行小杯不出现在画面中；无 BGM，保留原生口播与倒液、水果落壶、按键、搅拌声。`;

const result = await jobs.start({
  requestId: jobId,
  images: [
    '/root/video-make/krea2-edit/ninja-blender-zh-v1/inputs/1-character.png',
    '/root/video-make/3fd13f40b14549079446810bd8c3b1b4~tplv-fhlh96nyum-resize-webp_800_800.webp',
  ],
  adMode: 'commerce',
  durationSec: 30,
  language: 'zh-CN',
  presenterGender: 'female',
  presenterReferenceId: 1,
  productReferenceId: 2,
  productName: 'NINJA 搅拌机（TOTAL TEXTURE CONTROL）',
  productDescription:
    '银灰色 Ninja 搅拌机套装：拉丝不锈钢马达底座，黑色数字显示屏与一排圆形功能按键（BLEND / MIX / PUREE / MASH、PULSE、START/STOP），面板印 TOTAL TEXTURE CONTROL；高透明主搅拌壶带灰色把手，壶身印 MAX FILL 与 LIQUID FILL 刻度线，壶底为不锈钢刀片，配灰色壶盖；套装另含一个带盖随行杯和一个刀头杯。用途：把牛奶、水果等食材打成奶昔。不得虚构功率、转速、营养、医疗或减肥功效。',
  presenter:
    '成年东亚女性，二十多岁，齐下巴的黑色短碎发、额前碎发，鹅蛋脸、肤色白皙、鼻颊有淡淡雀斑，深棕色大眼、柔和唇形、右嘴角下方一颗小痣；穿浅粉色细吊带小纽扣背心、浅粉色亚麻直筒长裤（与参考图同色）、浅粉色平底鞋；自然裸妆，真实皮肤纹理，表情生动有笑容。场景为明亮的高调居家厨房。',
  voice: '成年女性，普通话，明亮有活力、带笑意，语气有起伏和热情，像真心推荐好物，不喊麦不夸张。',
  packagingLock:
    '只保留机身与壶身原有印刷：NINJA、TOTAL TEXTURE CONTROL、MAX FILL、LIQUID FILL、START/STOP、PULSE、BLEND、MIX、PUREE、MASH；不添加价格、功效、促销或广告叠字。',
  requirements,
  subtitles: true,
  dryRun: false,
});

console.log('STARTED ' + JSON.stringify(result));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let approved = false;
let last = '';
for (let i = 0; i < 900; i++) {
  await sleep(5000);
  const s = await jobs.status({ jobId });
  const line = `${s.status} / ${s.stage || ''}`;
  if (line !== last) { last = line; console.log(`[${new Date().toISOString()}] ${line}`); }
  if (s.status === 'awaiting_approval' && s.pendingApproval && !approved) {
    console.log('PENDING ' + JSON.stringify({ model: s.pendingApproval.model, seconds: s.pendingApproval.billedSeconds, requests: s.pendingApproval.requests }));
    approved = true;
    const r = await jobs.resume({ jobId, approvalId: s.pendingApproval.id });
    console.log('RESUMED ' + JSON.stringify(r));
  }
  if (['done', 'failed', 'cancelled', 'interrupted'].includes(s.status)) {
    if (s.videoPath) {
      mkdirSync('/root/video-make/krea2-edit/ninja-blender-happywan-30s-v3/outputs', { recursive: true });
      copyFileSync(s.videoPath, '/root/video-make/krea2-edit/ninja-blender-happywan-30s-v3/outputs/final.mp4');
      console.log('COPIED /root/video-make/krea2-edit/ninja-blender-happywan-30s-v3/outputs/final.mp4');
    }
    console.log('TERMINAL ' + JSON.stringify({
      status: s.status, stage: s.stage, error: s.error, videoPath: s.videoPath,
      subtitlesBurned: s.subtitlesBurned, quality: s.quality,
      qualityReport: s.qualityReport ? { status: s.qualityReport.status, issues: s.qualityReport.issues } : null,
      dialogueReview: s.dialogueReview?.overall, warnings: s.warnings,
    }, null, 2).slice(0, 12000));
    break;
  }
}
jobs.close();