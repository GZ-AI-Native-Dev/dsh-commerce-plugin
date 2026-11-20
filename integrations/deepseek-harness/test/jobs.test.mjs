import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CommerceJobs } from '../jobs.mjs';
import { resolveConfig } from '../config.mjs';

async function fixture(options = {}) {
  const jobsDir = await mkdtemp(join(tmpdir(), 'commerce-test-'));
  const config = { videoGenerationEnabled: true, video: options.noVideo ? {} : { provider: 'alibaba', model: 'wan3.0-video-prime', apiKey: 'video-secret', options: {} }, baseUrl: 'http://localhost:3000', jobsDir, llm: { baseUrl: 'https://xcoder.invalid/v1', model: 'Xmodel-LLM-coder1.0', apiKey: 'secret-test-key' } };
  const calls = [];
  const jobs = new CommerceJobs(async () => config, { pollMs: 1, ensureBackend: async c => c, fetchImpl: async (url, init) => {
    const body = init.body && JSON.parse(init.body); calls.push({ url, body });
    if (options.failure && url.includes(options.failure)) return new Response('secret-test-key', { status: 502 });
    let value;
    if (url.endsWith('/ingest/product')) value = { projectId: 'project-1', product: { title: 'Shaver' }, productImages: options.noImages ? [] : ['/api/files/project-1/p.webp'] };
    else if (url.endsWith('/llm/ugc-plan')) value = { scriptId: 'script-1', plan: { scenes: [{}] }, images: [{ id: 1, url: '/api/files/project-1/p.webp' }], prompt: 'native Thai presenter', shots: [{ shotId: 1, duration: 30 }] };
    else if (url.endsWith('/scripts')) value = [{ id: 'script-1', shots: [{ shotId: 1, duration: 5, description: 'Shaver detail' }] }];
    else if (url.endsWith('/ai/video')) value = { taskId: 'task-1', videoUrls: ['https://cdn.example/clip.mp4'] };
    else if (url.endsWith('/assets')) value = { id: 'asset-1', filePath: '/api/files/project-1/clip.mp4' };
    else if (url.endsWith('/script-judge')) value = { rewrites: [] };
    else if (url.endsWith('/compose')) value = { compositionId: 'compose-1' };
    else if (url.includes('/compose?')) value = { composition: { status: 'done', url: '/api/output/project-1/video.mp4' } };
    else if (url.endsWith('/quality')) value = { verdict: options.review || 'accept', disposition: 'accept' };
    else if (url.endsWith('/gate')) value = { report: { status: options.gate || 'pass' } };
    else throw new Error('Unexpected endpoint');
    return Response.json(value);
  } });
  return { jobs, config, calls };
}
const input = { dryRun: false, requestId: 'example-123', url: 'https://shop.example/item' };
test('one invocation runs the real stage contract; all LLM steps use Xcoder; receipts contain no key', async () => {
  const { jobs, config, calls } = await fixture();
  await jobs.start(input); await Promise.all(jobs.active.values());
  const result = await jobs.status({ jobId: input.requestId });
  assert.equal(result.status, 'done'); assert.match(result.videoUrl, /video.mp4$/);
  const llmCalls = calls.filter(c => c.body?.llmConfig);
  assert.equal(llmCalls.length, 2); assert.ok(llmCalls.every(c => c.body.llmConfig.model === config.llm.model));
  assert.equal(calls.find(c => c.url.endsWith('/ai/video')).body.options.audioEnabled, true);
  assert.equal(calls.find(c => c.url.endsWith('/compose')).body.renderPreset, 'hd');
  assert.ok(!String(await readFile(join(config.jobsDir, input.requestId + '.json'))).includes(config.llm.apiKey));
});
test('parallel retries share a single receipt and composition', async () => {
  const { jobs, calls } = await fixture();
  await Promise.all([jobs.start(input), jobs.start(input)]); await Promise.all(jobs.active.values());
  assert.equal(calls.filter(c => c.url.endsWith('/ingest/product')).length, 1);
  assert.equal(calls.filter(c => c.url.endsWith('/compose')).length, 1);
  await assert.rejects(jobs.start({ ...input, durationSec: 25 }), /different request/);
});
for (const gate of ['warn', 'fail', 'unknown']) test(`quality ${gate} never returns a deliverable URL`, async () => {
  const { jobs } = await fixture({ gate }); await jobs.start(input); await Promise.all(jobs.active.values());
  const result = await jobs.status({ jobId: input.requestId });
  assert.equal(result.videoUrl, undefined); assert.ok(['needs_review', 'blocked'].includes(result.status));
});
test('missing images stops before script or render', async () => {
  const { jobs, calls } = await fixture({ noImages: true }); await jobs.start(input); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: input.requestId })).status, 'failed'); assert.equal(calls.length, 1);
});
test('upstream secrets never reach job error', async () => {
  const { jobs } = await fixture({ failure: '/llm/ugc-plan' }); await jobs.start(input); await Promise.all(jobs.active.values());
  const result = await jobs.status({ jobId: input.requestId }); assert.equal(result.status, 'failed'); assert.ok(!JSON.stringify(result).includes('secret-test-key'));
});
test('restart resume polls pinned composition, never submits twice', async () => {
  const { jobs, config, calls } = await fixture();
  await writeFile(join(config.jobsDir, 'restart-123.json'), JSON.stringify({ jobId: 'restart-123', projectId: 'project-1', compositionId: 'compose-1', status: 'running' }));
  assert.equal((await jobs.status({ jobId: 'restart-123' })).status, 'interrupted');
  await jobs.resume({ jobId: 'restart-123' }); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: 'restart-123' })).status, 'done');
  assert.equal(calls.filter(c => c.body && c.url.endsWith('/compose')).length, 0);
});
test('reads only named API key without executing env text', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'commerce-config-')); const envFile = join(dir, '.env');
  await writeFile(envFile, 'IGNORED=other-secret\nXMODELS_API_KEY="test-key"\n');
  const result = await resolveConfig({ envFile }, {}); assert.equal(result.llm.apiKey, 'test-key');
  await assert.rejects(resolveConfig({ envFile, baseUrl: 'http://untrusted.example' }, {}), /HTTPS/);
});

test('dry run never invokes video provider or composition; configured resume runs the existing plan', async () => {
  const { jobs, calls } = await fixture();
  await jobs.start({ ...input, dryRun: true }); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: input.requestId })).status, 'prepared');
  assert.equal(calls.filter(c => c.url.endsWith('/ai/video') || c.url.endsWith('/compose')).length, 0);
  await jobs.resume({ jobId: input.requestId }); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: input.requestId })).status, 'done');
  assert.equal(calls.filter(c => c.url.endsWith('/ai/video')).length, 1);
  assert.equal(calls.filter(c => c.url.endsWith('/llm/ugc-plan')).length, 1);
});
test('missing video configuration preserves prepared storyboard without substituting a slideshow', async () => {
  const { jobs, calls } = await fixture({ noVideo: true });
  await jobs.start(input); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: input.requestId })).status, 'awaiting_video_config');
  await assert.rejects(jobs.resume({ jobId: input.requestId }), /Configure videoProvider/);
  assert.equal(calls.filter(c => c.url.endsWith('/ai/video') || c.url.endsWith('/compose')).length, 0);
});

test('user voice type flows from create into the ugc plan request', async () => {
  const { jobs, calls } = await fixture();
  await jobs.start({ ...input, voice: 'calm low mature female voice' }); await Promise.all(jobs.active.values());
  const ugcCall = calls.find(c => c.url.endsWith('/llm/ugc-plan'));
  assert.equal(ugcCall.body.voice, 'calm low mature female voice');
});
test('rejected visual review stops before composition', async () => {
  const { jobs, calls } = await fixture({ review: 'reject' });
  await jobs.start(input); await Promise.all(jobs.active.values());
  assert.equal((await jobs.status({ jobId: input.requestId })).status, 'blocked');
  assert.equal(calls.filter(c => c.url.endsWith('/compose')).length, 0);
});
test('uncertain paid video failure is never automatically resubmitted', async () => {
  const { jobs, calls } = await fixture({ failure: '/ai/video' });
  await jobs.start(input); await Promise.all(jobs.active.values());
  await assert.rejects(jobs.resume({ jobId: input.requestId }), /No recorded compositionId/);
  assert.equal(calls.filter(c => c.url.endsWith('/ai/video')).length, 1);
});

test('disabled generation blocks create and resume, but preparation still works', async () => {
 const {jobs,config,calls}=await fixture(); config.videoGenerationEnabled=false;
 await jobs.start(input); await Promise.all(jobs.active.values());
 assert.equal((await jobs.status({jobId:input.requestId})).status,'prepared');
 await assert.rejects(jobs.resume({jobId:input.requestId}),/disabled/);
 assert.ok(!calls.some(c=>c.url.endsWith('/ai/video')||c.url.endsWith('/compose')));
});
test('postproduction preserves native speech and original film without another video request', async()=>{
 const {jobs,calls}=await fixture(); await jobs.start(input); await Promise.all(jobs.active.values());
 await jobs.postprocess({jobId:input.requestId,subtitles:true,bgmPath:'/api/files/project-1/music.mp3'}); await Promise.all(jobs.active.values());
 const body=calls.filter(c=>c.url.endsWith('/compose')).at(-1).body;
 assert.equal(body.freeTts.enabled,false); assert.equal(body.requireNativeAudio,true); assert.equal(body.subtitles,true); assert.equal(body.bgmDuck,true);
 assert.equal(calls.filter(c=>c.url.endsWith('/ai/video')).length,1);
 assert.ok((await jobs.status({jobId:input.requestId})).originalVideoUrl);
});

test('fashion config propagates through planning, generation and subtitle-free composition', async () => {
  const { jobs, config, calls } = await fixture(); config.adMode = 'fashion';
  await jobs.start({ ...input, durationSec: 8 }); await Promise.all(jobs.active.values());
  const result = await jobs.status({ jobId: input.requestId });
  assert.equal(result.status, 'done');
  assert.equal(result.input.adMode, 'fashion');
  assert.equal(result.input.format, 'fashion_editorial');
  assert.equal(calls.find(c => c.url.endsWith('/llm/ugc-plan')).body.adMode, 'fashion');
  assert.equal(calls.find(c => c.url.endsWith('/ai/video')).body.options.duration, 8);
  const compose = calls.find(c => c.url.endsWith('/compose')).body;
  assert.equal(compose.subtitles, false);
  assert.equal(compose.requireNativeAudio, false);
  assert.equal(compose.preserveNativeTimeline, true);
  assert.deepEqual(compose.freeTts, { enabled: false });
  await jobs.postprocess({ jobId: input.requestId }); await Promise.all(jobs.active.values());
  assert.equal(calls.filter(c => c.url.endsWith('/ai/video')).length, 1);
});

test('mode is pinned at preparation even if console selection changes before resume', async () => {
  const { jobs, config, calls } = await fixture(); config.adMode = 'fashion';
  await jobs.start({ ...input, dryRun: true }); await Promise.all(jobs.active.values());
  config.adMode = 'commerce';
  await jobs.resume({ jobId: input.requestId }); await Promise.all(jobs.active.values());
  const result = await jobs.status({ jobId: input.requestId });
  assert.equal(result.input.adMode, 'fashion'); assert.equal(result.input.durationSec, 15);
  assert.equal(calls.find(c => c.url.endsWith('/compose')).body.subtitles, false);
});

test('request mode overrides config and unknown modes fail before ingest', async () => {
  const { jobs, config, calls } = await fixture(); config.adMode = 'fashion';
  await assert.rejects(jobs.start({ ...input, adMode: 'unknown' }), /mode/);
  await assert.rejects(jobs.start({ ...input, adMode: 'commerce', durationSec: 8 }), /durationSec/);
  assert.equal(calls.length, 0);
  await jobs.start({ ...input, adMode: 'commerce' }); await Promise.all(jobs.active.values());
  assert.equal(calls.find(c => c.url.endsWith('/llm/ugc-plan')).body.adMode, 'commerce');
});

test('config defaults, environment and explicit selection resolve consistently', async () => {
  const env = { XCODER_API_KEY: 'test', CLIPFORGE_VIDEO_API_KEY: 'test' };
  assert.equal((await resolveConfig({}, env)).adMode, 'commerce');
  assert.equal((await resolveConfig({}, { ...env, CLIPFORGE_AD_MODE: 'fashion' })).adMode, 'fashion');
  assert.equal((await resolveConfig({ adMode: 'commerce' }, { ...env, CLIPFORGE_AD_MODE: 'fashion' })).adMode, 'commerce');
  await assert.rejects(resolveConfig({ adMode: 'invalid' }, env), /mode/);
});
