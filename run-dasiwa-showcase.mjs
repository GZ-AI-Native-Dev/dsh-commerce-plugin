#!/usr/bin/env node
// DaSiWa 30s 多变体展示 —— 第一步：用现成 showcase 模式 + requirements 驱动多颜色，
// dry-run 只产出「规划 + wan3-pe 五段式 prompt」，不提交 Wan 3，不改动插件任何配置/代码。
// 输入用已抓取并核验的 9 张 Ralph Lauren 夹克图（navy×6 / 米色×1 / 黑色×1），跳过重复抓取。
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const IMG = n => `/root/video-make/test6/jobs/pdp-ralphlauren-jacket-001/product-${n}.png`;
const images = [1,2,3,4,5,6,7,8,9].map(IMG);
const REQ = '多变体颜色展示广告：同一款 Polo Ralph Lauren 拉链立领夹克，必须呈现至少 2-3 种不同颜色（深藏蓝 navy、米色 beige、黑色 black），镜头之间切换夹克颜色，覆盖全部已给颜色；保持同一版型与人物形象高度一致，高端都市环境；奢华电影感——柔和侧光、低饱和色调、缓慢推拉与跟移镜头、面料与马球徽标质感特写；快节奏 editorial 剪辑，无对白。';

const c = await resolveStandaloneConfig({ profileFile: '/root/video-make/test6/clipforge.profile.yml' });
console.log('config:', { llm: c.llm.model, video: c.video.model, protocol: c.video.protocol, refSet: c.referenceSetMode, wan3pe: c.preferences.wan3PromptEnhance });
const jobs = new CommerceJobs(async () => c, { publishFile: async () => undefined });
const id = 'pdp-rl-jacket-dasiwa-30s';
try {
  await jobs.start({
    images,
    productName: 'Polo Ralph Lauren Bi-Swing Jacket',
    productDescription: '轻量柔软微纤维外壳拉链立领夹克，Polo 马球徽标，多款颜色可选',
    adMode: 'showcase',
    durationSec: 30,
    language: 'en-US',
    presenterGender: 'auto',
    subtitles: false,
    requirements: REQ,
    requestId: id,
    dryRun: true,
  });
  for (;;) {
    const s = await jobs.status({ jobId: id });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done','needs_review','blocked','failed','interrupted','prepared'].includes(s.status)) break;
    await new Promise(r => setTimeout(r, 20_000));
  }
  const job = JSON.parse(await readFile('/root/video-make/test6/jobs/' + id + '.json','utf8'));
  console.log('plan.adMode scenes:', job.plan?.scenes?.length);
  console.log('=== wan3Prompt(五段式) ===');
  console.log(job.wan3Prompt || '(无)');
} finally { jobs.close(); }
