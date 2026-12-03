// 生成本单 reproduction.json（素材哈希、模型参数、分镜、台词、提示词指纹）。
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const base = '/root/video-make/krea2-edit/coco-mdle-intense-zh-15s/outputs-v3';
const job = JSON.parse(readFileSync('/root/video-make/clipforge/data/harness-jobs/coco-mdle-intense-zh-15s-v3.json', 'utf8'));
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const report = JSON.parse(readFileSync(base + '/dialogue-report.json', 'utf8'));

const repro = {
  title: job.product.title,
  plugin: 'dsh-clipforge-commerce 0.8.49 universal；本单用同源码归档运行，最终包 sha256 d8d9537891d77ce54e0dc099c55d13b0cf25f445668972ad9a9eb778a834c400（本单跑完后仅加强了写手 brief 的道具状态措辞，提示词产出路径未变）',
  model: job.videoConnection?.model, provider: job.videoConnection?.provider, options: job.videoConnection?.options, videoTaskId: job.videoTaskId,
  promptGate: job.promptGateUsed, status: 'finished_with_issues',
  inputs: {
    presenter: { path: 'inputs/presenter-nanzhu.jpg', sha256: sha('/root/video-make/krea2-edit/coco-mdle-intense-zh-15s/inputs/presenter-nanzhu.jpg') },
    product: { path: 'inputs/product-coco-320.png', sha256: sha('/root/video-make/krea2-edit/coco-mdle-intense-zh-15s/inputs/product-coco-320.png'), note: '原图 182x320 补白到 320x320（不缩放），满足 wan3 ≥240x240' },
    final: { path: 'final-zh-subs.mp4', sha256: sha(base + '/final-zh-subs.mp4'), bytes: statSync(base + '/final-zh-subs.mp4').size },
    raw: { path: 'raw.mp4', sha256: sha(base + '/raw.mp4') },
  },
  toneProfile: job.toneProfile,
  dialogueReview: { status: job.dialogueReview.status, summary: job.dialogueReview.summary, scores: job.dialogueReview.scores },
  shots: job.plan.scenes.map((s, i) => ({ shot: i + 1, start: s.start, end: s.end, framing: s.framing, action: s.action, dialogue: s.dialogue, anchors: s.anchors, transition: s.transition || null })),
  prompt: { file: 'wan3-prompt-final.txt', sha256: sha(base + '/wan3-prompt-final.txt'), bytes: statSync(base + '/wan3-prompt-final.txt').size, manualEdits: '无（插件直出，未经人工修稿）' },
  paidSubmissions: 1, billedSeconds: 15,
  dialogueGate: report.fullFilm,
  contentCheck: { status: job.contentCheck.status, issues: job.contentCheck.issues },
  knownIssues: [
    '镜头1 瓶盖盖在瓶上，镜头2–4 瓶盖取下立在台面：切点1 两侧瓶盖状态跳变（anchors 已写 cap on vanity，但商品绑定里的 clear glass cap 让模型在首镜画了盖着的瓶子）',
    '内容检查：人物身份与转身图不完全一致（脸型/眼型/年龄感/脸颊痣）；画面只见黑色方领背心，短裤与下摆未入镜',
    '皮肤高光偏油亮',
  ],
  reproducibility: '供应商未返回 seed，不声称可逐像素复现；提示词指纹与素材哈希已记录',
};
writeFileSync(base + '/reproduction.json', JSON.stringify(repro, null, 2));
console.log(JSON.stringify({ model: repro.model, task: repro.videoTaskId, promptSha: repro.prompt.sha256.slice(0, 16), finalSha: repro.inputs.final.sha256.slice(0, 16) }));
