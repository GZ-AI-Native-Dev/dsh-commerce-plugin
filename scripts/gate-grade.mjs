#!/usr/bin/env node
// 调色闸门（2026-11-24 过增益毁画面教训）：增益上限 + look 带 + 同时间点帧对供目检。
// 用法: node scripts/gate-grade.mjs "<grade-vf字符串>" <graded.mp4> <ref.mp4> [outdir]
// 硬 FAIL：eq contrast>2.5 / eq saturation>4.0 / 使用 vibrance / look 超带。
// 指标 PASS ≠ 观感 PASS：闸门同时抽 graded 与 ref 同时间点帧对，必须逐对目检（肤色/墙面渐变/高光/织物纹理/霓虹色）后才可交付。
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
const [vf, gradedRaw, refRaw, outdir = '/tmp/opencode/grade-gate'] = process.argv.slice(2);
if (!vf || !gradedRaw || !refRaw) { console.error('usage: gate-grade.mjs "<grade-vf>" <graded.mp4> <ref.mp4> [outdir]'); process.exit(2); }
const graded = resolve(gradedRaw), ref = resolve(refRaw);
const sh = (c) => execFileSync('bash', ['-c', c], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const HF = '/root/video-make/openmotion/node_modules/hyperframes/bin/hyperframes.mjs';
const look = (p) => { const o = sh(`cd /root/video-make/openmotion && node ${HF} measure look "${p}"`); return JSON.parse(o.slice(o.indexOf('{'))); };
const fail = [];
const mC = vf.match(/contrast=([0-9.]+)/), mS = vf.match(/saturation=([0-9.]+)/);
if (mC && Number(mC[1]) > 2.5) fail.push(`eq contrast=${mC[1]} 超上限 2.5（线性硬拉伸压黑底/削高光/8bit 条带）`);
if (mS && Number(mS[1]) > 4.0) fail.push(`eq saturation=${mS[1]} 超上限 4.0（色度裁切→霓虹色/塑料肤色）`);
if (/vibrance/.test(vf)) fail.push('禁用 vibrance（优先 boost 低饱和像素，会放大平坦面 chroma 噪声成色斑）');
const g = look(graded), r = look(ref);
const band = (name, gv, rv, tol) => { if (Math.abs(gv - rv) > rv * tol) fail.push(`${name} ${gv} vs 参考 ${rv} 超 ±${Math.round(tol * 100)}% 带`); };
band('luma', g.luma, r.luma, 0.15);
band('contrast', g.contrast, r.contrast, 0.25);
band('saturation', g.saturation, r.saturation, 0.25);
if (Math.abs(g.warmth - r.warmth) > 12) fail.push(`warmth ${g.warmth} vs 参考 ${r.warmth} 差 >12`);
mkdirSync(outdir, { recursive: true });
const pairs = [];
for (const f of [0.2, 0.5, 0.8]) {
  const tg = (g.end * f).toFixed(2), tr = (Math.min(g.end, r.end) * f).toFixed(2);
  const pg = join(outdir, `graded-${tg}.png`), pr = join(outdir, `ref-${tr}.png`);
  sh(`ffmpeg -v error -y -ss ${tg} -i "${graded}" -frames:v 1 "${pg}"`);
  sh(`ffmpeg -v error -y -ss ${tr} -i "${ref}" -frames:v 1 "${pr}"`);
  pairs.push([pg, pr]);
}
console.log(`[gate-grade] look graded(l=${g.luma},c=${g.contrast},s=${g.saturation},w=${g.warmth}) vs ref(l=${r.luma},c=${r.contrast},s=${r.saturation},w=${r.warmth})`);
for (const [pg, pr] of pairs) console.log(`[gate-grade] 目检帧对: ${pg}  <->  ${pr}`);
if (fail.length) { console.error('[gate-grade] FAIL:\n - ' + fail.join('\n - ')); process.exit(1); }
console.log('[gate-grade] PASS（指标）。注意：指标在带内 ≠ 观感合格，必须逐对目检上述帧对（肤色自然/渐变平滑无条带/高光不削/暗部有纹理/无霓虹色）后才可交付；观感不合格时降增益重调，禁止加增益硬凑指标。');
