#!/usr/bin/env node
// showcase 多变体展示广告 dry-run 驱动：9 张 TikTok 波点裙素材（7 模特画廊 + 2 SKU 平铺）→ ingest → 逐图分析 → SHOWCASE_DIRECTION 规划 → 校验 → 提示词。dryRun 不提交 Wan。
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { readFile } from 'node:fs/promises';

const c = await resolveStandaloneConfig({ profileFile: '/root/video-make/test6/clipforge.profile.yml' });
console.log('config ok:', { llm: c.llm.model, video: c.video.model, refSet: c.referenceSetMode, videoGen: c.videoGenerationEnabled });

const jobs = new CommerceJobs(async () => c, { publishFile: async () => undefined });
try {
  const start = await jobs.start({
    images: [
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-01.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-02.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-03.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-04.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-05.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-06.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/gallery-07.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/sku-coffee-brown.webp',
      '/root/video-make/test6/tiktok_pdp_scrape/sku-white.webp',
    ],
    productName: '波点连衣裙',
    productDescription: '圆领短袖波点连衣裙，收腰A字裙摆，多色可选：棕、黑、奶黄、酒红、白',
    adMode: 'showcase',
    durationSec: 9,
    language: 'zh-CN',
    presenterGender: 'female',
    subtitles: false,
    requirements: '不同模特×不同颜色变体×不同场景轮换快切，像街头快剪广告：每位模特一个可执行的小动作（扶包、拢头发、点地、转身），坐姿站姿表情彼此不同，不重复构图，无对白。',
    requestId: 'test6-showcase-001',
    dryRun: true,
  });
  console.log('start:', JSON.stringify(start));
  for (;;) {
    const s = await jobs.status({ jobId: 'test6-showcase-001' });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done', 'needs_review', 'blocked', 'failed', 'interrupted'].includes(s.status)) break;
    await new Promise(r => setTimeout(r, 15_000));
  }
  const final = await jobs.status({ jobId: 'test6-showcase-001' });
  console.log('final:', JSON.stringify({ status: final.status, stage: final.stage, error: final.error, prompt: final.prompt?.slice(0, 400), scenes: final.plan?.scenes?.map(s => [s.start, s.end, s.action?.slice(0, 40), s.dialogue?.slice(0, 20)]) }, null, 1));
  const plan = JSON.parse(await readFile('/root/video-make/test6/jobs/test6-showcase-001.json', 'utf8'));
  console.log('plan.referenceBindings:', JSON.stringify(plan.plan?.referenceBindings, null, 1)?.slice(0, 1500));
} finally {
  jobs.close();
}
