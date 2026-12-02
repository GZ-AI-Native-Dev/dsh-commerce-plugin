import { resolveStandaloneConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';
const args=process.argv.slice(2);
const profileIndex=args.indexOf('--profile-file');
const profileFile=profileIndex>=0?args.splice(profileIndex,2)[1]:undefined;
if(profileIndex>=0&&!profileFile)throw new Error('--profile-file requires a path');
const jobs = new CommerceJobs(() => resolveStandaloneConfig({profileFile}));
const approvalIndex=args.indexOf('--approval');
const approvalId=approvalIndex>=0?args.splice(approvalIndex,2)[1]:undefined;
if(approvalIndex>=0&&!approvalId)throw new Error('--approval requires the pendingApproval id');
const [command, value, requestId] = args;
try {
  if (command === 'doctor') console.log(JSON.stringify(await jobs.doctor(), null, 2));
  else if (command === 'status') console.log(JSON.stringify(await jobs.status({ jobId: value }), null, 2));
  else if (command === 'rsi' || command === 'lessons') {
    const config = await resolveStandaloneConfig({ profileFile });
    console.log(JSON.stringify(await (await import('./rsi/cli.mjs')).rsiCli(value, args, { config, listJobs: () => jobs.list(), readJob: (id) => jobs.read(config, id) }), null, 2));
  }
  else if (command === 'create' || command === 'prepare' || command === 'resume') {
    const result = command !== 'resume' ? await jobs.start({ url: value, requestId, ...(command === 'prepare' ? {dryRun:true} : {}) }) : await jobs.resume({ jobId: value, approvalId });
    console.log(JSON.stringify(result, null, 2));
    await Promise.all([...jobs.active.values()]);
    console.log(JSON.stringify(await jobs.status({ jobId: result.jobId }), null, 2));
  } else throw new Error('Usage: node cli.mjs [--profile-file PATH] doctor | prepare URL REQUEST_ID | create URL REQUEST_ID | status JOB_ID | resume JOB_ID [--approval ID] | rsi capture|report');
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { jobs.close(); }
