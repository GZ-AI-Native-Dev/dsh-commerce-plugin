import { resolveStandaloneConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';

// 按要求用 happywan-prime（覆盖宿主配置里的 wan3），其余走插件标准口播流程。
const jobs = new CommerceJobs(() =>
  resolveStandaloneConfig({
    overrides: {
      videoModel: 'happywan-prime',
      videoGenerationEnabled: true,
      imageTranslationMode: 'off',
    },
  })
);

const requirements = `30 秒中文电商口播，竖屏 9:16，同一台 NINJA 搅拌机，同一位女性，明亮居家厨房，浅木台面，左侧窗户自然光。演示顺序固定为：
1) 打开器具：她揭开主壶的灰色壶盖，把盖子放在台面上（盖子从第一帧起就在手可及的位置）；
2) 倒入牛奶：把牛奶从瓶/盒倒进壶口，连续白色液流，液面升到 LIQUID FILL 线附近停住，不溢出；
3) 放入水果：把草莓等水果从碗里连续倒入壶口，水果逐颗落下，不瞬移、不悬浮；
4) 合盖锁定：把灰色壶盖对准并顺时针拧紧，直到与壶口齐平锁定；
5) 按动按钮：手指按下搅拌键，屏幕亮起，刀片转动，牛奶与水果在透明壶壁内旋成均匀奶昔；
6) 倒出品尝：取下壶盖、把主壶从底座上抬起倾倒，奶昔连续流入玻璃杯，她微笑品尝。
关键的 2、3、4、5、6 步各给一个特写（壶口液面、水果落下、壶盖锁扣、面板与漩涡、倒出品），其余用中景/半身。
动作流畅度是重点：倒牛奶和倒水果必须连续、由手腕倾斜驱动，不出现瞬移、穿模、漂浮或液体凭空出现；壶盖沿螺纹连续旋转、接触点连续；手不穿过壶身/水果；每个镜头只做一个主动作，缓起缓停。电机底座全程立在台面原位，壶被抬起时底座不得消失。全片只出现这一位女性，只在最后一步露脸对镜头说话；每镜机位固定，切换用动作匹配或硬切，切点两侧物体状态一致。商品只用主壶+电机底座，参考图里的两个随行小杯不出现在画面中。无 BGM，保留原生口播、倒液声、水果落壶声、按键声与搅拌电机声。
台词要求：口语化种草短句，讲用起来顺手、省心、打得匀的好处，不写说明书式的步骤旁白；每镜不超过该镜秒数×4字，留呼吸感，不赶词。`;

const result = await jobs.start({
  requestId: 'ninja-blender-zh-30s-happywan-v2',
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
    '成年东亚女性，二十多岁，齐下巴的黑色短碎发、额前碎发，鹅蛋脸、肤色白皙、鼻颊有淡淡雀斑，深棕色大眼、柔和唇形、右嘴角下方一颗小痣；穿浅粉色细吊带小纽扣背心和同色系直筒亚麻长裤、浅粉色平底鞋；自然裸妆，真实皮肤纹理。场景为明亮的高调居家厨房。',
  packagingLock:
    '只保留机身与壶身原有印刷：NINJA、TOTAL TEXTURE CONTROL、MAX FILL、LIQUID FILL、START/STOP、PULSE、BLEND、MIX、PUREE、MASH；不添加价格、功效、促销或广告叠字。',
  requirements,
  subtitles: true,
  dryRun: false,
});

console.log(JSON.stringify(result, null, 2));

for (let i = 0; i < 240; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const s = await jobs.status({ jobId: result.jobId });
  console.log(`[${new Date().toISOString()}] status=${s.status} stage=${s.stage}`);
  if (['awaiting_approval', 'prepared', 'done', 'failed', 'cancelled'].includes(s.status)) {
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, plan: s.plan, error: s.error, warnings: s.warnings, dialogueReview: s.dialogueReview }, null, 2).slice(0, 16000));
    break;
  }
}
jobs.close();