#!/usr/bin/env node
// 复刻爆款（TopView 式克隆）标准化管线 v2 —— 插件复刻爆款视频的标准脚本。
// 输入：①带货参考视频  ②目标角色图  ③目标商品图   输出：同 hook/切点/光线/环境/开箱时序的高质量克隆片（非原片复制）。
//
// 固化自 2026-11-24 心形项链 8 镜头精确复刻（8/8 一次成功）的全部经验：
//   1) 切点检测阈值 0.12（能抓到 0.47s 短过场镜，0.2 会漏）
//   2) 稠密帧（每 0.5s）接触表 → 供人工/助手逐镜头映射动作·光线·环境
//   3) 画幅自动对齐参考片（16:9 源 → 16:9 出，不再默认 9:16）
//   4) 逐镜头 wan3-pe 五段提示词 + 任务级 [转场与切点] 文档（mm:ss 时间戳，过 gate --strict）
//   5) 免费骨架预览先行（用原片按切点组装渲染，零付费验证结构/时序）
//   6) 批量提交全部镜头 → 并行轮询（比逐镜提交-轮询快，且一次看清失败面）
//   7) 每段生成 ≥2s 后精确裁剪到实测切点时长（wan3 最短 2s）
//   8) OpenMotion(hyperframes) 多轨按实测切点组装 + 参考原声 + 渲染
//   9) 成片逐镜头中点抽帧接触表 → 角色/商品一致性核对
//
// 计费闸门（AGENTS.md 规则5）：默认 dry-run 只做分析+提示词+闸门+免费预览，不发起任何付费请求；
//   仅 --confirm 且已获用户逐次同意时才批量提交 r2v / ASR / TTS。失败不自动重试。
//
// 用法:
//   node scripts/clone-ugc-mode.mjs --ref <video> --character <img> --product <img> [--out <mp4>] [--confirm]
//     [--product-shots 1,3] [--keep-product-original] [--subtitles] [--tts --voice Cherry]
//     [--language zh] [--aspect auto|9:16|16:9|1:1]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const REF = arg('ref'), CHAR = arg('character'), PROD = arg('product');
const OUT = arg('out', '/root/video-make/krea2-edit/clone-ugc-out.mp4');
const CONFIRM = process.argv.includes('--confirm');
const KEEP_PROD_ORIG = process.argv.includes('--keep-product-original');
const SUBTITLES = process.argv.includes('--subtitles');
const TTS = process.argv.includes('--tts');
const VOICE = arg('voice', 'Cherry');
const LANGUAGE = arg('language', 'zh');
const ASPECT = arg('aspect', 'auto');
const PROD_SHOTS = (arg('product-shots', '') || '').split(',').filter(Boolean).map(Number);
if (!REF || !CHAR || !PROD) { console.error('需要 --ref --character --product'); process.exit(2); }

const env = {};
for (const line of readFileSync('/root/video-make/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const KEY = env.CLIPFORGE_VIDEO_API_KEY || env.DASHSCOPE_API_KEY;
const BASE = env.CLIPFORGE_VIDEO_BASE_URL, MODEL = env.CLIPFORGE_VIDEO_MODEL;
const WORK = '/tmp/opencode/clone-mode'; mkdirSync(WORK, { recursive: true });
const sh = (cmd) => execFileSync('bash', ['-c', cmd], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');
const HF = '/root/video-make/openmotion/node_modules/hyperframes/bin/hyperframes.mjs';
const BR = '/root/.cache/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-linux64/chrome-headless-shell';

// ===== 1) 参考片分析：OpenMotion 原生（probe + cuts + look + audio），不重复造轮子 =====
const hf = (cmd) => sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs ${cmd}`);
const hfJson = (cmd) => JSON.parse(hf(cmd).slice(hf(cmd).indexOf('{')));
const probe = hfJson(`measure probe "${REF}"`);
const dur = probe.duration, fps = probe.fps, refW = probe.width, refH = probe.height;
const cutData = hfJson(`measure cuts "${REF}"`);
let cuts = (cutData.cuts || []).map(c => c.t).filter((t, i, a) => i === 0 || t - a[i - 1] > 0.25);
const look = hfJson(`measure look "${REF}"`);          // 光线/环境指纹（warmth/contrast/saturation），质检对齐基准
const audioRaw = hf(`audio "${REF}"`);                  // 节奏（onset/hits/loudness），节拍锚定
const bounds = [0, ...cuts, dur];
const shots = bounds.slice(0, -1).map((t, i) => ({ i: i + 1, t0: t, t1: bounds[i + 1] }));
console.log(`[clone] 参考 ${dur.toFixed(2)}s ${fps}fps ${refW}x${refH} | shots=${shots.length} cuts=${cuts.map(c => c.toFixed(3)).join(',')}`);
console.log(`[clone] 光线指纹 warmth=${look.warmth} contrast=${look.contrast} saturation=${look.saturation}（环境对齐基准）`);
const hitLine = (audioRaw.split('\n').find(l => l.includes('hits')) || '').trim();
console.log(`[clone] 节奏 ${hitLine.slice(0, 100)}${hitLine.length > 100 ? '…' : ''}`);

// ===== 2) 画幅自动对齐参考 =====
let AR = ASPECT;
if (AR === 'auto') { const r = refW / refH; AR = r > 1.2 ? '16:9' : r < 0.85 ? '9:16' : '1:1'; }
const [W, H] = AR === '16:9' ? [1280, 720] : AR === '1:1' ? [1080, 1080] : [720, 1280];
const N = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,fps=30,setsar=1`;
console.log(`[clone] 输出画幅=${AR} ${W}x${H}（对齐参考 ${refW}x${refH}）`);

// ===== 3) 分析概览图：OpenMotion measure frames（替代 ffmpeg+PIL 接触表，每 0.5s 一帧）=====
sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${REF}" --every=0.5 --out "${join(WORK, 'frames')}"`);
console.log('[clone] 分析概览图:', join(WORK, 'frames'));

// ===== 3.5) 参考内容核验闸门（2026-11-24 教训：把马克笔分屏广告误当餐盒参考，环境/构图/口播内容全错）=====
// 抽 3 帧必须目检确认：内容是否本任务商品？构图（分屏/整幅）？环境（家居/棚拍）？光线冷暖？原声口播讲的是哪个商品？
// 确认后才可写镜头表与提示词；镜头表的场景/光线/构图须来自这些帧的目检，禁止仅凭 look 数值猜冷暖（warmth>15 即暖光）。
sh(`mkdir -p "${join(WORK, 'ref-check')}"`);
for (const f of [0.1, 0.5, 0.9]) {
  const t = (dur * f).toFixed(2);
  sh(`ffmpeg -v error -y -ss ${t} -i "${REF}" -frames:v 1 "${join(WORK, 'ref-check', `at-${f}.png`)}"`);
}
console.log(`[clone] 参考内容核验闸门: 先目检 ${join(WORK, 'ref-check')} 三帧（商品/构图/环境/光线/口播内容）与本任务一致再写镜头表；warmth=${look.warmth}（>15 为暖光，禁止写偏冷）`);

// ===== 4) 逐镜头分类：OpenMotion measure face 逐镜头内部检测（优化采样：避开切点边界 0.15s 串扰 + 自适应采样数）。
//      face 检测有假阳性（手部/盒子误检为脸）与假阴性（低头漏检），故作顾问信息 + 正脸 likeness 评分，不用于自动分类；
//      分类用质量保底默认（角色镜），--product-shots 显式标商品特写，避免丢角色或误注入角色。 =====
const faceReport = [];
for (const s of shots) {
  const st = Math.max(0, s.t0 + 0.15), en = Math.min(dur, s.t1 - 0.15);
  let fw = 0, fs = 0;
  if (en - st > 0.1) {
    const n = Math.max(4, Math.min(12, Math.floor((en - st) / 0.15)));
    try { const fd = hfJson(`measure face "${REF}" --start=${st.toFixed(3)} --end=${en.toFixed(3)} --samples=${n}`); fw = fd.frames_with_face || 0; fs = fd.frames_sampled || 0; } catch { }
  }
  s.faceDetected = fw > 0;
  faceReport.push(`S${s.i}:${fw}/${fs}`);
  s.character = !PROD_SHOTS.includes(s.i); // 质量保底默认角色镜，--product-shots 显式覆盖
  s.keepOrig = !s.character && KEEP_PROD_ORIG;
}
console.log('[clone] face 检测（顾问+likeness，含假阳/假阴，不用于自动分类）:', faceReport.join(' '));
console.log('[clone] 角色镜头:', shots.filter(s => s.character).map(s => s.i).join(','), '| 商品镜头:', shots.filter(s => !s.character).map(s => s.i).join(','));

// ===== 5) 逐镜头 wan3-pe 五段提示词 + 任务级转场文档，全部过 gate --strict =====
mkdirSync(join(WORK, 'prompts'), { recursive: true });
const plan = [];
for (const s of shots) {
  const d = (s.t1 - s.t0);
  const withChar = s.character;
  const prompt = withChar
    ? `[Core Task]\n生成一段带货实拍镜头：角色外观与服装参考 Image 1（目标角色），商品参考 Image 2，场景与构图跟随参考镜头（跟随参考片光线/环境/景别），真实摄影 UGC 风格。\n\n[Plot Summary]\n1. 分镜1 0-${Math.max(1, Math.round(d))}秒：角色（Image 1，口播语态自然，成片混参考原声）按参考镜头动作展示/打开/讲解商品（Image 2），景别与构图与参考镜头一致，视线自然。\n\n[Audio Style]\n角色口播语态自然（生成静音，成片混参考原声）；保留环境声。\n\n[Camera & Core Constraints]\n固定或轻微手持机位，景别与参考镜头一致，光线/环境跟随参考片；角色身份/服装与商品全程稳定不变形；**主体保持单一稳定状态，全程不翻面、不切换、不换位**，起幅=落幅同构图。\n`
    : `[Core Task]\n生成一段商品特写实拍镜头：商品参考 Image 1（目标商品），无人脸，手部开箱/展示动作与构图跟随参考镜头，真实摄影 UGC 风格。\n\n[Plot Summary]\n1. 分镜1 0-${Math.max(1, Math.round(d))}秒：手部开箱/托举/展示商品（Image 1），商品结构/颜色/标签严格同 Image 1，景别与参考一致，不出现人脸。\n\n[Audio Style]\n保留环境声（生成静音，成片混参考原声）。\n\n[Camera & Core Constraints]\n特写机位跟随参考，光线/环境跟随参考片；商品全程稳定不变形，不出现人脸；**商品/手部保持单一稳定状态，全程不翻面、不切换、不换位**，起幅=落幅同构图。\n`;
  const pf = join(WORK, 'prompts', `shot${s.i}.txt`);
  writeFileSync(pf, prompt);
  try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${pf}" --strict`); }
  catch (e) { console.error(`[gate] FAIL shot${s.i}`, String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
  plan.push({ shot: s.i, type: withChar ? 'presenter' : (s.keepOrig ? 'original' : 'product'), promptFile: pf, dur: Math.max(2, Math.round(d)), media: withChar ? ['character', 'product'] : ['product'] });
}
// 任务级转场文档（mm:ss 时间戳，过 gate）
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let master = `[Core Task]\n生成一段带货实拍视频（${shots.length} 镜头快切）：角色外观与服装参考 Image 1，商品参考 Image 2，场景/光线/环境跟随参考片，真实摄影 UGC 风格。\n\n[Plot Summary]\n`;
shots.forEach((s) => { master += `${s.i}. 分镜${s.i} ${mmss(s.t0)}-${mmss(s.t1)}：${s.character ? '角色（Image 1）按参考镜头动作展示/打开/讲解商品（Image 2）' : '商品（Image 2）特写，手部动作跟随参考，不出现人脸'}。\n`; });
master += `\n[Audio Style]\n角色口播语态自然（生成静音，成片混参考原声）；保留环境声。\n\n[Camera & Core Constraints]\n切点、景别、运镜与节奏严格跟随参考片；角色/商品全程稳定不变形；镜头间干净硬切。\n\n[转场与切点]\n`;
shots.forEach((s, k) => { if (k === 0) return; master += `切点${k}（分镜${k}→分镜${s.i}，${mmss(s.t0)}）：干净硬切；切点条件=上一镜头动作稳定帧；主体/商品位置跨切点连续。\n`; });
master += `声音：参考原声连续跨切点（口播不切断，L-cut 式连续）。\n`;
const masterF = join(WORK, 'prompts', 'master.txt'); writeFileSync(masterF, master);
try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${masterF}" --strict`); }
catch (e) { console.error('[gate] FAIL master', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
writeFileSync(join(WORK, 'plan.json'), JSON.stringify({ ref: REF, dur, fps, refW, refH, aspect: AR, W, H, bounds, shots, plan, confirm: CONFIRM }, null, 2));
const paidPlan = plan.filter(p => p.type !== 'original');
console.log(`[clone] 提示词+转场文档就绪（gate 全 PASS）。付费 r2v=${paidPlan.length}（角色=${plan.filter(p => p.type === 'presenter').length}, 商品=${plan.filter(p => p.type === 'product').length}, 保留原片=${plan.filter(p => p.type === 'original').length}）`);

// ===== 6) 免费骨架预览（原片按切点组装渲染，零付费验证结构/时序）=====
const OM = join(WORK, 'om'); mkdirSync(join(OM, 'assets'), { recursive: true });
for (const s of shots) sh(`ffmpeg -v error -y -ss ${s.t0.toFixed(3)} -to ${s.t1.toFixed(3)} -i "${REF}" -vf "${N}" -an -c:v libx264 -crf 18 "${join(OM, 'assets', `s${s.i}.mp4`)}"`);
sh(`ffmpeg -v error -y -i "${REF}" -vn -c:a aac -b:a 192k "${join(OM, 'assets', 'audio.m4a')}"`);
const buildIndex = () => { let hosts = ''; shots.forEach((s, k) => { hosts += `<video id="s${s.i}" class="clip" src="assets/s${s.i}.mp4" data-start="${s.t0.toFixed(3)}" data-duration="${(s.t1 - s.t0).toFixed(3)}" data-track-index="${k + 1}" data-track-kind="video" muted playsinline></video>\n`; }); return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#000}#main{position:relative;width:${W}px;height:${H}px;overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head><body><div id="main" data-composition-id="main" data-start="0" data-duration="${dur.toFixed(3)}" data-width="${W}" data-height="${H}" data-fps="30">\n${hosts}<audio id="soundtrack" class="clip" src="assets/audio.m4a" data-start="0" data-duration="${dur.toFixed(3)}" data-track-index="0" data-track-kind="audio"></audio>\n</div></body></html>`; };
writeFileSync(join(OM, 'index.html'), buildIndex());
writeFileSync(join(OM, 'hyperframes.json'), JSON.stringify({ paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' } }, null, 2));
sh(`cd /root/video-make/openmotion && MOTION_BROWSER_PATH=${BR} PUPPETEER_EXECUTABLE_PATH=${BR} CHROME_PATH=${BR} node ${HF} render "${OM}" -f 30 -o "${join(WORK, 'preview-orig.mp4')}" --quiet`);
console.log('[clone] 免费骨架预览:', join(WORK, 'preview-orig.mp4'));

if (!CONFIRM) {
  console.log(`[clone] DRY-RUN：未发起任何付费请求。确认结构/时序/提示词后加 --confirm 批量提交 r2v（逐次同意）。输出规格: aspect=${AR} subtitles=${SUBTITLES} tts=${TTS} voice=${VOICE} lang=${LANGUAGE}`);
  process.exit(0);
}

// ===== 7) 批量提交全部镜头 → 并行轮询（--confirm，已获同意）=====
const charB = b64(CHAR), prodB = b64(PROD);
const tasks = {};
for (const p of paidPlan) {
  const prompt = readFileSync(p.promptFile, 'utf8');
  const media = p.media.includes('character') ? [{ type: 'reference_image', url: charB }, { type: 'reference_image', url: prodB }] : [{ type: 'reference_image', url: prodB }];
  const body = { model: MODEL, input: { prompt, media }, parameters: { resolution: '720P', duration: p.dur, ratio: AR, audio: false, prompt_extend: false } };
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' }, body: JSON.stringify(body) });
  const d = await res.json(); const id = d?.output?.task_id;
  if (!id) { console.error('SUBMIT FAILED shot', p.shot, JSON.stringify(d).slice(0, 300)); process.exit(1); }
  tasks[p.shot] = id; console.log('[clone] 已提交 shot', p.shot, id);
}
const done = {};
while (Object.keys(done).length < paidPlan.length) {
  await new Promise(r => setTimeout(r, 8000));
  for (const p of paidPlan) {
    if (done[p.shot]) continue;
    const r = await fetch(BASE + '/tasks/' + tasks[p.shot], { headers: { Authorization: `Bearer ${KEY}` } });
    const t = await r.json(); const st = t?.output?.task_status;
    if (st === 'SUCCEEDED') { const url = t.output.video_url || t.output.results?.[0]?.url; const v = await fetch(url); writeFileSync(join(OM, 'assets', `raw${p.shot}.mp4`), Buffer.from(await v.arrayBuffer())); done[p.shot] = true; console.log('[clone] shot', p.shot, 'done'); }
    else if (st === 'FAILED' || st === 'UNKNOWN') { console.error('TASK FAILED shot', p.shot, JSON.stringify(t).slice(0, 300)); process.exit(1); }
  }
}
console.log('[clone] 全部镜头生成完成');

// ===== 8) ���段精确裁剪到实测切点时长 + OpenMotion 组装渲染 =====
function pickStableStart(clip, need) {
  try {
    // OpenMotion 原生段内翻面检测：measure events 用帧间差报告画面变化，翻面=最大幅度 change（幅度≥8，抖动仅 2–3），
    // 并直接给出翻面区间 onset(t) + 跨度(frames)。稳定段从 flipEnd = t + frames/fps 开始。
    const out = sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure events "${clip}"`);
    const d = JSON.parse(out.slice(out.indexOf('{')));
    const changes = (d.events || []).filter(e => e.type === 'change' && typeof e.magnitude === 'number');
    if (!changes.length) return { start: 0, flips: [], ok: true, amp: 0 };
    const flip = changes.reduce((a, b) => b.magnitude > a.magnitude ? b : a);
    const amp = flip.magnitude;
    if (amp < 8) return { start: 0, flips: [], ok: true, amp };            // 无显著翻面
    const fps = d.fps || 30;
    const flipStart = flip.t, flipEnd = flip.t + (flip.frames || 0) / fps;
    if (flipEnd <= 0.05 || flipStart >= need) return { start: 0, flips: [flipStart], ok: true, amp }; // 翻面在裁剪窗口外
    const stableStart = flipEnd;                                          // 翻面完成后的稳定段
    const clipDur = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${clip}"`).trim());
    if (clipDur - stableStart >= need) return { start: stableStart, flips: [flipStart], ok: true, amp };
    return { start: 0, flips: [flipStart], ok: false, amp };              // 首尾稳定段都不够长，取首段（仍可能闪，需告警/重生成）
  } catch { return { start: 0, flips: [], ok: true, amp: 0 }; }
}
for (const p of paidPlan) {
  const s = shots.find(x => x.i === p.shot);
  const need = (s.t1 - s.t0);
  const raw = join(OM, 'assets', `raw${p.shot}.mp4`);
  const { start, flips, ok, amp } = pickStableStart(raw, need);
  sh(`ffmpeg -v error -y -ss ${start.toFixed(3)} -i "${raw}" -t ${need.toFixed(3)} -vf "${N}" -an -c:v libx264 -crf 18 "${join(OM, 'assets', `s${p.shot}.mp4`)}"`);
  if (flips.length) console.log(`[clone] shot ${p.shot}: 段内翻面@${flips[0].toFixed(2)}s(幅度${amp})，裁剪起点=${start.toFixed(2)}s${ok ? '' : '（无≥需求时长的稳定段，取首段仍可能闪，建议重生成或缩短该镜）'}`);
}
writeFileSync(join(OM, 'index.html'), buildIndex());
sh(`cd /root/video-make/openmotion && MOTION_BROWSER_PATH=${BR} PUPPETEER_EXECUTABLE_PATH=${BR} CHROME_PATH=${BR} node ${HF} render "${OM}" -f 30 -o "${OUT}" --quiet`);
console.log('[clone] 组装渲染完成:', OUT);

// ===== 9) 成片质量核对：OpenMotion 原生（diff SSIM 保真 + look 光线对齐 + frames 视觉图），替代 ffmpeg+PIL =====
try {
  const diffRaw = sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs diff "${REF}" "${OUT}" --worst=6`);
  console.log('[clone] 保真评分（SSIM，克隆 vs 参考）:');
  console.log(diffRaw.split('\n').filter(l => l.trim()).slice(0, 12).join('\n'));
  const cloneLook = hfJson(`measure look "${OUT}"`);
  const dW = Math.abs(cloneLook.warmth - look.warmth), dC = Math.abs(cloneLook.contrast - look.contrast), dS = Math.abs(cloneLook.saturation - look.saturation);
  console.log(`[clone] 光线对齐 ref(w=${look.warmth},c=${look.contrast},s=${look.saturation}) vs clone(w=${cloneLook.warmth},c=${cloneLook.contrast},s=${cloneLook.saturation}) | Δ=${dW.toFixed(1)}/${dC.toFixed(1)}/${dS.toFixed(3)}${(dW > 15 || dC > 20 || dS > 0.15) ? '（偏差偏大，建议调光线/调色）' : '（对齐良好）'}`);
  sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${OUT}" --every=1 --out "${join(WORK, 'qc-frames')}"`);
  console.log('[clone] 成片视觉图:', join(WORK, 'qc-frames'));
} catch (e) { console.log('[clone] 质量核对失败:', String(e.message).slice(0, 200)); }

// ===== 10) 口播模式同款输出规格：字幕 / 配音（付费，仅已获同意时）=====
let final = OUT;
if (SUBTITLES || TTS) {
  const audioB = 'data:audio/mp4;base64,' + readFileSync(join(OM, 'assets', 'audio.m4a')).toString('base64');
  const ar = await fetch(BASE + '/services/aigc/multimodal-generation/generation', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'qwen3-asr-flash', input: { messages: [{ role: 'user', content: [{ audio: audioB }] }] }, parameters: { asr_options: { enable_lid: true, enable_itn: true } } }) });
  const ad = await ar.json();
  const transcript = (ad?.output?.choices?.[0]?.message?.content?.[0]?.text || '').trim();
  console.log('[clone] ASR transcript:', transcript.slice(0, 80));
  if (SUBTITLES && transcript) {
    const lines = transcript.match(/.{1,18}/g) || []; const per = dur / lines.length;
    const ts = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, c = Math.round((t % 1) * 100); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`; };
    let ass = '[Script Info]\nScriptType: v4.00+\nPlayResX: ' + W + '\nPlayResY: ' + H + '\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,' + Math.round(H * 0.045) + ',&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,2,20,20,' + Math.round(H * 0.06) + ',1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
    lines.forEach((l, i) => { ass += `Dialogue: 0,${ts(i * per)},${ts((i + 1) * per)},Default,,0,0,0,,${l}\n`; });
    const assF = join(WORK, 'caps.ass'); writeFileSync(assF, ass);
    const sub = join(WORK, 'subbed.mp4'); sh(`ffmpeg -v error -y -i "${OUT}" -vf "ass=${assF}" -c:a copy "${sub}"`); final = sub;
  }
  if (TTS && transcript) {
    const tr = await fetch(BASE + '/services/aigc/multimodal-generation/generation', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'qwen-tts', input: { text: transcript, voice: VOICE, language_type: LANGUAGE } }) });
    const td = await tr.json(); const aurl = td?.output?.audio?.url;
    if (aurl) { const av = await fetch(aurl); const af = join(WORK, 'tts.wav'); writeFileSync(af, Buffer.from(await av.arrayBuffer())); const dubbed = join(WORK, 'dubbed.mp4'); sh(`ffmpeg -v error -y -i "${final}" -i "${af}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest "${dubbed}"`); final = dubbed; }
  }
}
if (final !== OUT) sh(`cp "${final}" "${OUT}"`);
console.log('[clone] DELIVERED', OUT, `| aspect=${AR} subtitles=${SUBTITLES} tts=${TTS} voice=${VOICE} lang=${LANGUAGE}`);
