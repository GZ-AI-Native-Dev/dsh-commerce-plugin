// 把 v1（已确认提示词）克隆为 v2：仅替换商品参考图为补白到 320×320 的图，清掉提交回执，其余（提示词、plan、台词）不变。
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = '/root/video-make/clipforge/data/harness-jobs';
const v1 = join(root, 'coco-mdle-intense-zh-15s-v1'), v2 = join(root, 'coco-mdle-intense-zh-15s-v2');
const job = JSON.parse(readFileSync(v1 + '.json', 'utf8'));
if (process.argv[2] !== '--force') throw new Error('refusing to overwrite; pass --force after checking v2 does not exist');

job.jobId = job.requestId = job.input.requestId = 'coco-mdle-intense-zh-15s-v2';
job.input.images[1] = '/root/video-make/krea2-edit/coco-mdle-intense-zh-15s/inputs/product-coco-320.png';
job.input.subtitles = true;
job.createdAt = new Date().toISOString();
job.status = 'running'; job.stage = 'prompt_gate'; delete job.error; delete job.next; delete job.pendingApproval; delete job.approvalState;
job.operations = (job.operations || []).filter(o => ['ingest', 'ugc_plan', 'wan3_pe_optimize', 'prompt_gate'].includes(o.stage));
delete job.submissionStarted; delete job.videoTaskId; delete job.videoModel; delete job.usageReport;
for (const key of ['images', 'imageReferences', 'plan', 'nativePrompt', 'product']) {
  job[key] = JSON.parse(JSON.stringify(job[key]).split('coco-mdle-intense-zh-15s-v1').join('coco-mdle-intense-zh-15s-v2'));
}
for (const key of ['planPath', 'promptPath']) if (job[key]) job[key] = job[key].split('coco-mdle-intense-zh-15s-v1').join('coco-mdle-intense-zh-15s-v2');
job.resubmitNote = 'v1 被供应商拒：商品图 182x320 低于 240x240；v2 仅把商品参考图换成补白到 320x320 的图（原图不缩放），提示词逐字不变';

rmSync(v2, { recursive: true, force: true });
mkdirSync(v2, { recursive: true, mode: 0o700 });
for (const f of ['plan.json', 'prompt.txt', 'wan3-prompt-final.txt', 'wan3-prompt-fixed.txt', 'product-1.png']) cpSync(join(v1, f), join(v2, f));
cpSync('/root/video-make/krea2-edit/coco-mdle-intense-zh-15s/inputs/product-coco-320.png', join(v2, 'product-2.png'));
writeFileSync(v2 + '.json', JSON.stringify(job, null, 2), { mode: 0o600 });
console.log('v2 ready', JSON.stringify({ images: job.images, subtitles: job.input.subtitles, promptHashLen: job.wan3Prompt.length }));
