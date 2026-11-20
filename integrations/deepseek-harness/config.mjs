import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export async function resolveConfig(input = {}, env = process.env) {
  const c = typeof input?.get === 'function' ? input.get() : input;
  const adMode = c.adMode ?? env.CLIPFORGE_AD_MODE ?? 'commerce';
  if (!['commerce', 'fashion'].includes(adMode)) throw new Error('Invalid advertising mode');
  const apiKeyEnv = c.apiKeyEnv || 'XMODELS_API_KEY';
  let apiKey = env.XCODER_API_KEY || env[apiKeyEnv];
  // Read only the named credential. Do not source/execute shell config files.
  if (!apiKey) {
    const file = c.envFile || env.CLIPFORGE_ENV_FILE || join(homedir(), '.dsh', '.env');
    const text = await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match?.[1] === apiKeyEnv) apiKey = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  const baseUrl = c.baseUrl || env.CLIPFORGE_BASE_URL || 'http://127.0.0.1:3000';
  const xcoderBaseUrl = c.xcoderBaseUrl || env.XCODER_BASE_URL || 'https://xmodels.ai/api/coder/v1';
  for (const value of [baseUrl, xcoderBaseUrl]) {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid service URL');
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Remote services must use HTTPS');
  }
  const videoProvider = c.videoProvider || env.CLIPFORGE_VIDEO_PROVIDER || '';
  const videoModel = c.videoModel || env.CLIPFORGE_VIDEO_MODEL || '';
  const videoBaseUrl = c.videoBaseUrl || env.CLIPFORGE_VIDEO_BASE_URL || '';
  const videoKeyEnv = c.videoApiKeyEnv || 'CLIPFORGE_VIDEO_API_KEY';
  let videoKey = env[videoKeyEnv] || '';
  if (!videoKey) {
    const file = c.videoEnvFile || env.CLIPFORGE_VIDEO_ENV_FILE || c.envFile || env.CLIPFORGE_ENV_FILE || join(homedir(), '.dsh', '.env');
    const text = await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match?.[1] === videoKeyEnv) videoKey = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  if (videoProvider && !['atlas-cloud', 'fal-ai', 'volcengine', 'alibaba', 'siliconflow', 'replicate', 'openai'].includes(videoProvider)) throw new Error('Unsupported ClipForge video provider');
  if (videoBaseUrl) {
    const url = new URL(videoBaseUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Video endpoint must use HTTPS');
  }
  const videoOptions = JSON.parse(c.videoOptionsJson || env.CLIPFORGE_VIDEO_OPTIONS || '{}');
  const allowed = ['duration', 'resolution', 'aspectRatio', 'fps', 'seed', 'negativePrompt', 'audioEnabled'];
  if (!videoOptions || Array.isArray(videoOptions) || typeof videoOptions !== 'object' || Object.keys(videoOptions).some(k => !allowed.includes(k))) throw new Error('Invalid videoOptionsJson keys');
  return {
    adMode,
    videoGenerationEnabled: c.videoGenerationEnabled === true || (c.videoGenerationEnabled === undefined && env.CLIPFORGE_VIDEO_GENERATION_ENABLED === 'true'),
    video: { provider: videoProvider, model: videoModel, apiKey: videoKey, baseUrl: videoBaseUrl || undefined, options: videoOptions },
    baseUrl: baseUrl.replace(/\/+$/, ''),
    llm: { baseUrl: xcoderBaseUrl.replace(/\/+$/, ''), model: c.xcoderModel || env.XCODER_MODEL || 'Xmodel-LLM-coder1.0', apiKey: apiKey || '' },
    jobsDir: c.jobsDir || env.CLIPFORGE_JOBS_DIR || join(homedir(), '.dsh', 'clipforge-jobs'),
  };
}
