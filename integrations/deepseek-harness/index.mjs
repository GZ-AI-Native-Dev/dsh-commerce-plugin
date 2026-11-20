import s from '@deepseek-ai/schemastery';
import { resolveConfig } from './config.mjs';
import { CommerceJobs, toolDefinitions } from './jobs.mjs';
export const name = 'dsh-clipforge-commerce';
export const Config = s.object({
  adMode: s.union([
    s.const('commerce').description('电商广告'),
    s.const('fashion').description('时尚广告'),
  ]).description('广告模式').default('commerce'),
  videoGenerationEnabled: s.boolean(), baseUrl: s.string(), xcoderBaseUrl: s.string(), xcoderModel: s.string(),
  videoEnvFile: s.string(), videoProvider: s.string(), videoModel: s.string(), videoBaseUrl: s.string(), videoApiKeyEnv: s.string(), videoOptionsJson: s.string(),
  apiKeyEnv: s.string(), envFile: s.string(), jobsDir: s.string(),
});
export function apply(ctx, config = {}) {
  ctx.inject(['tools'], toolContext => {
    const jobs = new CommerceJobs(() => resolveConfig(config));
    const registry = toolContext.get('tools');
    for (const definition of toolDefinitions(jobs)) toolContext.effect(() => registry.register(definition));
    toolContext.effect(() => () => jobs.close());
  });
}
