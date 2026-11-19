import { resolveConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';
const jobs = new CommerceJobs(() => resolveConfig());
const [command, value, requestId] = process.argv.slice(2);
try {
  if (command === 'doctor') console.log(JSON.stringify(await jobs.doctor(), null, 2));
  else if (command === 'status') console.log(JSON.stringify(await jobs.status({ jobId: value }), null, 2));
  else if (command === 'create' || command === 'prepare' || command === 'resume') {
    const result = command !== 'resume' ? await jobs.start({ url: value, requestId, dryRun: command === 'prepare' }) : await jobs.resume({ jobId: value });
    console.log(JSON.stringify(result, null, 2));
    await Promise.all([...jobs.active.values()]);
    console.log(JSON.stringify(await jobs.status({ jobId: result.jobId }), null, 2));
  } else throw new Error('Usage: node cli.mjs doctor | prepare URL REQUEST_ID | create URL REQUEST_ID | status JOB_ID | resume JOB_ID');
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { jobs.close(); }
