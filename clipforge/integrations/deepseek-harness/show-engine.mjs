// 转场show 纯本地编排：多条短视频 → 统一画幅 → 本地分析（+可选抠图、视觉模型）→ 编排表 → Hyperframes 工程 → 渲染 → 原声拼接。
import { mkdir, readFile, writeFile, copyFile, rm, readdir, rename } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { requestOptions } from './runtime-options.mjs';
import { recordDegradation } from './reference-set.mjs';
import { SHOW, planShow, renderShowHtml, popAt } from './transition-show.mjs';
import { PIP, planPip, renderPipHtml } from './pip-show.mjs';
import languages from './languages.json' with { type: 'json' };

const execFileAsync = promisify(execFile);
const r3 = x => Math.round(x * 1000) / 1000;
const here = name => fileURLToPath(new URL(name, import.meta.url));
const run = (bin, args, { signal, cwd, timeoutMs = 0, maxBuffer = 16 * 1024 * 1024 } = {}) => execFileAsync(bin, args, { cwd, signal, timeout: timeoutMs || undefined, maxBuffer });
const ff = (bin, args, options) => run(bin, ['-v', 'error', ...args], options);

async function probe(ffprobe, path, signal, withSize = false) {
  const { stdout } = await run(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', path], { signal });
  const p = JSON.parse(stdout);
  const v = (p.streams || []).find(s => s.codec_type === 'video');
  if (!v) throw new Error('文件没有视频流：' + path);
  return { duration: Number(p.format?.duration) || 0, width: withSize ? Number(v.width) : 0, height: withSize ? Number(v.height) : 0, audio: (p.streams || []).some(s => s.codec_type === 'audio') };
}

// 平均帧间亮度差（0–255 灰阶），按 4fps 采样整段剪辑窗。
async function motionLevel(ffmpeg, file, start, seconds, signal) {
  const { stdout } = await run(ffmpeg, ['-v', 'info', '-ss', start.toFixed(3), '-t', seconds.toFixed(3), '-i', file, '-vf', 'fps=4,scale=96:-2,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-an', '-f', 'null', '-'], { signal, timeoutMs: 120000 });
  const values = [...stdout.matchAll(/YAVG=([\d.]+)/g)].map(m => Number(m[1])).filter(Number.isFinite);
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  return mean > 16 ? 'high' : mean > 8 ? 'medium' : 'low';
}

async function skyVisible(sharp, frame) {
  const { channels } = await sharp(frame).extract({ left: 0, top: 0, width: 720, height: 320 }).stats();
  const [r, g, b] = channels.map(c => c.mean);
  return b > r + 8 && b > 120 && (r + g + b) / 3 > 100;
}

async function findMatte(c) {
  const candidates = [process.env.CLIPFORGE_MATTE_PYTHON, c.mattePython].filter(Boolean);
  for (const name of ['python3', 'python']) candidates.push(name);
  for (const bin of candidates) {
    try { await run(bin, ['-c', 'import rembg, numpy, PIL'], { timeoutMs: 30000 }); } catch { continue; }
    let shards = true;
    try { await run(bin, ['-c', 'import scipy'], { timeoutMs: 30000 }); } catch { shards = false; }
    return { bin, shards };
  }
  return null;
}

async function json(file, value) {
  const tmp = file + '.tmp';
  await writeFile(tmp, JSON.stringify(value, null, 2));
  await rename(tmp, file);
}

export async function runShow(engine, c, job, signal) {
  const dir = join(engine.directory(c, job), 'show');
  const assets = join(dir, 'assets');
  await mkdir(assets, { recursive: true, mode: 0o700 });
  const r = await engine.runtime();
  const input = job.input;
  const spec = showInputOf(input);
  const n = spec.showVideos.length;
  const degrade = (stage, error) => { if (!signal.aborted) recordDegradation(c, job, 'show_' + stage, error); };
  if (signal.aborted) throw new Error('已取消');

  const sources = [];
  for (const [i, src] of spec.showVideos.entries()) {
    let path = src;
    if (/^https?:\/\//i.test(src)) {
      path = join(assets, `source-${i + 1}.mp4`);
      if (!existsSync(path)) {
        const response = await engine.download(src, { ...requestOptions(c.llm, signal, 'downloadTimeoutMs') });
        if (!response.ok) throw new Error(`短视频 ${i + 1} 下载失败 HTTP ${response.status}`);
        await pipeline(Readable.fromWeb(response.body), createWriteStream(path, { mode: 0o600 }), { signal });
      }
    } else if (!existsSync(path)) throw new Error(`短视频 ${i + 1} 不存在：${path}`);
    const info = await probe(r.ffprobe, path, signal);
    if (!(info.duration >= 0.5)) throw new Error(`短视频 ${i + 1} 无法读取时长`);
    sources.push({ path, duration: info.duration, audio: info.audio });
  }

  const clips = [];
  for (const [i, src] of sources.entries()) {
    const padLead = i ? SHOW.leadPad : 0, padTail = i < n - 1 ? SHOW.tailPad : 0;
    // 画中画里同一条会提前以卡片出现、片尾再进网格，多备一段素材。
    let seconds = spec.showClipSeconds, need = seconds + padLead + padTail + (spec.showStyle === 'pip' ? PIP.extra : 0), sourceStart = 0;
    if (src.duration >= need) sourceStart = (src.duration - need) / 2;
    else { need = src.duration; seconds = need - padLead - padTail; }
    if (!(seconds >= SHOW.minClipSeconds)) throw new Error(`短视频 ${i + 1} 时长仅 ${src.duration.toFixed(1)} 秒，不足以截取 ${spec.showClipSeconds} 秒（转场前后还需 ${(padLead + padTail).toFixed(1)} 秒余量）`);
    const file = `assets/a${i + 1}.mp4`;
    await ff(r.ffmpeg, ['-v', 'error', '-y', '-ss', sourceStart.toFixed(3), '-i', src.path, '-t', need.toFixed(3), '-an', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-movflags', '+faststart', join(assets, `a${i + 1}.mp4`)], { signal, timeoutMs: 900000 });
    const pop = popAt(i);
    const frame = `assets/frame_${i + 1}.jpg`;
    await ff(r.ffmpeg, ['-v', 'error', '-y', '-ss', (padLead + pop).toFixed(3), '-i', join(assets, `a${i + 1}.mp4`), '-frames:v', '1', '-q:v', '2', join(assets, `frame_${i + 1}.jpg`)], { signal });
    if (spec.showStyle !== 'pip') {
      if (i === 0) await ff(r.ffmpeg, ['-v', 'error', '-y', '-i', join(assets, 'a1.mp4'), '-frames:v', '1', '-q:v', '2', join(assets, 'pg_0.jpg')], { signal });
      else await copyFile(join(assets, `frame_${i + 1}.jpg`), join(assets, `pg_${i}.jpg`));
    }
    let motion = 'low', sky = false;
    try { motion = await motionLevel(r.ffmpeg, join(assets, `a${i + 1}.mp4`), padLead, seconds, signal); } catch (error) { if (signal.aborted) throw error; degrade('motion', error); }
    try { sky = await skyVisible(r.sharp, join(assets, `frame_${i + 1}.jpg`)); } catch (error) { if (signal.aborted) throw error; degrade('sky', error); }
    clips.push({ seconds, padLead, file, label: spec.showLabels[i] || '', subject: '', sky, motion, sticker: null, shards: null, mediaLength: need, sourceStart, sourceAudio: src.audio });
  }

  let matte = null;
  try { matte = await findMatte(c); } catch (error) { if (signal.aborted) throw error; }
  if (!matte) degrade('matte', new Error('未找到可用的抠图环境（需要 python + rembg），本次不加贴纸动效'));
  if (matte) for (const [i, clip] of clips.entries()) {
    const out = join(assets, `stk_${i + 1}.png`);
    try {
      const { stdout } = await run(matte.bin, [here('./show/matte/sticker.py'), join(assets, `frame_${i + 1}.jpg`), out], { signal, timeoutMs: 300000 });
      const { bbox, area } = JSON.parse(stdout.trim().split('\n').at(-1));
      const [x, y, w, h] = bbox;
      // 几乎没抠到、或铺满整帧（背景未被分离）的抠图不成贴纸。
      if (!(area >= 0.015 && area <= 0.6 && w <= 700 && h <= 1260)) { await rm(out, { force: true }); continue; }
      clip.sticker = { file: `assets/stk_${i + 1}.png`, x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
    } catch (error) { if (signal.aborted) throw error; degrade('sticker', new Error(`短视频 ${i + 1} 抠图失败：${error.message}`)); }
  }

  const options = { intro: spec.showIntro, language: input.language || 'zh-CN' };
  if (spec.showStyle === 'pip') for (const [i, src] of (spec.showCartoons || []).entries()) {
    if (!src || !clips[i]) continue;
    try {
      const clip = clips[i];
      let local = src;
      if (/^https?:\/\//i.test(src)) {
        local = join(assets, `cartoon-src-${i + 1}${/\.(png|jpe?g|webp)$/i.exec(src)?.[0] || '.png'}`);
        if (!existsSync(local)) {
          const response = await engine.download(src, { ...requestOptions(c.llm, signal, 'downloadTimeoutMs') });
          if (!response.ok) throw new Error(`短视频 ${i + 1} 的卡通图下载失败 HTTP ${response.status}`);
          await pipeline(Readable.fromWeb(response.body), createWriteStream(local, { mode: 0o600 }), { signal });
        }
      } else if (!existsSync(local)) throw new Error(`短视频 ${i + 1} 的卡通图不存在：${local}`);
      const file = `assets/cartoon_${i + 1}.png`, out = join(assets, `cartoon_${i + 1}.png`);
      const picture = r.sharp(await readFile(local), { limitInputPixels: 64_000_000 });
      const stats = await picture.stats();
      if (await picture.metadata().then(m => m.hasAlpha) && stats.channels[3]?.min < 250) await r.sharp(await readFile(local), { limitInputPixels: 64_000_000 }).png().toFile(out);
      else if (!matte) throw new Error('卡通图没有透明底，且未找到可用的抠图环境（需要 python + rembg）');
      else await run(matte.bin, [here('./show/matte/sticker.py'), local, out], { signal, timeoutMs: 300000 });
      const size = await r.sharp(await readFile(out)).metadata();
      // 每 0.7 秒抠一帧取主体位置，作为卡通图的跟随轨迹。
      const track = [];
      const put = (t, box) => { const prev = track.at(-1); track.push({ t: r3(t), cx: r3(prev ? (prev.cx + box.cx) / 2 : box.cx), cy: r3(prev ? (prev.cy + box.cy) / 2 : box.cy), w: r3(prev ? (prev.w + box.w) / 2 : box.w), h: r3(prev ? (prev.h + box.h) / 2 : box.h) }); };
      if (!clip.sticker) put(clip.padLead + popAt(i), { cx: 360, cy: 640, w: Math.min(480, size.width * 1.2), h: Math.min(640, size.height * 1.2) });
      else for (let m = 0; ; m++) {
        const at = clip.padLead + popAt(i) + m * 0.7;
        if (at >= clip.padLead + clip.seconds - 0.1 && m) break;
        let box = m ? null : { cx: clip.sticker.cx, cy: clip.sticker.cy, w: clip.sticker.w, h: clip.sticker.h };
        if (m) {
          const frame = join(assets, `track_${i + 1}_${m}.jpg`), piece = join(assets, `track_${i + 1}_${m}.png`);
          await ff(r.ffmpeg, ['-v', 'error', '-y', '-ss', at.toFixed(3), '-i', join(assets, `a${i + 1}.mp4`), '-frames:v', '1', '-q:v', '3', frame], { signal });
          const { stdout } = await run(matte.bin, [here('./show/matte/sticker.py'), frame, piece], { signal, timeoutMs: 300000 });
          const { bbox, area } = JSON.parse(stdout.trim().split('\n').at(-1));
          await rm(piece, { force: true });
          if (area >= 0.015 && area <= 0.6) box = { cx: bbox[0] + bbox[2] / 2, cy: bbox[1] + bbox[3] / 2, w: bbox[2], h: bbox[3] };
        }
        if (box) put(at, box);
      }
      clip.cartoon = { file, w: size.width, h: size.height, track };
    } catch (error) { if (signal.aborted) throw error; degrade('cartoon', new Error(`短视频 ${i + 1} 卡通替换失败：${error.message}`)); }
  }
  if (matte?.shards && spec.showStyle !== 'pip') {
    const first = planShow(clips, options);
    const cut = first.transitions.find(t => ['panels', 'dots', 'slide'].includes(t.type) && clips[t.index].sticker);
    if (cut) {
      const k = cut.index, prefix = join(assets, `shards_${k + 1}`);
      try {
        await run(matte.bin, [here('./show/matte/slice_shards.py'), join(assets, `stk_${k + 1}.png`), '--out', prefix, '--per', '8', '--seed', String(7 + k)], { signal, timeoutMs: 120000 });
        const s = clips[k].sticker;
        const { shards } = JSON.parse(await readFile(prefix + '.json', 'utf8'));
        if (shards.length >= 4) clips[k].shards = { pieces: shards.map(p => ({ file: `assets/shards_${k + 1}_${shards.indexOf(p)}.png`, x: p.x + s.x, y: p.y + s.y, w: p.w, h: p.h, cx: p.cx + s.x, cy: p.cy + s.y })) };
      } catch (error) { if (signal.aborted) throw error; degrade('shards', error); }
    }
  }

  if (c.llm?.apiKey) {
    job.showAnalysis ||= {};
    const language = (languages.find(l => l.locale === (input.language || 'zh-CN')) || languages[0]).label;
    for (const [i, clip] of clips.entries()) {
      const cached = job.showAnalysis[sources[i].path];
      if (cached) { Object.assign(clip, cached); continue; }
      const content = [{ type: 'text', text: `下面是一条竖屏短视频的一帧。请只输出 JSON：{"subject":"画面主体（<=12字，没有明显主体则为空串）","scene":"场景（<=12字）","sky":画面上半部是否露出明亮的天空（true/false）","motion":"整条视频的动作幅度 high/medium/low（结合姿态判断，无法判断则 low）","label":"${clip.label ? '空串' : '给这条视频配的 6–10 字花字文案，语言：' + language}"}` }, { type: 'image_url', image_url: { url: await engine.visionImage(join(assets, `frame_${i + 1}.jpg`)) } }];
      try {
        const seen = await engine.ask(c, content, signal);
        const seenLabel = typeof seen?.label === 'string' ? seen.label.trim().slice(0, 24) : '';
        const memo = { subject: typeof seen?.subject === 'string' ? seen.subject.trim().slice(0, 24) : '', sky: seen?.sky === true, motion: ['high', 'medium', 'low'].includes(seen?.motion) ? seen.motion : clip.motion, label: seenLabel };
        job.showAnalysis[sources[i].path] = memo;
        await c.persistUsage?.();
        Object.assign(clip, { subject: memo.subject, sky: clip.sky || memo.sky, motion: memo.motion, label: clip.label || memo.label });
      } catch (error) { if (signal.aborted) throw error; degrade('vision', new Error(`短视频 ${i + 1} 画面识别失败：${error.message}`)); }
    }
  } else degrade('vision', new Error('未配置脚本模型密钥，仅使用本地分析'));
  return await finishShow({ engine, c, job, signal, dir, assets, clips, options, sources, spec, r });
}

// 原声：每条短视频的原声铺在自己那段时间上，片头页与无音轨的片段补静音，首尾 30ms 淡入淡出。
async function muxShowAudio(ffmpeg, silent, sources, clips, plan, spec, dir, signal) {
  const final = join(dir, 'show.mp4');
  const keep = spec.showAudio === 'keep' && sources.some(s => s.audio);
  if (!keep) { await copyFile(silent, final); return final; }
  const silence = seconds => `anullsrc=r=48000:cl=stereo,atrim=duration=${r3(seconds)}`;
  const parts = [];
  let cursor = 0;
  const gap = seconds => { if (seconds > 0.01) parts.push(`${silence(seconds)}[a${parts.length}]`); cursor += seconds; };
  gap(plan.intro);
  plan.clips.forEach((clip, i) => {
    const { at, seconds, media } = clip.audio;
    gap(at - cursor);
    const out = `[a${parts.length}]`;
    if (!sources[i].audio) { parts.push(`${silence(seconds)}${out}`); cursor = at + seconds; return; }
    const fade = Math.min(0.03, seconds / 4);
    parts.push(`[${i}:a]atrim=start=${r3(media)}:duration=${r3(seconds)},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,afade=t=in:d=${r3(fade)},afade=t=out:st=${r3(seconds - fade)}:d=${r3(fade)}${out}`);
    cursor = at + seconds;
  });
  const graph = parts.join(';') + `;${parts.map((_, i) => `[a${i}]`).join('')}concat=n=${parts.length}:v=0:a=1[a]`;
  await ff(ffmpeg, ['-y', ...sources.map(s => ['-i', s.path]).flat(), '-i', silent, '-filter_complex', graph, '-map', `${sources.length}:v`, '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', final], { signal, timeoutMs: 600000 });
  return final;
}

async function blackSpans(ffmpeg, file, signal) {
  const { stderr } = await run(ffmpeg, ['-v', 'info', '-i', file, '-vf', 'blackdetect=d=0.04:pix_th=0.10', '-an', '-f', 'null', '-'], { signal, timeoutMs: 300000 });
  return [...stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
}

// 工程目录 + gsap + 渲染 + 原声拼接；dryRun 只落盘编排表与工程。
async function finishShow({ c, job, signal, dir, assets, clips, options, sources, spec, r }) {
  const pip = spec.showStyle === 'pip';
  const plan = pip ? planPip(clips, options) : planShow(clips, options);
  const planPath = join(dir, 'plan.json');
  await json(planPath, plan);
  // panels 转场用下一条视频切入时刻的三张连拍做成斜叠画面。
  if (!pip) for (const t of plan.transitions.filter(x => x.type === 'panels')) for (const m of [0, 1, 2])
    await ff(r.ffmpeg, ['-y', '-ss', (clips[t.index + 1].padLead + m * 0.1).toFixed(3), '-i', join(dir, clips[t.index + 1].file), '-frames:v', '1', '-q:v', '3', join(assets, `pw_${t.index}_${m}.jpg`)], { signal });
  await writeFile(join(dir, 'index.html'), pip ? renderPipHtml(readFileSync(here('./show-pip-template.html'), 'utf8'), plan) : renderShowHtml(readFileSync(here('./show-template.html'), 'utf8'), plan));
  const hf = hyperframes(c);
  if (!existsSync(join(assets, 'gsap.min.js'))) await copyFile(await gsapSource(hf, c), join(assets, 'gsap.min.js'));
  job.showPlan = {
    style: pip ? 'pip' : 'transitions', intro: plan.intro, duration: plan.duration, effects: pip ? plan.tweens.length : plan.effects.length,
    clips: plan.clips.map(x => ({ seconds: x.seconds, label: x.label, subject: x.subject, sticker: Boolean(x.sticker), shards: Boolean(x.shards), cartoon: Boolean(x.cartoon), motion: x.motion, sky: x.sky, ...(pip ? { kind: x.kind } : {}) })),
    transitions: (pip ? plan.cuts : plan.transitions).map(x => ({ clip: x.index + 1, type: x.type, shatter: Boolean(x.shatter) })),
    ...(pip ? { finale: { at: plan.finale.at, duration: plan.finale.duration, title: plan.finale.title } } : {}),
  };
  if (job.input.dryRun) return { prepared: true, plan, planPath, projectPath: join(dir, 'index.html') };
  await run(process.execPath, [hf.bin, 'lint', dir], { cwd: hf.cwd, timeoutMs: 120000 });
  const silent = join(dir, 'show-silent.mp4');
  await run(process.execPath, [hf.bin, 'render', dir, '-o', silent, '-q', 'delivery', '-w', '1', '--json'], { cwd: hf.cwd, timeoutMs: 1200000 });
  const final = await muxShowAudio(r.ffmpeg, silent, sources, clips, plan, spec, dir, signal);
  const info = await probe(r.ffprobe, final, signal, true);
  const issues = [];
  if (Math.abs(info.duration - plan.duration) > 0.2) issues.push({ kind: 'duration', detail: `成片 ${info.duration.toFixed(2)} 秒，编排表 ${plan.duration} 秒` });
  const black = await blackSpans(r.ffmpeg, final, signal);
  if (black.length) issues.push({ kind: 'black', detail: black.map(b => `${b[0].toFixed(2)}–${b[1].toFixed(2)}s`).join(', ') });
  if (spec.showAudio === 'keep' && sources.some(s => s.audio) && !info.audio) issues.push({ kind: 'audio', detail: '原声拼接后成片没有音轨' });
  const qualityReport = { status: issues.length ? 'fail' : 'pass', issues, checks: { width: info.width, height: info.height, duration: info.duration, planDuration: plan.duration, transitions: (pip ? plan.cuts : plan.transitions).map(t => t.type), stickers: plan.clips.filter(x => x.sticker).length } };
  return { plan, planPath, renderPath: final, videoPath: final, qualityReport };
}

function gsapSource(hf, c) {
  const vendor = join(dirname(dirname(hf.bin)), 'dist', 'vendor');
  const find = async (dir, depth) => {
    for (const name of await readdir(dir, { withFileTypes: true })) {
      if (!name.isDirectory()) continue;
      if (name.name.startsWith('gsap') && existsSync(join(dir, name.name, 'dist', 'gsap.min.js'))) return join(dir, name.name, 'dist', 'gsap.min.js');
      if (depth > 0) { const hit = await find(join(dir, name.name), depth - 1); if (hit) return hit; }
    }
    return '';
  };
  return find(vendor, 3).then(packaged => {
    if (packaged) return packaged;
    const fallback = join(c.openmotion?.dir || '', 'node_modules', 'gsap', 'dist', 'gsap.min.js');
    if (existsSync(fallback)) return fallback;
    throw new Error('未找到 gsap.min.js（Hyperframes 包内应自带）');
  });
}

function hyperframes(c) {
  const packaged = here('./node_modules/hyperframes/bin/hyperframes.mjs');
  const legacy = c.openmotion?.dir ? join(c.openmotion.dir, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs') : '';
  const bin = existsSync(packaged) ? packaged : legacy;
  if (!bin || !existsSync(bin)) throw new Error('插件缺少内置 Hyperframes 渲染运行时，请重新安装完整 universal 包');
  return { bin, cwd: dirname(dirname(dirname(bin))) };
}

function showInputOf(input) {
  return { showVideos: input.showVideos, showClipSeconds: input.showClipSeconds ?? 4, showLabels: input.showLabels || [], showAudio: input.showAudio || 'keep', showIntro: input.showIntro !== false, showStyle: input.showStyle || 'transitions', showCartoons: input.showCartoons || [] };
}

