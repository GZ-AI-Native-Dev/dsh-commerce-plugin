#!/usr/bin/env node
// 本地免费纯转写（whisper tiny q8 CPU，hf-mirror 下载模型；无媒体上传、无计费）。
// 现有 scripts/benchmark-local-asr.mjs 为带参考文本的评分基准（manifest 必填 reference），缺纯转写出口，故补此最小脚本；模型/缓存约定与其一致。
// 用法: ASR_LANG=zh|en|... node scripts/transcribe-local.mjs <audio.wav> [more.wav ...]
import { execFileSync } from 'node:child_process';
const { pipeline, env } = await import('@huggingface/transformers');
env.remoteHost = 'https://hf-mirror.com';
env.cacheDir = '/tmp/clipforge-asr-model-cache';
env.allowLocalModels = false;
env.allowRemoteModels = true;
const t = await pipeline('automatic-speech-recognition', process.env.ASR_MODEL || 'onnx-community/whisper-tiny_timestamped', { device: 'cpu', dtype: 'q8' });
for (const f of process.argv.slice(2)) {
  const buf = execFileSync(process.env.CLIPFORGE_FFMPEG || 'ffmpeg', ['-nostdin','-v','error','-i',f,'-t','120','-vn','-ar','16000','-ac','1','-f','f32le','pipe:1'], { maxBuffer: 64 * 1024 * 1024 });
  const audio = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const r = await t(audio, { language: process.env.ASR_LANG || null, task: 'transcribe', return_timestamps: true });
  if (process.env.ASR_TIMESTAMPS) console.log('CHUNKS', f, JSON.stringify((r.chunks || []).map(c => [c.timestamp[0], c.timestamp[1], c.text])));
  console.log('==', f, '=>', JSON.stringify(r.text));
}
