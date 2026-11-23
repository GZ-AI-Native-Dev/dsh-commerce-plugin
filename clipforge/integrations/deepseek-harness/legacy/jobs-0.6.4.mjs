import { validateImageSources, prepareImageInputs } from './product-images.mjs';
import languages from './languages.json' with { type: 'json' };
const languageCodes = languages.map(item => item.locale);
import { resolvePreferences } from './preferences.mjs';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ensureBackend, ffmpegAvailable, ffprobeAvailable, bundledBackendDir, shutdownBundledBackends } from './backend.mjs';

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
      signal: AbortSignal.any([this.controller.signal, AbortSignal.timeout(['/api/ai/video', '/api/ai/image-translate'].includes(path) ? 30 * 60_000 : 300_000)]), redirect: 'error',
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
    const result = { clipforge: c.baseUrl, model: c.llm.model, apiKeyConfigured: !!c.llm.apiKey, videoGenerationEnabled: c.videoGenerationEnabled === true, videoConfigured: !!(c.video?.provider && c.video?.model && c.video?.apiKey), imageTranslationConfigured: c.imageTranslation?.enabled === true, imageTranslationModel: c.imageTranslation?.model || null, videoProvider: c.video?.provider || null, videoModel: c.video?.model || null, bundledBackend: !!bundledBackendDir(), ffmpeg: ffmpegAvailable(), ffprobe: ffprobeAvailable(), runtime: { platform: process.platform, arch: process.arch, node: process.versions.node, nodeAbi: process.versions.modules } };
    try {
      const live = await this.ensureBackend(c);
      result.clipforgeReachable = true;
      result.ffmpeg = ffmpegAvailable(); result.ffprobe = ffprobeAvailable();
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
  async start(args, readImage) {
    // Serialize receipt creation so duplicate calls cannot submit duplicate projects.
    const operation = this.lock.then(async () => {
      const c = await this.config();
      if (!c.llm.apiKey) throw new Error('Configure XCODER_API_KEY or the named credential in envFile first');
      if (!idPattern.test(args.requestId || '')) throw new Error('requestId must be 8–100 letters, digits, _ or -; reuse it on retries');
      const images = args.images === undefined ? undefined : validateImageSources(args.images);
      if (!args.url && !images) throw new Error('Provide a product URL or product images');
      const url = args.url ? new URL(args.url) : undefined;
      if (url && (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)) throw new Error('A public HTTP(S) product URL is required');
      for (const key of ['productName', 'productDescription']) if (args[key] !== undefined && (typeof args[key] !== 'string' || args[key].length > (key === 'productName' ? 200 : 8000))) throw new Error(`Invalid ${key}`);
      if (args.dryRun !== undefined && typeof args.dryRun !== 'boolean') throw new Error('dryRun must be boolean');
      const preferences = resolvePreferences(c.preferences);
      const durationSec = args.durationSec ?? preferences.durationSec;
      if (!Number.isInteger(durationSec) || durationSec < 15 || durationSec > 30) throw new Error('durationSec must be an integer from 15 to 30');
      const aspectRatio = args.aspectRatio ?? '9:16';
      if (aspectRatio !== '9:16') throw new Error('Invalid aspectRatio');
      if (args.voice !== undefined && (typeof args.voice !== 'string' || args.voice.length > 100)) throw new Error('Invalid voice');
      if (args.requirements !== undefined && (typeof args.requirements !== 'string' || args.requirements.length > 20000)) throw new Error('requirements must be at most 20000 characters');
      const language = args.language ?? preferences.language;
      if (!languageCodes.includes(language)) throw new Error('Invalid language');
      for (const key of ['presenter','packagingLock']) if (args[key] !== undefined && (typeof args[key] !== 'string' || args[key].length > 8000)) throw new Error(`Invalid ${key}`);
      for (const key of ['presenterReferenceId','productReferenceId']) if (args[key] !== undefined && (!Number.isInteger(args[key]) || args[key] < 1 || args[key] > 9)) throw new Error('Reference index must be 1–9');
      const presenterGender = args.presenterGender ?? preferences.presenterGender;
      if (!['female', 'male', 'auto'].includes(presenterGender)) throw new Error('Invalid presenterGender');
      const subtitles = args.subtitles ?? preferences.subtitles;
      if (typeof subtitles !== 'boolean') throw new Error('Invalid subtitles');
      const gender = { female: '成年女性主播', male: '成年男性主播', auto: '成年主播，性别根据商品与创意选择' }[presenterGender];
      // An explicit person reference or custom presenter takes precedence over the default gender.
      const presenter = args.presenter ?? (args.presenterReferenceId ? '' : `${gender}。${preferences.presenter}`);
      const input = { presenterReferenceId: args.presenterReferenceId, productReferenceId: args.productReferenceId || args.presenterReferenceId, url: url?.href, ...(images ? { images, productName: args.productName || '', productDescription: args.productDescription || '' } : {}), durationSec, aspectRatio, language, presenter, presenterGender, subtitles, voice: args.voice ?? preferences.voice, packagingLock: args.packagingLock || '', requirements: args.requirements ?? preferences.requirements, dryRun: (args.dryRun ?? (preferences.generationMode !== 'generate')) || c.videoGenerationEnabled !== true, format: 'ugc_first_person' };
      try {
        const existing = await this.read(c, args.requestId);
        if (JSON.stringify(existing.input) !== JSON.stringify(input)) throw new Error('requestId already belongs to a different request');
        return this.status({ jobId: args.requestId });
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
      const job = { jobId: args.requestId, input, status: 'running', stage: 'queued', createdAt: new Date().toISOString(), model: c.llm.model };
      await this.save(c, job);
      this.launch(c, job, false, readImage);
      return { jobId: job.jobId, status: 'running', stage: 'queued', next: 'Poll clipforge_commerce_status with jobId' };
    });
    this.lock = operation.catch(() => {});
    return operation;
  }
  launch(c, job, resume, readImage) {
    const work = this.run(c, job, resume, readImage).catch(async () => {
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
    if (this.active.has(jobId) || !job.compositionId || !['done','needs_review'].includes(job.status) || job.input?.format !== 'ugc_first_person') throw new Error('Finish and review the native UGC video before postproduction');
    const result = await this.api(c, `/api/project/${encodeURIComponent(job.projectId)}/compose`, {
      scriptId: job.scriptId, freeTts: { enabled: false }, requireNativeAudio: true,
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
  async run(c, job, resume, readImage) {
    c = await this.ensureBackend(c); // projectUrl and every step below must target the live backend
    const step = async (stage, operation) => { job.stage = stage; await this.save(c, job); return operation(); };
    if (!resume) {
      const ingest = await step('ingest', async () => job.input.images
        ? this.api(c, '/api/ingest/images', { images: await prepareImageInputs(job.input.images, readImage, this.controller.signal), productName: job.input.productName, productDescription: job.input.productDescription, shopUrl: job.input.url })
        : this.api(c, '/api/ingest/product', { url: job.input.url }));
      job.projectId = ingest.projectId;
      job.projectUrl = `${c.baseUrl}/project/${encodeURIComponent(job.projectId)}`;
      job.product = ingest.product; job.productImages = ingest.productImages;
      await this.save(c, job);
      if (!job.projectId || !ingest.product?.title || !ingest.productImages?.length) throw new Error('No usable product images');
      if (c.imageTranslation?.enabled) {
        job.originalProductImages = [...job.productImages];
        job.imageTranslation = { model: c.imageTranslation.model, language: job.input.language, images: [] };
        const sources = ingest.imageSources;
        if (!Array.isArray(sources) || sources.length !== job.productImages.length || sources.some((s, i) => s.localUrl !== job.productImages[i])) throw new Error('Image source mapping is unavailable; update the backend');
        for (const [i, source] of sources.entries()) {
          const translated = await step(`translate_image_${i + 1}_of_${sources.length}`, () => this.api(c, '/api/ai/image-translate', {
            projectId: job.projectId, imageUrl: source.originalUrl, language: job.input.language,
            apiKey: c.imageTranslation.apiKey, region: c.imageTranslation.region,
          }));
          if (!translated.localUrl?.startsWith(`/api/files/${job.projectId}/`)) throw new Error('Translated image was not saved');
          job.imageTranslation.images.push({ originalUrl: source.originalUrl, originalLocalUrl: source.localUrl, localUrl: translated.localUrl, requestId: translated.requestId });
          await this.save(c, job);
        }
        job.productImages = job.imageTranslation.images.map(image => image.localUrl);
        await step('save_translated_images', () => this.api(c, `/api/project/${encodeURIComponent(job.projectId)}`, { productImages: job.productImages }, 'PATCH'));
      }
      const generated = await step('ugc_plan', () => this.api(c, '/api/llm/ugc-plan', {
        projectId: job.projectId, llmConfig: c.llm, durationSec: job.input.durationSec,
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
        job.next = c.videoGenerationEnabled === true ? 'Review the complete UGC prompt, then explicitly resume to generate native talking-head video' : 'Preparation complete. Video generation is disabled; no Wan request was sent.';
        await this.save(c, job); return;
      }
    }
    if (!job.compositionId) {
      if (c.videoGenerationEnabled !== true) throw new Error('Video generation is disabled');
      if (job.input?.format !== 'ugc_first_person' || !job.nativePrompt) throw new Error('Legacy product-showcase jobs cannot resume as UGC; prepare a new job');
      if (c.video.provider !== 'alibaba' || c.video.model !== 'wan3.0-video-prime') throw new Error('Native UGC requires the configured Wan 3.0 prime audio/reference adapter');
      const path = `/api/project/${encodeURIComponent(job.projectId)}`;
      job.videoAssets ||= [];
      for (const shot of job.shots) {
        if (job.videoAssets.some(a => a.shotId === shot.shotId && a.review && a.review.verdict !== 'reject')) continue;
        job.videoAssets = job.videoAssets.filter(a => a.shotId !== shot.shotId);
        const prompt = job.nativePrompt;
        const generated = await step('native_ugc_video', () => this.api(c, '/api/ai/video', {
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
        scriptId: job.scriptId, freeTts: { enabled: false }, aspectRatio: '9:16', preserveNativeTimeline: true, requireNativeAudio: true, expectedDurationSec: job.input.durationSec,
        ...(String(c.video.options?.resolution).toLowerCase() === '720p' ? { resolution: '720p' } : { renderPreset: 'hd' }), freeBgm: false, bgmEnabled: false, voiceGround: false,
        // Subtitles are the default for the composed deliverable (creator-yellow native UGC look);
        // postprocess remains the way to re-burn or adjust them. aigcBadge stays off by design.
        subtitles: job.input.subtitles ?? true, overlaysEnabled: false, karaoke: false, productCard: false, aigcBadge: false,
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
export function toolDefinitions(jobs, imageReader) {
  return [
    { name: 'clipforge_commerce_create', description: '支持商品网页链接自动抓图，或直接使用用户在对话中上传的商品图／本机图片／公网图片。直接给图时将 Harness 提供的图片只读路径传入 images，无需商品链接；优先使用用户给出的图片，保持顺序。商品图片→Xcoder逐图编号与包装文字分析→固定主播第一人称UGC分镜与所选语言对白→脚本评审→完整原生口播视频与口型→ClipForge质检合成。未明确指定的语言、主播性别、时长、音色、创作要求、字幕与生成模式自动读取电商广告插件面板，请勿自行填入默认值。用户只发商品链接要求生成时，省略这些可选参数。面板选择直接生成且开启视频调用时自动出片；否则准备提示词。成片字幕遵循面板设置，无BGM；可用postprocess调整字幕配乐，绝不用TTS旁白替代人物原声。语音类型要求逐字锁进提示词。禁用生成时create/resume均不得调用Wan。requestId重试不变。', parameters: { ...schema({ dryRun: { type: 'boolean', description: 'Omit to use panel generation mode; true prepares only, false generates when enabled.' }, presenterGender: { type: 'string', enum: ['female', 'male', 'auto'], description: 'Omit to use panel gender; explicit presenter/reference takes precedence.' }, subtitles: { type: 'boolean', description: 'Omit to use panel subtitle setting.' }, url: { type: 'string', description: 'Product page URL. Optional when images are supplied.' }, images: { type: 'array', minItems: 1, maxItems: 9, items: { type: 'string' }, description: 'Product images in reference order: use the read-only filesystem paths shown by Harness for uploaded chat images, absolute local file paths, or public HTTP(S) image URLs. Never invent paths or send base64. When supplied these images replace page scraping.' }, productName: { type: 'string', description: 'Optional confirmed product name; do not invent claims.' }, productDescription: { type: 'string', description: 'Optional user-provided product facts.' }, requestId: { type: 'string' }, durationSec: { type: 'integer', description: 'Integer from 15 to 30 seconds; omit to use panel duration' }, aspectRatio: { type: 'string', enum: ['9:16'] }, language: { type: 'string', enum: languageCodes }, presenterReferenceId: { type: 'integer', description: 'Gallery image number (1–9) whose person is the exact on-camera presenter. Identity/outfit override defaults.' }, productReferenceId: { type: 'integer', description: 'Gallery image number locking exact product color/pattern; defaults to presenter reference.' }, presenter: { type: 'string', description: 'Fixed adult presenter appearance, outfit and environment' }, voice: { type: 'string', description: 'Required presenter voice type, timbre, emotion and pace; locked verbatim into the native prompt' }, packagingLock: { type: 'string', description: 'Exact confirmed packaging text; never advertising overlays' }, requirements: { type: 'string', description: 'At most 20000 characters; optional full timecoded prompt with literal dialogue in braces' } }), required: ['requestId'] }, output, execute: (args, exec) => jobs.start(args, args.images?.some(x => !/^https?:\/\//i.test(x)) ? imageReader?.(exec) : undefined) },
    { name: 'clipforge_commerce_status', description: '查询视频任务。done 才是质检通过；needs_review 需要检查报告；blocked/failed 不得声称高质量成片已完成。previewUrl 仅用于审核。', parameters: { ...schema({ jobId: { type: 'string' } }), required: ['jobId'] }, output, execute: args => jobs.status(args) },
    { name: 'clipforge_commerce_resume', description: '显式生成已准备的UGC原生口播（计费）；videoGenerationEnabled必须已开启。关闭时绝不请求模型。只恢复已有合成或明确prepared任务，旧静物任务与失败云任务禁止自动重试。', parameters: { ...schema({ jobId: { type: 'string' } }), required: ['jobId'] }, output, execute: args => jobs.resume(args) },
    { name: 'clipforge_commerce_postprocess', description: '原生口播成片后可选添加字幕和已上传背景音乐；保留人物原声与口型，不调用视频模型或TTS，保留原片。字幕基于已审核脚本，需核对实际口播。', parameters: { ...schema({ jobId: { type: 'string' }, subtitles: { type: 'boolean' }, bgmPath: { type: 'string', description: 'Uploaded music /api/files/... path; omit for no music' } }), required: ['jobId'] }, output, execute: args => jobs.postprocess(args) },
    { name: 'clipforge_commerce_doctor', description: '检查 ClipForge 服务、Xcoder 密钥是否已配置以及模型是否可用；不显示密钥。', parameters: schema({}), output, execute: () => jobs.doctor() },
  ];
}
