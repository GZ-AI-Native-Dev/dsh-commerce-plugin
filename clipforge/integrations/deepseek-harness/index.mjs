import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnessImageReader } from './product-images.mjs';
import s from '@deepseek-ai/schemastery';
import { Preferences, UI_LANGUAGES } from './preferences.mjs';
import { resolveConfig } from './config.mjs';
import { CommerceJobs, toolDefinitions } from './jobs.mjs';
import { Updater, DEFAULT_REGISTRY, pickService } from './update.mjs';
export const name = 'dsh-clipforge-commerce';
export const Config = s.object({
  ...Object.fromEntries(['image','imageTranslation','review','video'].flatMap(prefix => ['Provider','Protocol','Model','BaseUrl','Endpoint','ApiKeyEnv','EnvFile','OptionsJson','RuntimeJson'].map(suffix => [prefix+suffix, s.string().volatile()]))),
  referenceSetMode:s.union([s.const('on'),s.const('off'),s.const('auto')]).volatile(),
  referenceFailurePolicy:s.union([s.const('fallback'),s.const('strict')]).volatile(),
  planningOptionsJson:s.string().volatile(),
  referenceReviewRetries:s.number().min(0).step(1).volatile(),
  referenceMinSide: s.number().min(512).max(4096).default(1024).volatile(),
  runtimeOptionsJson:s.string().volatile(), xcoderRuntimeJson:s.string().volatile(),
  xcoderEndpoint: s.string().volatile(), xcoderOptionsJson: s.string().volatile(), videoPollEndpoint: s.string().volatile(),
  ...Object.fromEntries(Object.entries(Preferences.dict).map(([key, schema]) => [key, schema.volatile()])),
  xcoderBaseUrl: s.string().volatile(), xcoderModel: s.string().volatile(), llmBaseUrl: s.string().volatile(), llmModel: s.string().volatile(), llmEndpoint: s.string().volatile(), llmOptionsJson: s.string().volatile(), llmRuntimeJson: s.string().volatile(),
  videoEnvFile: s.string().volatile(), videoProvider: s.string().volatile(), videoModel: s.string().volatile(), videoBaseUrl: s.string().volatile(), videoApiKeyEnv: s.string().volatile(), videoOptionsJson: s.string().volatile(),
  apiKeyEnv: s.string().volatile(), envFile: s.string().volatile(), jobsDir: s.string().volatile(), registryUrl: s.string().volatile(),
});
export function apply(ctx, config = {}) {
  // Harness 0.2.2 projects Config into persistent profile forms. Volatile
  // references let saved creative preferences change without interrupting jobs.
  const currentConfig = () => {
    const raw = typeof config?.get === 'function' ? config.get() : config;
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key,
      typeof value?.get === 'function' ? value.get() : value]));
  };
  let jobs, publishFile;
  // The update channel is operational configuration: the profile's registryUrl, else the environment.
  // The install itself is run by Harness's own plugin manager, which the Desktop app provides as well.
  const updater = new Updater({
    registry: () => currentConfig().registryUrl || process.env.CLIPFORGE_REGISTRY_URL || DEFAULT_REGISTRY,
    services: () => ({ pluginManager: pickService(ctx, 'pluginManager') }),
  });
  ctx.inject(['settings'], child => {
    if (typeof child.settings.configure === 'function') {
      child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
    }
  });
  ctx.inject(['tools'], toolContext => {
    publishFile = async (path, name, signal) => { const attachments = toolContext.get('attachments'); if (!attachments?.saveFileStream) return undefined; return attachments.saveFileStream({ data: createReadStream(path), name, signal }); };
    jobs = new CommerceJobs(async () => ({...await resolveConfig(currentConfig()),configurationSource:{kind:'host-live',entryId:'clipforge-commerce'}}), { publishFile: (...args) => publishFile(...args) });
    const registry = toolContext.get('tools');
    for (const definition of toolDefinitions(jobs, exec => harnessImageReader(toolContext, exec))) toolContext.effect(() => registry.register(definition));
    toolContext.effect(() => () => jobs.close());
  });
  // Read-only task feed and per-job node detail for the browser sidebar, as exact routes on the shared /api channel.
  // Connection only routes exact routes to the owner Peer; no other principal reaches it.
  ctx.inject(['connection'], connectionContext => {
    const register = connectionContext.connection?.fetch?.register;
    if (typeof register !== 'function') return;
    connectionContext.effect(() => register({ ...JOBS_ROUTE, fetch: async request => jobsFeedResponse(request, () => jobs ? jobs.list() : { jobs: [], total: 0, truncated: false }) }));
    connectionContext.effect(() => register({ ...UPDATE_ROUTE, fetch: async request => updateResponse(request, updater, () => jobs?.active?.size > 0) }));
    connectionContext.effect(() => register({ ...JOB_DETAIL_ROUTE, fetch: async request => jobDetailResponse(request, args => {
      if (!jobs) throw new Error('任务服务尚未就绪');
      return jobs.detail(args);
    }) }));
    connectionContext.effect(() => register({ ...SHOWCASE_ROUTE, fetch: async request => rpcReply(request, SHOWCASE_ENDPOINT, payload => showcaseFile(String(payload?.name || ''))) }));
    connectionContext.effect(() => register({ ...DETAIL_ROUTE, fetch: async request => rpcReply(request, DETAIL_ENDPOINT, payload => detailFile(payload?.language)) }));
  });
}

const JOBS_FEED_ENDPOINT = 'clipforge-commerce/jobs';
export const JOBS_ROUTE = {
  path: `/api/${JOBS_FEED_ENDPOINT}`,
  methods: ['POST'],
  requestBody: 'buffered',
};
const UPDATE_ENDPOINT = 'clipforge-commerce/update';
export const UPDATE_ROUTE = { path: `/api/${UPDATE_ENDPOINT}`, methods: ['POST'], requestBody: 'buffered' };
const JOB_DETAIL_ENDPOINT = 'clipforge-commerce/job';
export const JOB_DETAIL_ROUTE = {
  path: `/api/${JOB_DETAIL_ENDPOINT}`,
  methods: ['POST'],
  requestBody: 'buffered',
};

// Same server-response envelope the Connection client validates for its `rpc.call`.
async function rpcReply(request, endpoint, handle) {
  let rpcId = 'invalid-request', method, payload;
  try { const body = await request.json(); if (typeof body?.rpcId === 'string') rpcId = body.rpcId; method = body?.method; payload = body?.payload; } catch {}
  const reply = result => Response.json({ type: 'server-response', rpcId, result });
  if (method !== endpoint) {
    return reply({ ok: false, error: { code: 'gateway/bad-request', message: `method ${JSON.stringify(method)} does not match endpoint ${JSON.stringify(endpoint)}`, details: { issues: [] } } });
  }
  try { return reply({ ok: true, value: await handle(payload) }); }
  catch (error) { return reply({ ok: false, error: { code: 'internal', message: String(error?.message || error), details: {} } }); }
}
const SHOWCASE_ENDPOINT = 'clipforge-commerce/showcase';
export const SHOWCASE_ROUTE = { path: `/api/${SHOWCASE_ENDPOINT}`, methods: ['POST'], requestBody: 'buffered' };
const SHOWCASE_TYPES = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg' };
const showcaseDirectory = join(dirname(fileURLToPath(import.meta.url)), 'showcase');
// Only the files packed beside the plugin are named, never a path from the request.
export async function showcaseFile(name) {
  const type = SHOWCASE_TYPES[name.slice(name.lastIndexOf('.'))];
  if (!/^[a-z0-9-]+\.(mp4|jpg)$/.test(name) || !type) throw new Error('未知的展示文件');
  return { type, bytes: (await readFile(join(showcaseDirectory, name))).toString('base64') };
}

const DETAIL_ENDPOINT = 'clipforge-commerce/detail';
export const DETAIL_ROUTE = { path: `/api/${DETAIL_ENDPOINT}`, methods: ['POST'], requestBody: 'buffered' };
const pluginDirectory = join(dirname(fileURLToPath(import.meta.url)));
const uiLanguageByLower = new Map(UI_LANGUAGES.map(code => [code.toLowerCase(), code]));
const readDetailFile = async (relative, fallbackRelative, encode) => {
  try { return await readFile(join(pluginDirectory, relative)); }
  catch { return fallbackRelative ? readFile(join(pluginDirectory, fallbackRelative)) : Buffer.alloc(0); }
};
// Locale assets are packed with the plugin; only allowlisted language codes map to file names.
export async function detailFile(language) {
  const code = uiLanguageByLower.get(String(language || '').trim().toLowerCase()) || 'en';
  const asset = code.toLowerCase();
  const fallback = asset === 'en' ? null : 'en';
  const localeText = await readDetailFile(`locale/${asset}.json`, fallback ? `locale/${fallback}.json` : null);
  const docText = await readDetailFile(`docs/detail.${asset}.md`, fallback ? `docs/detail.${fallback}.md` : null);
  const banner = await readDetailFile(`docs/banner.${asset}.jpg`, fallback ? `docs/banner.${fallback}.jpg` : null);
  let meta = { title: '', description: '' };
  try { meta = JSON.parse(localeText.toString('utf8')).meta || meta; } catch {}
  return {
    language: code,
    title: typeof meta.title === 'string' ? meta.title : '',
    description: typeof meta.description === 'string' ? meta.description : '',
    markdown: docText.toString('utf8'),
    banner: { type: 'image/jpeg', bytes: banner.toString('base64') },
  };
}

export const updateResponse = (request, updater, isBusy) => rpcReply(request, UPDATE_ENDPOINT, payload => {
  const action = payload?.action;
  // A click asks the registry afresh; the check on page mount is content with the cached answer.
  if (action === 'check') return payload?.fresh === true ? updater.check({ maxAgeMs: 0 }) : updater.check();
  if (action === 'install') return updater.install(String(payload?.version || ''), { isBusy });
  if (action === 'status') return updater.status();
  if (action === 'ack') return updater.acknowledge();
  throw new Error('未知的更新操作');
});
export const jobsFeedResponse = (request, listJobs) => rpcReply(request, JOBS_FEED_ENDPOINT, () => listJobs());
export const jobDetailResponse = (request, getJob) => rpcReply(request, JOB_DETAIL_ENDPOINT, payload => getJob({ jobId: typeof payload?.jobId === 'string' ? payload.jobId : '' }));
