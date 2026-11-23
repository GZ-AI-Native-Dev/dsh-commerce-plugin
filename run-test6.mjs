#!/usr/bin/env node
// test6 时尚广告驱动脚本：4 张商品图 → 插件完整管线（ingest → plan → submit → poll → gate → deliver）
// 0.7.9 正式包（dist 解压）；源码目录缺 native-manifest.json，不能直接跑
import { resolveStandaloneConfig } from '/tmp/opencode/plugin-079/package/config.mjs';
import { CommerceJobs } from '/tmp/opencode/plugin-079/package/jobs.mjs';
import { readFile } from 'node:fs/promises';

const c = await resolveStandaloneConfig({ profileFile: '/root/video-make/test6/clipforge.profile.yml' });
console.log('config ok:', { llm: c.llm.model, video: c.video.model, refinement: c.imageRefinement?.enabled, translation: c.imageTranslation.enabled, refSet: c.referenceSetMode, videoGen: c.videoGenerationEnabled });

const jobs = new CommerceJobs(async () => c, { publishFile: async () => undefined });
try {
  const start = await jobs.start({
    images: [
      '/root/video-make/test6/2fa54fa0379e430cba5cd2e92eaa0d86~tplv-fhlh96nyum-resize-webp_800_800.webp',
      '/root/video-make/test6/910fe58114e54028bb8c9d2c68667d60~tplv-fhlh96nyum-resize-webp_800_800.webp',
      '/root/video-make/test6/970a6c5488294d0b8537f7fd08029b91~tplv-fhlh96nyum-resize-webp_800_800.webp',
      '/root/video-make/test6/7091b7f5156a4e1ab5ae2f3752779fc8~tplv-fhlh96nyum-crop-webp_800_800.webp',
    ],
    productName: '女士运动抽绳宽腿裤',
    productDescription: '轻薄透气抽绳束腰阔腿裤，运动休闲两用，多色可选',
    adMode: 'fashion',
    durationSec: 15,
    language: 'zh-CN',
    presenterGender: 'female',
    subtitles: false,
    requirements: '街头感、阳光、趣味：城市街头/球场边的真实光线下，模特轻松活泼地穿这条阔腿裤——迈步、转身、拎包、玩球拍，裙摆裤摆随动作摆动，有阳光感和街头活力，动作有因果、镜头有变化，不要僵硬摆拍。',
    requestId: 'test6-fashion-001',
    dryRun: false,
  });
  console.log('start:', JSON.stringify(start));
  for (;;) {
    const s = await jobs.status({ jobId: 'test6-fashion-001' });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done', 'needs_review', 'blocked', 'failed', 'interrupted'].includes(s.status)) break;
    await new Promise(r => setTimeout(r, 15_000));
  }
  const final = await jobs.status({ jobId: 'test6-fashion-001' });
  console.log('final:', JSON.stringify({ status: final.status, stage: final.stage, error: final.error, videoPath: final.videoPath, nativeVideoPath: final.nativeVideoPath, plan: final.plan?.scenes?.length }, null, 1));
} finally {
  jobs.close();
}
