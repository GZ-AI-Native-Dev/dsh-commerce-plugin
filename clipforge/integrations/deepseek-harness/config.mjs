import { resolveRuntimeOptions } from './runtime-options.mjs';
import { readHostConfig } from './host-config.mjs';
import { resolvePreferences } from './preferences.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export async function resolveConfig(input, env = process.env) {
  if (input === undefined) return resolveStandaloneConfig({}, env);
  const c = { ...(typeof input?.get === 'function' ? input.get() : input) };
  async function readSettings(file) {
    const text = await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
    const values = {};
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
    return values;
  }
  // Model connections are operational configuration: process environment > dotenv.
  // Creative preferences still come from the panel, but stale panel model fields never override env.
  const local = join(process.cwd(), '.env');
  const fallback = Object.keys(await readSettings(local)).length ? local : join(homedir(), '.dsh', '.env');
  const settingsFile = env.CLIPFORGE_ENV_FILE || fallback;
  const settings = await readSettings(settingsFile);
  const pick = (file, key, variable, def = '') => c[key] || env[variable] || file[variable] || def;
  const envPick = (file, variable, def = '') => env[variable] || file[variable] || def;
  const json = (text, label) => { const value = JSON.parse(text || '{}'); if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(`Invalid ${label}`); return value; };
  function validateUrl(value) {
    if (!value) return;
    const url = new URL(value);
    if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))) throw new Error('Model endpoint must use HTTPS (or local HTTP)');
  }
  const runtime = resolveRuntimeOptions(envPick(settings,'CLIPFORGE_RUNTIME_OPTIONS','{}'));
  async function connection(prefix, variable, defaults = {}) {
    // 面板/Config 中的连接字段参与解析（而非只认环境变量/dotenv）；密钥仍只从环境或密钥文件读取。
    const panel = suffix => c[prefix + suffix];
    const file = await readSettings(panel('EnvFile') || env[`${variable}_ENV_FILE`] || settingsFile);
    const pickP = (suffix, envKey, fallback = '') => panel(suffix) || envPick(file, envKey, fallback);
    const credential = panel('ApiKeyEnv') || `${variable}_API_KEY`;
    const result = {
      runtime: resolveRuntimeOptions(runtime, pickP('RuntimeJson', `${variable}_RUNTIME`, '{}')),
      provider: pickP('Provider', `${variable}_PROVIDER`),
      protocol: pickP('Protocol', `${variable}_PROTOCOL`, defaults.protocol || ''),
      model: pickP('Model', `${variable}_MODEL`),
      baseUrl: pickP('BaseUrl', `${variable}_BASE_URL`).replace(/\/+$/, ''),
      endpoint: pickP('Endpoint', `${variable}_ENDPOINT`, defaults.endpoint || ''),
      apiKey: env[credential] || file[credential] || '',
      options: json(pickP('OptionsJson', `${variable}_OPTIONS`, '{}'), prefix),
    };
    validateUrl(result.baseUrl);
    if (result.endpoint && (!result.endpoint.startsWith('/') || result.endpoint.startsWith('//') || /[?#]|\.\./.test(result.endpoint))) throw new Error(`Invalid ${prefix} endpoint path`);
    return result;
  }
  const llmFile = await readSettings(c.envFile || env.CLIPFORGE_ENV_FILE || settingsFile);
  // 脚本/规划/提示词优化模型完全由配置决定：面板 llm* 字段 > CLIPFORGE_LLM_* 环境变量/密钥文件 > 旧 xcoder*/XCODER_* 命名。
  // 显式配置了 CLIPFORGE_LLM_* 即视为切换模型，旧 xcoder 面板字段不得再压过它。
  const llmKeyEnv = c.apiKeyEnv || 'CLIPFORGE_LLM_API_KEY';
  const llmPick = (suffix, envKey, legacyEnvKey, def = '') => c['llm' + suffix] || envPick(llmFile, envKey, '') || c['xcoder' + suffix] || envPick(llmFile, legacyEnvKey, def);
  const llm = {
    runtime: resolveRuntimeOptions(runtime, llmPick('RuntimeJson', 'CLIPFORGE_LLM_RUNTIME', 'XCODER_RUNTIME', '{}')),
    baseUrl: llmPick('BaseUrl', 'CLIPFORGE_LLM_BASE_URL', 'XCODER_BASE_URL').replace(/\/+$/, ''),
    model: llmPick('Model', 'CLIPFORGE_LLM_MODEL', 'XCODER_MODEL'),
    options: json(llmPick('OptionsJson', 'CLIPFORGE_LLM_OPTIONS', 'XCODER_OPTIONS', '{}'), 'script'),
    endpoint: llmPick('Endpoint', 'CLIPFORGE_LLM_ENDPOINT', 'XCODER_ENDPOINT', '/chat/completions'),
    apiKey: env.CLIPFORGE_LLM_API_KEY || llmFile.CLIPFORGE_LLM_API_KEY || env[llmKeyEnv] || llmFile[llmKeyEnv] || env.XCODER_API_KEY || llmFile.XCODER_API_KEY || env.XMODELS_API_KEY || llmFile.XMODELS_API_KEY || '',
  };
  validateUrl(llm.baseUrl);
  if (!llm.endpoint.startsWith('/') || llm.endpoint.startsWith('//') || /[?#]|\.\./.test(llm.endpoint)) throw new Error('Invalid script endpoint path');
  const review = await connection('review', 'CLIPFORGE_REVIEW', {protocol:'openai-chat', endpoint:'/chat/completions'});
  // By default use the configured script/vision service, never a fixed model.
  if (!review.model && !review.baseUrl && !review.apiKey) { const options={...llm.options,...review.options}; Object.assign(review, llm, {options,runtime:resolveRuntimeOptions(llm.runtime,envPick(await readSettings(env.CLIPFORGE_REVIEW_ENV_FILE||settingsFile),'CLIPFORGE_REVIEW_RUNTIME','{}'))}); }
  const image = await connection('image', 'CLIPFORGE_IMAGE', {protocol:'dashscope-multimodal',endpoint:'/services/aigc/multimodal-generation/generation'});
  const video = await connection('video', 'CLIPFORGE_VIDEO', {protocol:'dashscope-video',endpoint:'/services/aigc/video-generation/video-synthesis'});
  video.pollEndpoint = c.videoPollEndpoint || envPick(await readSettings(c.videoEnvFile || env.CLIPFORGE_VIDEO_ENV_FILE || settingsFile), 'CLIPFORGE_VIDEO_POLL_ENDPOINT', '/tasks/{id}');
  if (!video.pollEndpoint.startsWith('/') || video.pollEndpoint.startsWith('//') || /[?#]|\.\./.test(video.pollEndpoint) || !video.pollEndpoint.includes('{id}')) throw new Error('Invalid video poll endpoint');
  const preferences = resolvePreferences(c);
  // 面板分辨率优先于运行环境 videoOptionsJson；未显式选择时默认 720P。
  video.options = { ...video.options, resolution: preferences.videoResolution };
  const translation = await connection('imageTranslation', 'CLIPFORGE_TRANSLATION', {protocol:'dashscope-image-translation',endpoint:'/services/aigc/image2image/image-synthesis'});
  const translationFile = await readSettings(env.CLIPFORGE_TRANSLATION_ENV_FILE || settingsFile);
  translation.apiKey ||= env.DASHSCOPE_API_KEY || translationFile.DASHSCOPE_API_KEY || '';
  const complete = x => Boolean(x.model && x.baseUrl && x.apiKey);
  const partial = x => Boolean(x.model || x.baseUrl || x.apiKey);
  // 生图/精修/翻译/生视频必须有有限超时，避免 0=无限等待把任务挂死；用户显式配置的值优先。
  const withDefaultTimeout=(connection,ms)=>Number(connection.runtime?.requestTimeoutMs)>0?connection:{...connection,runtime:{...connection.runtime,requestTimeoutMs:ms}};
  const imageBounded=withDefaultTimeout(image,300000),translationBounded=withDefaultTimeout(translation,300000),videoBounded=withDefaultTimeout(video,120000);
  if (preferences.imageTranslationMode !== 'off' && (preferences.imageTranslationMode === 'required' || partial(translation)) && !complete(translation)) throw new Error('图片翻译配置不完整：请配置 model、baseUrl、API Key，或明确关闭翻译');
  const reviewRetries=Number(c.referenceReviewRetries ?? env.CLIPFORGE_REFERENCE_REVIEW_RETRIES ?? settings.CLIPFORGE_REFERENCE_REVIEW_RETRIES ?? 2);
  if(!Number.isInteger(reviewRetries)||reviewRetries<0)throw new Error('Reference review retries must be a nonnegative integer');
  const minSide = Number(c.referenceMinSide ?? env.CLIPFORGE_REFERENCE_MIN_SIDE ?? settings.CLIPFORGE_REFERENCE_MIN_SIDE ?? 1024);
  if (!Number.isInteger(minSide) || minSide < 512 || minSide > 4096) throw new Error('Reference min side must be 512–4096');
  const requestedReferenceMode=pick(settings,'referenceSetMode','CLIPFORGE_REFERENCE_SET_MODE','off');
  const referenceSetMode=requestedReferenceMode==='auto'?'on':requestedReferenceMode;
  const referenceFailurePolicy=pick(settings,'referenceFailurePolicy','CLIPFORGE_REFERENCE_FAILURE_POLICY','fallback');
  if(!['on','off'].includes(referenceSetMode)||!['fallback','strict'].includes(referenceFailurePolicy))throw new Error('Invalid reference policy');
  const planning= {minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false,...json(pick(settings,'planningOptionsJson','CLIPFORGE_PLANNING_OPTIONS','{}'),'planning')};
  for(const [key,value] of Object.entries(planning))if(key==='requireTransitions'?typeof value!=='boolean':!['minSceneSec','maxSceneSec','minScenes','maxScenes','firstSceneMaxSec'].includes(key)||!Number.isFinite(value)||value<0)throw new Error('Invalid planning option '+key);
  if(!Number.isInteger(planning.minScenes)||!Number.isInteger(planning.maxScenes)||planning.minScenes<1||(planning.maxScenes>0&&planning.maxScenes<planning.minScenes)||(planning.maxSceneSec>0&&planning.maxSceneSec<planning.minSceneSec))throw new Error('Inconsistent planning limits');
  return {
    referenceSetMode, referenceFailurePolicy, planning,
    preferences, llm, review, runtime,
    imageTranslation: {...translationBounded, enabled:preferences.imageTranslationMode !== 'off' && complete(translation), region:preferences.imageTranslationRegion},
    imageRefinement: {...imageBounded, enabled:referenceSetMode!=='off', minSide, reviewRetries},
    videoGenerationEnabled: c.videoGenerationEnabled === true || (c.videoGenerationEnabled === undefined && env.CLIPFORGE_VIDEO_GENERATION_ENABLED === 'true'),
    openmotion: { dir: c.openmotionDir || env.CLIPFORGE_OPENMOTION_DIR || settings.CLIPFORGE_OPENMOTION_DIR || '', browser: c.openmotionBrowser || env.CLIPFORGE_OPENMOTION_BROWSER || env.MOTION_BROWSER_PATH || '', url: c.openmotionUrl || env.CLIPFORGE_OPENMOTION_URL || 'http://localhost:4173' },
    video: videoBounded,
    ...jobsLocation(c, env),
  };
}

// Each Harness profile (its own backend) keeps its own receipts. The profile is read
// from where this plugin is installed; an explicit directory is honoured as given.
export function jobsLocation(c = {}, env = process.env, moduleUrl = import.meta.url) {
  const explicit = c.jobsDir || env.CLIPFORGE_JOBS_DIR;
  if (explicit) return { jobsDir: explicit };
  const root = join(homedir(), '.dsh', 'clipforge-jobs');
  // Harness' own bookkeeping directories (`.generations`) are not a person's profile.
  const installed = /\/profiles\/([A-Za-z0-9_-]{1,64})\//.exec(moduleUrl)?.[1];
  const profile = installed || (/^[A-Za-z0-9_-]{1,64}$/.test(env.CLIPFORGE_PROFILE || '') ? env.CLIPFORGE_PROFILE : 'web');
  return { jobsDir: join(root, profile), legacyJobsDir: root };
}

export async function resolveStandaloneConfig(options = {}, env = process.env) {
  const {config,source} = await readHostConfig(options.profileFile,env);
  return {...await resolveConfig({...config,...options.overrides},env),configurationSource:source};
}
