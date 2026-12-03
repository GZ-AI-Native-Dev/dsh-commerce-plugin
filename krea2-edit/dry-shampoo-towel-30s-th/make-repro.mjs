// 生成本单 reproduction.json（素材哈希、模型参数、分镜、台词、提示词指纹）。
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const base = '/root/video-make/krea2-edit/dry-shampoo-towel-30s-th/outputs-v1';
const jobDir = '/root/video-make/clipforge/data/harness-jobs/dry-shampoo-towel-30s-th-v1';
const job = JSON.parse(readFileSync(jobDir + '.json', 'utf8'));
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const report = JSON.parse(readFileSync(base + '/dialogue-report.json', 'utf8'));

const repro = {
  title: job.product.title,
  plugin: 'dsh-clipforge-commerce 0.8.49 universal（sha256 d8d9537891d77ce54e0dc099c55d13b0cf25f445668972ad9a9eb778a834c400，实际提取归档运行）',
  model: job.videoConnection?.model, provider: job.videoConnection?.provider, options: job.videoConnection?.options, videoTaskId: job.videoTaskId,
  promptGate: job.promptGateUsed, status: 'finished_with_issues', manualPromptEdits: '无（插件直出）',
  inputs: {
    presenter: { path: 'krea2-edit/character-views/6073225095787778988.jpg', sha256: sha('/root/video-make/krea2-edit/character-views/6073225095787778988.jpg') },
    product: { path: 'inputs/product-towel.png', sha256: sha('/root/video-make/krea2-edit/dry-shampoo-towel-30s-th/inputs/product-towel.png'), note: '用户给的 800x800 webp 转 png，不缩放' },
    final: { path: 'final-th-subs.mp4', sha256: sha(base + '/final-th-subs.mp4'), bytes: statSync(base + '/final-th-subs.mp4').size },
    raw: { path: 'raw.mp4', sha256: sha(base + '/raw.mp4') },
  },
  toneProfile: job.toneProfile,
  dialogueReview: { status: job.dialogueReview.status, summary: job.dialogueReview.summary, scores: job.dialogueReview.scores, rewrittenShots: job.dialogueReview.rewrittenShots },
  shots: job.plan.scenes.map((s, i) => ({ shot: i + 1, start: s.start, end: s.end, framing: s.framing, delivery: s.delivery || 'on_camera', action: s.action, dialogue: s.dialogue, anchors: s.anchors, transition: s.transition || null })),
  prompt: { file: 'wan3-prompt-final.txt', sha256: sha(base + '/wan3-prompt-final.txt'), bytes: statSync(base + '/wan3-prompt-final.txt').size },
  paidSubmissions: 1, billedSeconds: 30,
  dialogueGate: { ...report.fullFilm, chunks: report.fullFilm.chunks.map(c => ({ start: c[0], end: c[1], heard: c[2] })) },
  contentCheck: { status: job.contentCheck.status, issues: job.contentCheck.issues },
  knownIssues: [
    '泰语语检 FAIL（全片 recall 0.37 / precision 0.34）：本地 whisper-small 对泰语识别本身不准，听写文本整体错乱；ASR 仅作筛查，口播是否正确须人工听片确认',
    '标签竖排 lululemonster 英文在特写里个别字母疑似走样（需逐帧核对）',
    '第 6–7 镜发根/拨发特写为俯拍，无法从画面确认与主播同一人',
  ],
  reproducibility: '供应商未返回 seed，不声称可逐像素复现；提示词指纹与素材哈希已记录',
};
writeFileSync(base + '/reproduction.json', JSON.stringify(repro, null, 2));
console.log(JSON.stringify({ model: repro.model, task: repro.videoTaskId, promptSha: repro.prompt.sha256.slice(0, 16), finalSha: repro.inputs.final.sha256.slice(0, 16) }));
