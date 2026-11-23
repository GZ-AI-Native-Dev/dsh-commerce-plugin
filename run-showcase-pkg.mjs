#!/usr/bin/env node
// showcase dry-run 驱动，使用打包后的 0.8.0 包验证发布产物。9 张 TikTok 波点裙素材 → ingest → 逐图分析 → SHOWCASE_DIRECTION 规划 → 校验。dryRun 不提交 Wan。
import { resolveStandaloneConfig } from '/tmp/opencode/plugin-080/package/config.mjs';
import { CommerceJobs } from '/tmp/opencode/plugin-080/package/jobs.mjs';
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
    requestId: 'test6-showcase-pkg080',
    dryRun: true,
  });
  console.log('start:', JSON.stringify(start));
  for (;;) {
    const s = await jobs.status({ jobId: 'test6-showcase-pkg080' });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done', 'needs_review', 'blocked', 'failed', 'interrupted', 'prepared'].includes(s.status)) break;
    await new Promise(r => setTimeout(r, 15_000));
  }
  const final = await jobs.status({ jobId: 'test6-showcase-pkg080' });
  const job = JSON.parse(await readFile('/root/video-make/test6/jobs/test6-showcase-pkg080.json', 'utf8'));
  console.log('final:', JSON.stringify({ status: final.status, stage: final.stage, error: final.error, scenes: job.plan?.scenes?.length, presenter: job.plan?.presenter, voice: job.plan?.voice }, null, 1));
} finally {
  jobs.close();
}
