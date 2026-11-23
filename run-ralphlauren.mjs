#!/usr/bin/env node
// Polo Ralph Lauren 夹克 15 秒时尚广告（奢华高级感）——先 dry-run 验证抓取/规划/优化，不提交 Wan 3。
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { readFile } from 'node:fs/promises';

const URL = 'https://shop.tiktok.com/us/pdp/polo-ralph-lauren-bi-swing-jacket-lightweight-soft-microfiber-shell-crisp-weather-essential/1732222688794808819?source=ecommerce_searchresult&enter_method=feed_list_search_word&first_entrance=google&first_entrance_position=LeftPanel_categories&first_entrance_tt_scene=seo&btm_pre=a18064.b62519.c89434.d59008_i1&btm_pre_show_id=21a659b5-a6ac-40aa-b49e-0faea301bee8&btm_transfer_id=ae9fb84f-2c9a-49b7-959a-771a886431aa&btm_ppre=a18064.b78616.c85593.d73246';
const REQ = '奢华高级感：电影级柔和侧光、高级低饱和色调、克制而自信的成年模特、缓慢优雅的推拉与跟移镜头，精致剪裁与微纤维面料质感特写，整体呈现高端时尚编辑片质感，无对白。';

const c = await resolveStandaloneConfig({ profileFile: '/root/video-make/test6/clipforge.profile.yml' });
console.log('config:', { llm: c.llm.model, video: c.video.model, refSet: c.referenceSetMode, videoGen: c.videoGenerationEnabled, wan3pe: c.preferences.wan3PromptEnhance });
const jobs = new CommerceJobs(async () => c, { publishFile: async () => undefined });
const id = 'pdp-ralphlauren-jacket-001';
try {
  const start = await jobs.start({
    url: URL,
    productName: 'Polo Ralph Lauren Bi-Swing Jacket',
    productDescription: '轻量柔软微纤维外壳夹克， crisp weather essential，Ralph Lauren 标志性版型',
    adMode: 'fashion',
    durationSec: 15,
    language: 'en-US',
    presenterGender: 'auto',
    subtitles: false,
    requirements: REQ,
    requestId: id,
    dryRun: true,
  });
  console.log('start:', JSON.stringify(start));
  for (;;) {
    const s = await jobs.status({ jobId: id });
    console.log('status:', s.status, s.stage ?? '', s.error ?? '');
    if (['done', 'needs_review', 'blocked', 'failed', 'interrupted', 'prepared'].includes(s.status)) break;
    await new Promise(r => setTimeout(r, 20_000));
  }
  const job = JSON.parse(await readFile('/root/video-make/test6/jobs/' + id + '.json', 'utf8'));
  console.log('product:', JSON.stringify(job.product));
  console.log('images:', (job.images||[]).map(x=>`${x.id}:${x.referenceRole||''}`).join(', '));
  console.log('plan scenes:', job.plan?.scenes?.length);
  console.log('plan.presenter:', job.plan?.presenter);
  console.log('=== wan3Prompt(五段式) ===');
  console.log((job.wan3Prompt||'(无)').slice(0, 1600));
} finally { jobs.close(); }
