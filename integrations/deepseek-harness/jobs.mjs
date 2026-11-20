import { isDeepStrictEqual } from 'node:util';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ensureBackend, ffmpegAvailable, bundledBackendDir, shutdownBundledBackends } from './backend.mjs';

const idPattern = /^[a-zA-Z0-9_-]{8,100}$/;
const schema = properties => ({ type: 'object', properties, additionalProperties: false });
const output = { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] };
export class CommerceJobs {
  constructor(config, { fetchImpl = fetch, pollMs = 3000, ensureBackend: ensureBackendImpl } = {}) {
    this.config = config; this.fetch = fetchImpl; this.pollMs = pollMs;
    this.ensureBackend = ensureBackendImpl ?? ensureBackend; // injectable so tests stay hermetic
    this.active = new Map(); this.lock = Promise.resolve(); this.controller = new AbortController();
  }
  close() { this.controller.abort(); shutdownBundledBackends(); }
  async api(c, path, body, method = body === undefined ? 'GET' : 'POST') {
    const live = await this.ensureBackend(c); // self-contained: boot the bundled backend if the configured one is down
    const response = await this.fetch(`${live.baseUrl}${path}`, {
      method, headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.any([this.controller.signal, AbortSignal.timeout(path === '/api/ai/video' ? 30 * 60_000 : 300_000)]), redirect: 'error',
    });
    // Never forward upstream error bodies (they may echo credentials).
    if (!response.ok) throw new Error(`ClipForge ${path.split('?')[0]}: HTTP ${response.status}`);
    return response.json();
  }
  async save(c, job) {
    await mkdir(c.jobsDir, { recursive: true, mode: 0o700 });
    const target = join(c.jobsDir, `${job.jobId}.json`);
    job.updatedAt = new Date().toISOString();
    await writeFile(`${target}.tmp`, JSON.stringify(job, null, 2), { mode: 0o600 });
    await rename(`${target}.tmp`, target);
  }
  async read(c, jobId) {
    if (!idPattern.test(jobId || '')) throw new Error('Invalid jobId (8–100 letters, digits, _ or -)');
    return JSON.parse(await readFile(join(c.jobsDir, `${jobId}.json`), 'utf8'));
  }
  async doctor() {
    const c = await this.config();
    const result = { clipforge: c.baseUrl, model: c.llm.model, adMode: c.adMode ?? 'commerce', apiKeyConfigured: !!c.llm.apiKey, videoGenerationEnabled: c.videoGenerationEnabled === true, videoConfigured: !!(c.video?.provider && c.video?.model && c.video?.apiKey), videoProvider: c.video?.provider || null, videoModel: c.video?.model || null, bundledBackend: !!bundledBackendDir(), ffmpeg: ffmpegAvailable() };
    try {
      const live = await this.ensureBackend(c);
      result.clipforgeReachable = true;
      result.backend = live.backend; // 'existing' | 'bundled'
      result.clipforge = live.baseUrl;
      if (live.backendPid) { result.backendPid = live.backendPid; result.backendDataDir = live.backendDataDir; }
    } catch (e) { result.clipforgeReachable = false; result.backendError = e.message; }
    if (c.llm.apiKey) {
      try {
        const res = await this.fetch(`${c.llm.baseUrl}/models`, { headers: { Authorization: `Bearer ${c.llm.apiKey}` }, redirect: 'error', signal: AbortSignal.timeout(20_000) });
        result.modelAvailable = res.ok && (await res.json()).data?.some(m => m.id === c.llm.model) === true;
      } catch { result.modelAvailable = false; }
    }
    return result;
  }
  async start(args) {
    // Serialize receipt creation so duplicate calls cannot submit duplicate projects.
    const operation = this.lock.then(async () => {
      const c = await this.config();
      if (!c.llm.apiKey) throw new Error('Configure XCODER_API_KEY or the named credential in envFile first');
      if (!idPattern.test(args.requestId || '')) throw new Error('requestId must be 8–100 letters, digits, _ or -; reuse it on retries');
      const url = new URL(args.url);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('A public HTTP(S) product URL is required');
      if (args.dryRun !== undefined && typeof args.dryRun !== 'boolean') throw new Error('dryRun must be boolean');
      const adMode = args.adMode ?? c.adMode ?? 'commerce';
      if (!['commerce', 'fashion'].includes(adMode)) throw new Error('Invalid advertising mode');
      const durationSec = args.durationSec ?? (adMode === 'fashion' ? 15 : 30);
      if (!Number.isInteger(durationSec) || durationSec < (adMode === 'fashion' ? 6 : 15) || durationSec > 30) throw new Error('durationSec must be an integer: commerce 15–30, fashion 6–30');
      const aspectRatio = args.aspectRatio ?? '9:16';
      if (aspectRatio !== '9:16') throw new Error('Invalid aspectRatio');
      if (args.voice !== undefined && (typeof args.voice !== 'string' || args.voice.length > 100)) throw new Error('Invalid voice');
      if (args.requirements !== undefined && (typeof args.requirements !== 'string' || args.requirements.length > 20000)) throw new Error('requirements must be at most 20000 characters');
      const language = args.language || 'th-TH';
      if (!['th-TH','zh-CN','en-US'].includes(language)) throw new Error('Invalid language');
      for (const key of ['presenter','packagingLock']) if (args[key] !== undefined && (typeof args[key] !== 'string' || args[key].length > 8000)) throw new Error(`Invalid ${key}`);
      for (const key of ['presenterReferenceId','productReferenceId']) if (args[key] !== undefined && (!Number.isInteger(args[key]) || args[key] < 1 || args[key] > 9)) throw new Error('Reference index must be 1–9');
      const input = { adMode, presenterReferenceId: args.presenterReferenceId, productReferenceId: args.productReferenceId || args.presenterReferenceId, url: url.href, durationSec, aspectRatio, language, presenter: args.presenter || '', voice: args.voice || '', packagingLock: args.packagingLock || '', requirements: args.requirements || '', dryRun: args.dryRun !== false || c.videoGenerationEnabled !== true, format: adMode === 'fashion' ? 'fashion_editorial' : 'ugc_first_person' };
      try {
        const existing = await this.read(c, args.requestId);
        if (!isDeepStrictEqual(JSON.parse(JSON.stringify({ ...existing.input, adMode: existing.input.adMode ?? 'commerce' })), JSON.parse(JSON.stringify(input)))) throw new Error('requestId already belongs to a different request');
        return this.status({ jobId: args.requestId });
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
      const job = { jobId: args.requestId, input, status: 'running', stage: 'queued', createdAt: new Date().toISOString(), model: c.llm.model };
      await this.save(c, job);
      this.launch(c, job, false);
      return { jobId: job.jobId, status: 'running', stage: 'queued', next: 'Poll clipforge_commerce_status with jobId' };
    });
    this.lock = operation.catch(() => {});
    return operation;
  }
  launch(c, job, resume) {
    const work = this.run(c, job, resume).catch(async () => {
      // State includes stage/IDs for diagnosis, but no upstream text or credentials.
      job.status = this.controller.signal.aborted ? 'interrupted' : 'failed';
      job.error = `Stage ${job.stage} failed. Inspect the project in ClipForge. Resume only when compositionId is available.`;
      await this.save(c, job);
    }).finally(() => this.active.delete(job.jobId));
    this.active.set(job.jobId, work);
    // Prevent an unhandled rejection if storage itself becomes unavailable.
    work.catch(() => {});
  }
  async status({ jobId }) {
    const c = await this.config();
    const job = await this.read(c, jobId);
    if (job.status === 'running' && !this.active.has(jobId)) {
      return { ...job, status: 'interrupted', next: job.compositionId ? 'Use clipforge_commerce_resume to observe the existing render and run quality checks' : 'Inspect the project; do not blindly resubmit a possibly accepted request' };
    }
    return job;
  }
  async resume({ jobId }) {
    const operation = this.lock.then(async () => {
      const c = await this.config();
      const job = await this.read(c, jobId);
      if (this.active.has(jobId) || ['done', 'needs_review', 'blocked'].includes(job.status)) return this.status({ jobId });
      if (!job.compositionId && !['prepared', 'awaiting_video_config'].includes(job.status)) throw new Error('No recorded compositionId. Inspect the saved project before starting a new task. Automatic resubmission is disabled.');
      if (!job.compositionId && c.videoGenerationEnabled !== true) throw new Error('Video generation is disabled. Preparation only; no provider request allowed.');
      if (!job.compositionId && !(c.video?.provider && c.video?.model && c.video?.apiKey)) throw new Error('Configure videoProvider, videoModel and videoApiKeyEnv before resume');
      job.status = 'running'; delete job.error;
      await this.save(c, job); this.launch(c, job, true);
      return { jobId, status: 'running', compositionId: job.compositionId };
    });
    this.lock = operation.catch(() => {});
    return operation;
  }
  async postprocess({ jobId, subtitles = false, bgmPath }) {
    if (typeof subtitles !== 'boolean' || (bgmPath !== undefined && (typeof bgmPath !== 'string' || !bgmPath.startsWith('/api/files/')))) throw new Error('Use a local uploaded bgmPath and boolean subtitles');
    const c = await this.config();
    const job = await this.read(c, jobId);
    if (this.active.has(jobId) || !job.compositionId || !['done','needs_review'].includes(job.status) || !['ugc_first_person', 'fashion_editorial'].includes(job.input?.format)) throw new Error('Finish and review the native UGC video before postproduction');
    const result = await this.api(c, `/api/project/${encodeURIComponent(job.projectId)}/compose`, {
      scriptId: job.scriptId, freeTts: { enabled: false }, requireNativeAudio: job.input.format !== 'fashion_editorial' || job.ugcPlan?.scenes.some(s => s.dialogue?.trim()) === true,
      preserveNativeTimeline: true, expectedDurationSec: job.input.durationSec, aspectRatio: '9:16', resolution: '720p',
      subtitles, overlaysEnabled: false, karaoke: false, productCard: false, aigcBadge: false,
      freeBgm: false, bgmEnabled: !!bgmPath, ...(bgmPath ? { bgmPath, bgmVolume: 0.12, bgmDuck: true } : {}), voiceGround: false,
    });
    if (!result.compositionId) throw new Error('No postproduction receipt');
    job.originalCompositionId ||= job.compositionId;
    job.originalVideoUrl ||= job.previewUrl || job.videoUrl;
    job.compositionId = result.compositionId;
    job.status = 'running'; delete job.videoUrl;
    await this.save(c, job); this.launch(c, job, true);
    return { jobId, compositionId: result.compositionId, originalVideoUrl: job.originalVideoUrl, status: 'running' };
  }
  async run(c, job, resume) {
    c = await this.ensureBackend(c); // projectUrl and every step below must target the live backend
    const step = async (stage, operation) => { job.stage = stage; await this.save(c, job); return operation(); };
    if (!resume) {
      const ingest = await step('ingest', () => this.api(c, '/api/ingest/product', { url: job.input.url }));
      job.projectId = ingest.projectId;
      job.projectUrl = `${c.baseUrl}/project/${encodeURIComponent(job.projectId)}`;
      job.product = ingest.product; job.productImages = ingest.productImages;
      await this.save(c, job);
      if (!job.projectId || !ingest.product?.title || !ingest.productImages?.length) throw new Error('No usable product images');
      const generated = await step(job.input.adMode === 'fashion' ? 'fashion_plan' : 'ugc_plan', () => this.api(c, '/api/llm/ugc-plan', {
        projectId: job.projectId, adMode: job.input.adMode ?? 'commerce', llmConfig: c.llm, durationSec: job.input.durationSec,
        language: job.input.language, presenterReferenceId: job.input.presenterReferenceId, productReferenceId: job.input.productReferenceId, presenter: job.input.presenter,
        voice: job.input.voice, packagingLock: job.input.packagingLock, requirements: job.input.requirements,
      }));
      if (!generated.scriptId || !generated.plan?.scenes?.length || !generated.prompt || generated.shots?.length !== 1) throw new Error('No valid native UGC plan');
      job.scriptId = generated.scriptId; job.shots = generated.shots;
      job.ugcPlan = generated.plan; job.imageReferences = generated.images;
      job.nativePrompt = generated.prompt; job.promptUrl = generated.promptUrl; job.planUrl = generated.planUrl; job.judge = generated.review;
      job.stage = 'ready_for_video';
      if (job.input.dryRun || !(c.video?.provider && c.video?.model && c.video?.apiKey)) {
        job.status = job.input.dryRun ? 'prepared' : 'awaiting_video_config';
        job.next = c.videoGenerationEnabled === true ? 'Review the prepared advertising prompt, then explicitly resume to generate video' : 'Preparation complete. Video generation is disabled; no Wan request was sent.';
        await this.save(c, job); return;
      }
    }
    if (!job.compositionId) {
      if (c.videoGenerationEnabled !== true) throw new Error('Video generation is disabled');
      if (!['ugc_first_person', 'fashion_editorial'].includes(job.input?.format) || !job.nativePrompt) throw new Error('Legacy product-showcase jobs cannot resume as UGC; prepare a new job');
      if (c.video.provider !== 'alibaba' || c.video.model !== 'wan3.0-video-prime') throw new Error('Native UGC requires the configured Wan 3.0 prime audio/reference adapter');
      const path = `/api/project/${encodeURIComponent(job.projectId)}`;
      job.videoAssets ||= [];
      for (const shot of job.shots) {
        if (job.videoAssets.some(a => a.shotId === shot.shotId && a.review && a.review.verdict !== 'reject')) continue;
        job.videoAssets = job.videoAssets.filter(a => a.shotId !== shot.shotId);
        const prompt = job.nativePrompt;
        const generated = await step(job.input.adMode === 'fashion' ? 'fashion_video' : 'native_ugc_video', () => this.api(c, '/api/ai/video', {
          provider: c.video.provider, model: c.video.model, apiKey: c.video.apiKey, baseUrl: c.video.baseUrl,
          projectId: job.projectId, shotId: shot.shotId, mode: 'text-to-video',
          referenceImageUrls: job.imageReferences.map(image => image.url), prompt,
          options: { ...c.video.options, aspectRatio: '9:16', duration: job.input.durationSec, audioEnabled: true },
        }));
        const sourceUrl = generated.videoUrls?.[0];
        if (!sourceUrl) throw new Error('Video provider returned no video');
        // Persist receipt before download; uncertain paid tasks must be recovered in ClipForge, not resubmitted.
        job.lastVideoReceipt = { shotId: shot.shotId, taskId: generated.taskId, sourceUrl };
        await this.save(c, job);
        const asset = await step(`save_shot_${shot.shotId}`, () => this.api(c, `${path}/assets`, {
          shotId: shot.shotId, sourceUrl, type: 'ai_generated', provider: c.video.provider,
          model: c.video.model, prompt, thumbnailPath: undefined,
        }));
        if (!asset.filePath) throw new Error('Video asset not saved');
        job.videoAssets.push({ shotId: shot.shotId, assetId: asset.id, filePath: asset.filePath });
        await this.save(c, job);
        const review = await step(`review_shot_${shot.shotId}`, () => this.api(c, `${path}/quality`, { assetId: asset.id, llmConfig: c.llm }));
        job.videoAssets.at(-1).review = { verdict: review.verdict, disposition: review.disposition };
        await this.save(c, job);
        if (review.verdict === 'reject') {
          job.status = 'blocked'; job.error = 'Xcoder visual review rejected a generated shot. Review the candidate in ClipForge before continuing.';
          await this.save(c, job); return;
        }
      }
      const compose = await step('compose', () => this.api(c, `${path}/compose`, {
        scriptId: job.scriptId, freeTts: { enabled: false }, aspectRatio: '9:16', preserveNativeTimeline: true, requireNativeAudio: job.input.format !== 'fashion_editorial' || job.ugcPlan?.scenes.some(s => s.dialogue?.trim()) === true, expectedDurationSec: job.input.durationSec,
        ...(String(c.video.options?.resolution).toLowerCase() === '720p' ? { resolution: '720p' } : { renderPreset: 'hd' }), freeBgm: false, bgmEnabled: false, voiceGround: false,
        // Fashion keeps the clean editorial frame; commerce retains its existing caption default.
        subtitles: job.input.format !== 'fashion_editorial', overlaysEnabled: false, karaoke: false, productCard: false, aigcBadge: false,
      }));
      if (!compose.compositionId) throw new Error('No composition receipt');
      job.compositionId = compose.compositionId;
      await this.save(c, job);
    }
    const path = `/api/project/${encodeURIComponent(job.projectId)}`;
    const composition = await step('render', async () => {
      const deadline = Date.now() + 30 * 60_000;
      while (Date.now() < deadline) {
        const { composition } = await this.api(c, `${path}/compose?compositionId=${encodeURIComponent(job.compositionId)}`);
        if (composition?.status === 'failed') throw new Error('Render failed');
        if (composition?.status === 'done' && composition.url) return composition;
        await delay(this.pollMs, undefined, { signal: this.controller.signal });
      }
      throw new Error('Render timed out');
    });
    const gate = await step('quality', () => this.api(c, `${path}/gate`, { compositionId: job.compositionId }));
    job.quality = gate.report;
    job.previewUrl = new URL(composition.url, c.baseUrl).href;
    job.status = gate.report?.status === 'pass' ? 'done' : gate.report?.status === 'warn' ? 'needs_review' : 'blocked';
    if (job.status === 'done') job.videoUrl = job.previewUrl;
    job.stage = 'finished'; await this.save(c, job);
  }
}
export function toolDefinitions(jobs) {
  return [
    { name: 'clipforge_commerce_create', description: '商品链接→商品分析→按adMode生成电商口播或时尚趣味高级广告→官方时间码分镜→视频质检合成。adMode省略时遵循配置台选择；commerce为电商口播，fashion为时尚视觉广告，默认无对白无字幕，允许配乐与多镜头。默认仅准备，返回完整提示词，不调用视频模型。电商原片无字幕无BGM；成片后可选postprocess添加字幕配乐，绝不用TTS旁白替代人物原声。语音类型要求逐字锁进提示词。禁用生成时create/resume均不得调用Wan。requestId重试不变。', parameters: { ...schema({ adMode: { type: 'string', enum: ['commerce', 'fashion'], description: 'Optional override of the console advertising mode; omit to use configured mode' }, dryRun: { type: 'boolean' }, url: { type: 'string' }, requestId: { type: 'string' }, durationSec: { type: 'integer', description: 'Commerce: 15–30 seconds (default 30); fashion: 6–30 (default 15)' }, aspectRatio: { type: 'string', enum: ['9:16'] }, language: { type: 'string', enum: ['th-TH','zh-CN','en-US'] }, presenterReferenceId: { type: 'integer', description: 'Gallery image number (1–9) whose person is the exact on-camera presenter. Identity/outfit override defaults.' }, productReferenceId: { type: 'integer', description: 'Gallery image number locking exact product color/pattern; defaults to presenter reference.' }, presenter: { type: 'string', description: 'Fixed adult presenter appearance, outfit and environment' }, voice: { type: 'string', description: 'Required presenter voice type, timbre, emotion and pace; locked verbatim into the native prompt' }, packagingLock: { type: 'string', description: 'Exact confirmed packaging text; never advertising overlays' }, requirements: { type: 'string', description: 'At most 20000 characters; optional full timecoded prompt with literal dialogue in braces' } }), required: ['url', 'requestId'] }, output, execute: args => jobs.start(args) },
    { name: 'clipforge_commerce_status', description: '查询视频任务。done 才是质检通过；needs_review 需要检查报告；blocked/failed 不得声称高质量成片已完成。previewUrl 仅用于审核。', parameters: { ...schema({ jobId: { type: 'string' } }), required: ['jobId'] }, output, execute: args => jobs.status(args) },
    { name: 'clipforge_commerce_resume', description: '显式生成已准备的电商或时尚广告（计费），沿用任务创建时的模式；videoGenerationEnabled必须已开启。关闭时绝不请求模型。只恢复已有合成或明确prepared任务，旧静物任务与失败云任务禁止自动重试。', parameters: { ...schema({ jobId: { type: 'string' } }), required: ['jobId'] }, output, execute: args => jobs.resume(args) },
    { name: 'clipforge_commerce_postprocess', description: '电商或时尚成片后可选添加字幕和已上传背景音乐；保留人物原声与口型，不调用视频模型或TTS，保留原片。字幕基于已审核脚本，需核对实际口播。', parameters: { ...schema({ jobId: { type: 'string' }, subtitles: { type: 'boolean' }, bgmPath: { type: 'string', description: 'Uploaded music /api/files/... path; omit for no music' } }), required: ['jobId'] }, output, execute: args => jobs.postprocess(args) },
    { name: 'clipforge_commerce_doctor', description: '检查 ClipForge 服务、Xcoder 密钥是否已配置以及模型是否可用；不显示密钥。', parameters: schema({}), output, execute: () => jobs.doctor() },
  ];
}
