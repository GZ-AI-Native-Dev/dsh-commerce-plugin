import s from '@deepseek-ai/schemastery';
import { resolveConfig } from './config.mjs';
import { CommerceJobs, toolDefinitions } from './jobs.mjs';
export const name = 'dsh-clipforge-commerce';
export const Config = s.object({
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
