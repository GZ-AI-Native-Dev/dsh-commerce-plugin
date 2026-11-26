import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveConfig } from '../../clipforge/integrations/deepseek-harness/config.mjs';
import { NativeEngine } from '../../clipforge/integrations/deepseek-harness/engine.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const root = join(dir, '..', '..');
const receiptPath = join(dir, 'paid-task-receipt.json');
const outputPath = join(root, 'krea2-edit', 'clone-aoran-griddle-v5.mp4');
const prompt = await readFile(join(dir, 'prompt.txt'), 'utf8');
const promptSha256 = createHash('sha256').update(prompt).digest('hex');
const config = await resolveConfig({
  referenceSetMode: 'off',
  imageTranslationMode: 'off',
  videoGenerationEnabled: true,
  jobsDir: join(dir, '.plugin-job'),
});
if (config.video.model !== 'wan3.0-video-prime') throw new Error(`Unexpected model: ${config.video.model}`);

const engine = new NativeEngine();
let receipt = await readFile(receiptPath, 'utf8').then(JSON.parse).catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
const jobId = receipt?.jobId || `aoran-v5-${randomUUID()}`;
const job = {
  jobId,
  input: { adMode: 'replicate', durationSec: 15, aspectRatio: 'adaptive' },
  images: [
    { id: 1, path: join(root, 'krea2-edit', '角色设定图_男士居家_四视图.png') },
    { id: 2, path: join(root, 'krea2-edit', '商品_AORAN电煎锅_仅锅体.png') },
  ],
  nativePrompt: prompt,
  wan3Prompt: prompt,
  videoRatio: 'adaptive',
};

if (!receipt?.taskId) {
  job.referenceVideoUrl = await engine.uploadTempFile(
    config,
    join(root, 'krea2-edit', 'aoran-ref-trim1495-video-only-v5.mp4'),
    'video/mp4',
    'mp4',
  );
  const taskId = await engine.submit(config, job);
  receipt = {
    authorization: 'User explicitly approved one Wan 3 paid generation in the immediately preceding turn.',
    model: config.video.model,
    taskId,
    jobId,
    promptSha256,
    inputSeconds: 14.958,
    outputSeconds: 15,
    billedSeconds: 29.958,
    resolution: '720P',
    ratio: 'adaptive',
    audio: true,
    submittedAt: new Date().toISOString(),
    status: 'submitted',
  };
  await writeFile(receiptPath, JSON.stringify(receipt, null, 2));
}

const videoUrl = await engine.poll(config, receipt.taskId);
await mkdir(join(config.jobsDir, jobId), { recursive: true, mode: 0o700 });
const nativePath = await engine.saveVideo(config, job, videoUrl);
await copyFile(nativePath, outputPath);
receipt = { ...receipt, status: 'downloaded', downloadedAt: new Date().toISOString(), outputPath };
await writeFile(receiptPath, JSON.stringify(receipt, null, 2));
console.log(JSON.stringify({ taskId: receipt.taskId, outputPath, promptSha256 }, null, 2));
