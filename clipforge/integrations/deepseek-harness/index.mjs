import { createReadStream } from 'node:fs';
import { harnessImageReader } from './product-images.mjs';
import s from '@deepseek-ai/schemastery';
import { Preferences } from './preferences.mjs';
import { resolveConfig } from './config.mjs';
import { CommerceJobs, toolDefinitions } from './jobs.mjs';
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
  xcoderBaseUrl: s.string().volatile(), xcoderModel: s.string().volatile(),
  videoEnvFile: s.string().volatile(), videoProvider: s.string().volatile(), videoModel: s.string().volatile(), videoBaseUrl: s.string().volatile(), videoApiKeyEnv: s.string().volatile(), videoOptionsJson: s.string().volatile(),
  apiKeyEnv: s.string().volatile(), envFile: s.string().volatile(), jobsDir: s.string().volatile(),
});
export function apply(ctx, config = {}) {
  // Harness 0.2.2 projects Config into persistent profile forms. Volatile
  // references let saved creative preferences change without interrupting jobs.
  const currentConfig = () => {
    const raw = typeof config?.get === 'function' ? config.get() : config;
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key,
      typeof value?.get === 'function' ? value.get() : value]));
  };
  ctx.inject(['settings'], child => {
    if (typeof child.settings.configure === 'function') {
      child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
    }
  });
  ctx.inject(['tools'], toolContext => {
    const jobs = new CommerceJobs(async () => ({...await resolveConfig(currentConfig()),configurationSource:{kind:'host-live',entryId:'clipforge-commerce'}}), { publishFile: async (path, name, signal) => { const attachments = toolContext.get('attachments'); if (!attachments?.saveFileStream) return undefined; return attachments.saveFileStream({ data: createReadStream(path), name, signal }); } });
    const registry = toolContext.get('tools');
    for (const definition of toolDefinitions(jobs, exec => harnessImageReader(toolContext, exec))) toolContext.effect(() => registry.register(definition));
    toolContext.effect(() => () => jobs.close());
  });
}
