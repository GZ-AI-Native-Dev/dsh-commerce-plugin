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
  // Explicit panel > process environment > selected dotenv. No model-name defaults.
  const local = join(process.cwd(), '.env');
  const fallback = Object.keys(await readSettings(local)).length ? local : join(homedir(), '.dsh', '.env');
  const settingsFile = c.envFile || env.CLIPFORGE_ENV_FILE || fallback;
  const settings = await readSettings(settingsFile);
  const pick = (file, key, variable, def = '') => c[key] || env[variable] || file[variable] || def;
  const json = (text, label) => { const value = JSON.parse(text || '{}'); if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(`Invalid ${label}`); return value; };
  function validateUrl(value) {
    if (!value) return;
    const url = new URL(value);
    if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))) throw new Error('Model endpoint must use HTTPS (or local HTTP)');
  }
  const runtime = resolveRuntimeOptions(pick(settings,'runtimeOptionsJson','CLIPFORGE_RUNTIME_OPTIONS','{}'));
  async function connection(prefix, variable, defaults = {}) {
    const file = await readSettings(c[`${prefix}EnvFile`] || env[`${variable}_ENV_FILE`] || settingsFile);
    const credential = c[`${prefix}ApiKeyEnv`] || `${variable}_API_KEY`;
    const result = {
      runtime: resolveRuntimeOptions(runtime,pick(file,`${prefix}RuntimeJson`,`${variable}_RUNTIME`,'{}')),
      provider: pick(file, `${prefix}Provider`, `${variable}_PROVIDER`),
      protocol: pick(file, `${prefix}Protocol`, `${variable}_PROTOCOL`, defaults.protocol || ''),
      model: pick(file, `${prefix}Model`, `${variable}_MODEL`),
      baseUrl: pick(file, `${prefix}BaseUrl`, `${variable}_BASE_URL`).replace(/\/+$/, ''),
      endpoint: pick(file, `${prefix}Endpoint`, `${variable}_ENDPOINT`, defaults.endpoint || ''),
      apiKey: env[credential] || file[credential] || '',
      options: json(pick(file, `${prefix}OptionsJson`, `${variable}_OPTIONS`, '{}'), prefix),
    };
    validateUrl(result.baseUrl);
    if (result.endpoint && (!result.endpoint.startsWith('/') || result.endpoint.startsWith('//') || /[?#]|\.\./.test(result.endpoint))) throw new Error(`Invalid ${prefix} endpoint path`);
    return result;
  }
  const llm = {
    runtime: resolveRuntimeOptions(runtime,pick(settings,'xcoderRuntimeJson','XCODER_RUNTIME','{}')),
    baseUrl: pick(settings, 'xcoderBaseUrl', 'XCODER_BASE_URL').replace(/\/+$/, ''),
    model: pick(settings, 'xcoderModel', 'XCODER_MODEL'),
    options: json(pick(settings, 'xcoderOptionsJson', 'XCODER_OPTIONS', '{}'), 'script'),
    endpoint: pick(settings, 'xcoderEndpoint', 'XCODER_ENDPOINT', '/chat/completions'),
    apiKey: env[c.apiKeyEnv || 'XCODER_API_KEY'] || settings[c.apiKeyEnv || 'XCODER_API_KEY'] || (!c.apiKeyEnv && (env.XMODELS_API_KEY || settings.XMODELS_API_KEY)) || '',
  };
  validateUrl(llm.baseUrl);
  if (!llm.endpoint.startsWith('/') || llm.endpoint.startsWith('//') || /[?#]|\.\./.test(llm.endpoint)) throw new Error('Invalid script endpoint path');
  const review = await connection('review', 'CLIPFORGE_REVIEW', {protocol:'openai-chat', endpoint:'/chat/completions'});
  // By default use the configured script/vision service, never a fixed model.
  if (!review.model && !review.baseUrl && !review.apiKey) { const options={...llm.options,...review.options}; Object.assign(review, llm, {options,runtime:resolveRuntimeOptions(llm.runtime,pick(await readSettings(c.reviewEnvFile||env.CLIPFORGE_REVIEW_ENV_FILE||settingsFile),'reviewRuntimeJson','CLIPFORGE_REVIEW_RUNTIME','{}'))}); }
  const image = await connection('image', 'CLIPFORGE_IMAGE', {protocol:'dashscope-multimodal',endpoint:'/services/aigc/multimodal-generation/generation'});
  const video = await connection('video', 'CLIPFORGE_VIDEO', {protocol:'dashscope-video',endpoint:'/services/aigc/video-generation/video-synthesis'});
  video.pollEndpoint = pick(await readSettings(c.videoEnvFile || env.CLIPFORGE_VIDEO_ENV_FILE || settingsFile), 'videoPollEndpoint', 'CLIPFORGE_VIDEO_POLL_ENDPOINT', '/tasks/{id}');
  if (!video.pollEndpoint.startsWith('/') || video.pollEndpoint.startsWith('//') || /[?#]|\.\./.test(video.pollEndpoint) || !video.pollEndpoint.includes('{id}')) throw new Error('Invalid video poll endpoint');
  const preferences = resolvePreferences(c);
  const translation = await connection('imageTranslation', 'CLIPFORGE_TRANSLATION', {protocol:'dashscope-image-translation',endpoint:'/services/aigc/image2image/image-synthesis'});
  const translationFile = await readSettings(c.imageTranslationEnvFile || settingsFile);
  translation.apiKey ||= env.DASHSCOPE_API_KEY || translationFile.DASHSCOPE_API_KEY || '';
  const complete = x => Boolean(x.model && x.baseUrl && x.apiKey);
  const partial = x => Boolean(x.model || x.baseUrl || x.apiKey);
  if (preferences.imageTranslationMode !== 'off' && (preferences.imageTranslationMode === 'required' || partial(translation)) && !complete(translation)) throw new Error('图片翻译配置不完整：请配置 model、baseUrl、API Key，或明确关闭翻译');
  const reviewRetries=Number(c.referenceReviewRetries ?? env.CLIPFORGE_REFERENCE_REVIEW_RETRIES ?? settings.CLIPFORGE_REFERENCE_REVIEW_RETRIES ?? 2);
  if(!Number.isInteger(reviewRetries)||reviewRetries<0)throw new Error('Reference review retries must be a nonnegative integer');
  const minSide = Number(c.referenceMinSide ?? env.CLIPFORGE_REFERENCE_MIN_SIDE ?? settings.CLIPFORGE_REFERENCE_MIN_SIDE ?? 1024);
  if (!Number.isInteger(minSide) || minSide < 512 || minSide > 4096) throw new Error('Reference min side must be 512–4096');
  const requestedReferenceMode=pick(settings,'referenceSetMode','CLIPFORGE_REFERENCE_SET_MODE','on');
  const referenceSetMode=requestedReferenceMode==='auto'?'on':requestedReferenceMode;
  const referenceFailurePolicy=pick(settings,'referenceFailurePolicy','CLIPFORGE_REFERENCE_FAILURE_POLICY','fallback');
  if(!['on','off'].includes(referenceSetMode)||!['fallback','strict'].includes(referenceFailurePolicy))throw new Error('Invalid reference policy');
  const planning= {minSceneSec:0,maxSceneSec:0,minScenes:1,maxScenes:0,firstSceneMaxSec:0,requireTransitions:false,...json(pick(settings,'planningOptionsJson','CLIPFORGE_PLANNING_OPTIONS','{}'),'planning')};
  for(const [key,value] of Object.entries(planning))if(key==='requireTransitions'?typeof value!=='boolean':!['minSceneSec','maxSceneSec','minScenes','maxScenes','firstSceneMaxSec'].includes(key)||!Number.isFinite(value)||value<0)throw new Error('Invalid planning option '+key);
  if(!Number.isInteger(planning.minScenes)||!Number.isInteger(planning.maxScenes)||planning.minScenes<1||(planning.maxScenes>0&&planning.maxScenes<planning.minScenes)||(planning.maxSceneSec>0&&planning.maxSceneSec<planning.minSceneSec))throw new Error('Inconsistent planning limits');
  return {
    referenceSetMode, referenceFailurePolicy, planning,
    preferences, llm, review, runtime,
    imageTranslation: {...translation, enabled:preferences.imageTranslationMode !== 'off' && complete(translation), region:preferences.imageTranslationRegion},
    imageRefinement: {...image, enabled:referenceSetMode!=='off', minSide, reviewRetries},
    videoGenerationEnabled: c.videoGenerationEnabled === true || (c.videoGenerationEnabled === undefined && env.CLIPFORGE_VIDEO_GENERATION_ENABLED === 'true'),
    openmotion: { dir: c.openmotionDir || env.CLIPFORGE_OPENMOTION_DIR || settings.CLIPFORGE_OPENMOTION_DIR || '', browser: c.openmotionBrowser || env.CLIPFORGE_OPENMOTION_BROWSER || env.MOTION_BROWSER_PATH || '', url: c.openmotionUrl || env.CLIPFORGE_OPENMOTION_URL || 'http://localhost:4173' },
    video,
    jobsDir: c.jobsDir || env.CLIPFORGE_JOBS_DIR || join(homedir(), '.dsh', 'clipforge-jobs'),
  };
}

export async function resolveStandaloneConfig(options = {}, env = process.env) {
  const {config,source} = await readHostConfig(options.profileFile,env);
  return {...await resolveConfig({...config,...options.overrides},env),configurationSource:source};
}
