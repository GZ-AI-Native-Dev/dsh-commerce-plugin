#!/usr/bin/env node
// 台词完整性交付闸门（2026-11-24 截断/丢段教训）：逐窗本地 ASR 命中率≥0.6 + 音轨总长=窗口和。FAIL 禁止交付。
// 用法: node scripts/gate-dialogue.mjs <final.mp4> <script.json> <bounds csv 如 0,1,5,8.36,10.427> [--lang zh]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pinyin } from 'pinyin-pro';
const args = process.argv.slice(2);
const [video, scriptFile, boundsCsv] = args;
const lang = (args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'zh');
if (!video || !scriptFile || !boundsCsv) { console.error('usage: gate-dialogue.mjs <final.mp4> <script.json> <bounds csv> [--lang zh]'); process.exit(2); }
const sh = (c) => execFileSync('bash', ['-c', c], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const bounds = boundsCsv.split(',').map(Number);
const lines = JSON.parse(readFileSync(scriptFile, 'utf8')).lines || [];
const errs = [];
const vdur = Number(sh(`ffprobe -v error -select_streams v:0 -show_entries stream=duration -of default=nw=1:nk=1 "${video}"`).trim());
const adur = Number(sh(`ffprobe -v error -select_streams a:0 -show_entries stream=duration -of default=nw=1:nk=1 "${video}"`).trim());
const sum = bounds[bounds.length - 1] - bounds[0];
if (Math.abs(vdur - sum) > 0.1) errs.push(`视频流 ${vdur.toFixed(3)}s ≠ 窗口和 ${sum.toFixed(3)}s（疑似丢段或截断）`);
if (adur < sum - 0.05) errs.push(`音轨 ${adur.toFixed(3)}s 短于窗口和 ${sum.toFixed(3)}s（疑似丢对白）`);
const clean = (s) => s.toLowerCase().replace(/[\s,.,!?;:"'“”‘’、。，！？；：·—-]/g, '');
const norm = (s) => /^en/i.test(lang) ? clean(s) : pinyin(clean(s), { toneType: 'none', type: 'array' }).join('');
const tmp = '/tmp/opencode/gate-dialogue';
sh(`mkdir -p ${tmp}`);
const wavs = [];
for (let i = 0; i < bounds.length - 1; i++) {
  const w = join(tmp, `w${i + 1}.wav`);
  sh(`ffmpeg -v error -y -ss ${bounds[i]} -t ${(bounds[i + 1] - bounds[i]).toFixed(3)} -i "${video}" -vn -ar 16000 -ac 1 -c:a pcm_s16le "${w}"`);
  wavs.push(w);
}
const out = sh(`cd /root/video-make && ASR_MODEL=onnx-community/whisper-small_timestamped ASR_LANG=${lang} node scripts/transcribe-local.mjs ${wavs.map(w => `"${w}"`).join(' ')}`);
const texts = {};
for (const m of out.matchAll(/^== (.+?) => "(.*)"$/gm)) texts[m[1]] = m[2];
for (let i = 0; i < bounds.length - 1; i++) {
  const line = (lines.find(l => Number(l.shot) === i + 1) || {}).text || '';
  const T = norm(texts[wavs[i]] || '');
  let ratio = 0;
  if (/^en/i.test(lang)) { const ws = line.toLowerCase().split(/\s+/).filter(Boolean); ratio = ws.length ? ws.filter(w => T.includes(norm(w))).length / ws.length : 0; }
  else { const L = norm(line); let hit = 0; for (const ch of L) if (T.includes(ch)) hit++; ratio = L.length ? hit / L.length : 0; }
  console.log(`[gate-dialogue] S${i + 1} [${bounds[i]}–${bounds[i + 1]}] 命中率=${ratio.toFixed(2)} 听到="${(texts[wavs[i]] || '').slice(0, 40)}" ${ratio >= 0.9 ? 'PASS' : 'FAIL'}`);
  if (ratio < 0.9) errs.push(`S${i + 1} 台词不完整（命中率 ${ratio.toFixed(2)}<0.9）： "${line}"`);
}
if (errs.length) { console.error('[gate-dialogue] FAIL:\n - ' + errs.join('\n - ')); process.exit(1); }
console.log('[gate-dialogue] PASS：逐句台词完整、音轨总长吻合，可交付。');
