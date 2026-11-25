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
//   node scripts/clone-ugc-mode.mjs --ref <video> --character <img> --product <img> --script <script.json> [--out <mp4>] [--confirm]
//     [--product-shots 1,3] [--keep-product-original] [--bgm <wav>]
//     [--language zh|en|th|...] [--aspect auto|9:16|16:9|1:1]
//   口播与插件口播模式同款：模型判卖点→利益点台词（--script，零成本确认）→指定语言逐字入提示词→audio:true 原生对口型→无字幕。
//   --subtitles/--tts 已废弃（复刻强制无字幕；TTS 后期配音必坏口型，规则10）。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, basename } from 'node:path';
import { fitShotWindow, speechSpanFromSilence, buildSingleGenPrompt, toneDrift, COLOR_TAGS, exposureGate } from '../clipforge/integrations/deepseek-harness/replicate-live.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const REF = resolve(arg('ref') || ''), CHAR = resolve(arg('character') || ''), PROD = resolve(arg('product') || '');
const OUT = arg('out', '/root/video-make/krea2-edit/clone-ugc-out.mp4');
const CONFIRM = process.argv.includes('--confirm');
const KEEP_PROD_ORIG = process.argv.includes('--keep-product-original');
const SUBTITLES = false; // 复刻强制无字幕（规则7/口播模式对齐）；--subtitles 废弃
const TTS = false;       // 禁止 TTS 后期配音充当出镜口播（规则10）；--tts 废弃
if (process.argv.includes('--subtitles') || process.argv.includes('--tts')) console.log('[clone] 注意：--subtitles/--tts 已废弃（复刻无字幕；口播必须原生对口型），忽略。');
const VOICE = arg('voice', 'Cherry');
const LANGUAGE = arg('language', 'zh');
const PE = process.argv.includes('--pe');
// wan3-pe 优化调用（与插件 optimizeWan3Prompt 同源：Xcoder 按 skill 重整五段；计费，须规则5逐次同意，--pe 即本次同意）
async function peOptimize(prompt) {
  const skill = readFileSync(new URL('../wan3-pe/SKILL.md', import.meta.url), 'utf8');
  const base = env.XCODER_BASE_URL, model = env.XCODER_MODEL, key = env.XCODER_API_KEY || env.XMODELS_API_KEY;
  if (!base || !model || !key) throw new Error('--pe 需 XCODER_BASE_URL/XCODER_MODEL/XCODER_API_KEY（或 XMODELS_API_KEY）');
  const res = await fetch(base.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'user', content: `下面是 wan3-pe 技能。把随后「待整理视频请求」严格整理成五段式（[Core Task]/[Plot Summary]/[Audio Style]/[Camera & Core Constraints]/[Negative Prompts]），只输出请求体；广告形式/镜头数与顺序/时间码/台词原文/人物商品锚点/风格音效原样保留；素材引用并入 [Core Task] 各自单独绑定带采用范围；画幅总时长只作 API 参数不进正文。JSON 包裹 {"request":"..."}。\n=== skill ===\n${skill}\n=== 待整理请求 ===\n${prompt}` }] }) });
  const d = await res.json();
  const txt = d?.choices?.[0]?.message?.content || '';
  const m = txt.match(/\{[\s\S]*\}/); const req = m ? JSON.parse(m[0]).request : '';
  if (!req) throw new Error('wan3-pe 优化未返回有效请求体');
  return req;
}
const SCRIPT_FILE = arg('script', '');
const BGM = arg('bgm', '');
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
let dur = probe.duration; const fps = probe.fps, refW = probe.width, refH = probe.height;
const cutData = hfJson(`measure cuts "${REF}"`);
let cuts = (cutData.cuts || []).map(c => c.t).filter((t, i, a) => i === 0 || t - a[i - 1] > 0.25);
const look = hfJson(`measure look "${REF}"`);          // 光线/环境指纹（warmth/contrast/saturation），质检对齐基准
const audioRaw = hf(`audio "${REF}"`);                  // 节奏（onset/hits/loudness），节拍锚定
const boundsArg = arg('bounds', '');
const bounds = boundsArg ? boundsArg.split(',').map(Number) : [0, ...cuts, dur];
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

// ===== 4.5) 口播模式同款：卖点判断 → 利益点台词（零成本确认闸门）=====
// script.json: {language, sellingPoints:[...], lines:[{shot, text}]} —— 卖点由模型（agent）从商品图/详情判断，
// 转化为用户可感知的利益点（不说参数说体验、口语化），台词按指定语言逐字逐镜写入；付费提交前台词须给用户过目确认。
let SCRIPT = null;
if (SCRIPT_FILE) { try { SCRIPT = JSON.parse(readFileSync(SCRIPT_FILE, 'utf8')); } catch (e) { console.error('[clone] script.json 解析失败:', String(e.message).slice(0, 120)); process.exit(2); } }
if (!SCRIPT || !Array.isArray(SCRIPT.lines) || !SCRIPT.lines.length) { console.error('[clone] 缺 --script script.json（模型判卖点→利益点台词、指定语言、逐镜逐字）。口播模式对齐要求：无台词禁止提交。'); process.exit(2); }
if (SCRIPT.language && SCRIPT.language !== LANGUAGE) { console.error(`[clone] script.language=${SCRIPT.language} 与 --language ${LANGUAGE} 不一致`); process.exit(2); }
const lineFor = (i) => (SCRIPT.lines.find(l => Number(l.shot) === i) || {}).text || '';
for (const s of shots) if (!lineFor(s.i)) { console.error(`[clone] 镜头${s.i} 缺台词（口播须连续覆盖全片；商品镜用画外同说话人）`); process.exit(2); }
console.log(`[clone] 卖点（模型判断）: ${(SCRIPT.sellingPoints || []).join(' / ')}`);
console.log(`[clone] 台词（${LANGUAGE}，付费提交前须用户零成本确认）:`, SCRIPT.lines.map(l => `S${l.shot}: ${l.text}`).join(' | '));

// ===== 4.8) 整片一次生成（≤30s 默认，口播模式同款免疫：无接缝/无拼接/无裁剪截断）；--multi 强制拆段 =====
if (dur <= 30 && !process.argv.includes('--multi') && !arg('prompts-dir', '')) {
  mkdirSync(WORK, { recursive: true });
  const sceneFile = arg('scene', '');
  if (!sceneFile) { console.error('[clone] 整片路径须 --scene <json>（{environment, actions:[{shot,action}]}，agent 依规则8目检参考后显式撰写；模型看不到参考视频）'); process.exit(2); }
  const scene = JSON.parse(readFileSync(sceneFile, 'utf8'));
  if (!scene.environment || scene.environment.length < 10) { console.error('[clone] scene.environment 缺显式环境描述'); process.exit(2); }
  const shotsP = shots.map(s => ({ i: s.i, t0: s.t0, t1: s.t1, line: lineFor(s.i), action: (scene.actions || []).find(a => Number(a.shot) === s.i)?.action || '', framing: (scene.framings || []).find(a => Number(a.shot) === s.i)?.framing || '' }));
  if (shotsP.some(s => !s.action || s.action.length < 10)) { console.error('[clone] scene.actions 须逐镜显式动作描述'); process.exit(2); }
  if (!scene.outfit || scene.outfit.length < 10) { console.error('[clone] scene.outfit 须显式穿着描述（对齐参考片）'); process.exit(2); }
  if (shotsP.some(s => !s.framing || s.framing.length < 6)) { console.error('[clone] scene.framings 须逐镜镜头远近/机位描述'); process.exit(2); }
  const transitions = bounds.slice(1, -1).map(t => ({ at: t, type: 'clean hard cut', condition: 'previous shot action settled, product as visual subject, same light and product state' }));
  const promptFile = arg('prompt', '');
  const prompt = promptFile ? readFileSync(promptFile, 'utf8') : buildSingleGenPrompt({ shots: shotsP, language: LANGUAGE, product: { title: arg('product-name', '商品') }, presenter: arg('presenter', ''), requirements: arg('requirements', ''), transitions, environment: scene.environment, outfit: scene.outfit });
  if (PE) { console.log('[clone] --pe：Xcoder 按 wan3-pe skill 优化（计费已含本次同意）'); prompt = await peOptimize(prompt); }
  const pf = join(WORK, 'prompts-single.txt'); writeFileSync(pf, prompt);
  try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${pf}" --strict --single-person --lipsync --wan3pe`); } catch (e) { console.error('[gate] FAIL single-gen', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
  console.log('[clone] 整片一次生成路径：提示词过闸（wan3-pe 五段+ai-transition 转场段+逐字台词）');
  if (!CONFIRM) { console.log('[clone] DRY-RUN：未发起付费请求；--confirm 提交单段整片'); process.exit(0); }
  const OMs = join(WORK, 'om-single-' + basename(OUT).replace(/\.mp4$/, '')); mkdirSync(join(OMs, 'assets'), { recursive: true });
  const body = { model: MODEL, input: { prompt, media: [{ type: 'reference_image', url: b64(CHAR) }, { type: 'reference_image', url: b64(PROD) }] }, parameters: { resolution: '720P', duration: Math.ceil(dur), ratio: AR, audio: true, prompt_extend: false } };
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' }, body: JSON.stringify(body) });
  const d0 = await res.json(); const tid = d0?.output?.task_id; if (!tid) { console.error('SUBMIT FAILED', JSON.stringify(d0).slice(0, 300)); process.exit(1); }
  console.log('[clone] 整片 submitted', tid);
  let url = null;
  while (!url) { await new Promise(r => setTimeout(r, 8000)); const t = await (await fetch(BASE + '/tasks/' + tid, { headers: { Authorization: `Bearer ${KEY}` } })).json(); const st = t?.output?.task_status; if (st === 'SUCCEEDED') url = t.output.video_url || t.output.results?.[0]?.url; else if (st === 'FAILED' || st === 'UNKNOWN') { console.error('TASK FAILED', JSON.stringify(t).slice(0, 300)); process.exit(1); } }
  const rawS = join(OMs, 'assets', 'single-raw.mp4'); const vr = await fetch(url); writeFileSync(rawS, Buffer.from(await vr.arrayBuffer()));
  const rl = hfJson(`measure look "${rawS}"`);
  const expErrs = exposureGate(hfJson(`measure look "${rawS}" --start=0 --end=${dur.toFixed(3)}`), look);
  if (expErrs.length) { console.error('[clone] 曝光闸门 FAIL:', expErrs.join('; '), '（不自动重提；须改提示词光线条款后重新确认计费）'); process.exit(1); }
  const clipS = join(OMs, 'assets', 'shot1.mp4');
  sh(`ffmpeg -v error -y -i "${rawS}" -t ${dur.toFixed(3)} -vf "${N}" -an -c:v libx264 -crf 16 -preset slow "${clipS}"`);
  const band = toneDrift(hfJson(`measure look "${clipS}"`), hfJson(`measure look "${rawS}" --start=0 --end=${dur.toFixed(3)}`));
  if (band.length) { console.error('[clone] wan3 原质闸门 FAIL:', band.join('; ')); process.exit(1); }
  const audioS = join(OMs, 'assets', 'audio.m4a');
  if (BGM) sh(`ffmpeg -v error -y -i "${rawS}" -i "${BGM}" -filter_complex "[0:a]atrim=0:${dur},volume=1.0[v];[1:a]atrim=0:${dur},afade=t=out:st=${(dur - 0.4).toFixed(2)}:d=0.4,volume=0.3[b];[v][b]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-3:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k "${audioS}"`);
  else sh(`ffmpeg -v error -y -i "${rawS}" -af "atrim=0:${dur},loudnorm=I=-14:TP=-3:LRA=11" -c:a aac -b:a 192k "${audioS}"`);
  writeFileSync(join(OMs, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#000}#main{position:relative;width:${W}px;height:${H}px;overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head><body><div id="main" data-composition-id="main" data-no-timeline data-start="0" data-duration="${dur.toFixed(3)}" data-width="${W}" data-height="${H}" data-fps="30"><video id="s1" class="clip" src="assets/shot1.mp4" data-start="0" data-duration="${dur.toFixed(3)}" data-track-index="1" data-track-kind="video" muted playsinline></video><audio id="soundtrack" class="clip" src="assets/audio.m4a" data-start="0" data-duration="${dur.toFixed(3)}" data-track-index="0" data-track-kind="audio"></audio></div></body></html>`);
  sh(`ffmpeg -v error -y -i "${clipS}" -i "${audioS}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a copy -movflags +faststart "${OUT}"`);
  try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${shots.map(s => s.t0.toFixed(3)).concat(shots[shots.length - 1].t1.toFixed(3)).join(',')}" --lang ${LANGUAGE}`); } catch (e) { console.error('[clone] 台词闸门 FAIL（整片语音与参考窗错位）：改用 --multi 拆段路径', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
  console.log('[clone] DELIVERED(single-gen)', OUT); process.exit(0);
}

// ===== 5) 逐镜头 wan3-pe 五段提示词 + 任务级转场文档，全部过 gate --strict --single-person --lipsync =====
mkdirSync(join(WORK, 'prompts'), { recursive: true });
const plan = [];
for (const s of shots) {
  const d = (s.t1 - s.t0);
  const withChar = s.character;
  const pdir = arg('prompts-dir', '');
  const prompt = pdir ? readFileSync(join(pdir, `shot${s.i}.txt`), 'utf8') : withChar
    ? `[Core Task]\n生成一段带货实拍镜头：角色外观与服装参考 Image 1（目标角色，画面仅一个人形），商品参考 Image 2，场景与构图跟随参考镜头（跟随参考片光线/环境/景别），真实摄影 UGC 风格。\n\n[Plot Summary]\n1. 分镜1 0-${d.toFixed(2)}秒：角色（Image 1）按参考镜头动作展示/打开/讲解商品（Image 2），景别与构图与参考镜头一致，视线自然，动作缓慢自然、单一主动作+停留。角色（Image 1，${LANGUAGE}）说："${lineFor(s.i)}"\n\n[Audio Style]\n模型 audio:true 原生生成${LANGUAGE}对白对口型+自然环境声；无音乐（BGM 后期混连续 bed）；语速自然不急促。\n\n[Camera & Core Constraints]\n固定或轻微手持机位，景别与参考镜头一致，光线/环境跟随参考片；仅一个人出镜；角色身份/服装与商品全程稳定不变形；**主体保持单一稳定状态，全程不翻面、不切换、不换位**，起幅=落幅同构图。\n`
    : `[Core Task]\n生成一段商品特写实拍镜头：商品参考 Image 1（目标商品），无人脸，手部开箱/展示动作与构图跟随参考镜头，真实摄影 UGC 风格。\n\n[Plot Summary]\n1. 分镜1 0-${d.toFixed(2)}秒：手部开箱/托举/展示商品（Image 1），商品结构/颜色/标签严格同 Image 1，景别与参考一致，不出现人脸。角色（Image 1，${LANGUAGE}，画外音同说话人）说："${lineFor(s.i)}"\n\n[Audio Style]\n模型 audio:true 原生生成${LANGUAGE}画外对白（无人出镜，口型不适用）+自然环境声；无音乐（BGM 后期混连续 bed）。\n\n[Camera & Core Constraints]\n特写机位跟随参考，光线/环境跟随参考片；商品全程稳定不变形，不出现人脸；**商品/手部保持单一稳定状态，全程不翻面、不切换、不换位**，起幅=落幅同构图。\n`;
  const pf = join(WORK, 'prompts', `shot${s.i}.txt`);
  writeFileSync(pf, prompt);
  try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${pf}" --strict --single-person --lipsync --wan3pe`); }
  catch (e) { console.error(`[gate] FAIL shot${s.i}`, String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
  plan.push({ shot: s.i, type: withChar ? 'presenter' : (s.keepOrig ? 'original' : 'product'), promptFile: pf, dur: Math.max(2, Math.ceil(d)), media: withChar ? ['character', 'product'] : ['product'] });
}
// 任务级转场文档（mm:ss 时间戳，过 gate）
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let master = `[Core Task]\n生成一段带货实拍视频（${shots.length} 镜头快切）：角色外观与服装参考 Image 1，商品参考 Image 2，场景/光线/环境跟随参考片，真实摄影 UGC 风格。\n\n[Plot Summary]\n`;
shots.forEach((s) => { master += `${s.i}. 分镜${s.i} ${mmss(s.t0)}-${mmss(s.t1)}：${s.character ? '角色（Image 1）按参考镜头动作展示/打开/讲解商品（Image 2）' : '商品（Image 2）特写，手部动作跟随参考，不出现人脸'}。角色（Image 1，${LANGUAGE}${s.character ? '' : '，画外音'}）说："${lineFor(s.i)}"\n`; });
master += `\n[Audio Style]\n原生${LANGUAGE}对白连续跨切点（同一说话人：角色镜对口型、商品镜画外），自然环境声；无音乐（BGM 后期混连续 bed）。\n\n[Camera & Core Constraints]\n切点、景别、运镜与节奏严格跟随参考片（用户反馈偏快/偏慢时以用户节奏优先）；仅一个人出镜；角色/商品全程稳定不变形；镜头间干净硬切。\n\n[转场与切点]\n`;
shots.forEach((s, k) => { if (k === 0) return; master += `切点${k}（分镜${k}→分镜${s.i}，${mmss(s.t0)}）：干净硬切；切点条件=上一镜头动作稳定帧；主体/商品位置跨切点连续。\n`; });
master += `声音：原生对白连续跨切点（口播不切断）；逐镜台词见各镜提示词剧情段。\n`;
const masterF = join(WORK, 'prompts', 'master.txt'); writeFileSync(masterF, master);
try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${masterF}" --strict --single-person --lipsync`); }
catch (e) { console.error('[gate] FAIL master', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
writeFileSync(join(WORK, 'plan.json'), JSON.stringify({ ref: REF, dur, fps, refW, refH, aspect: AR, W, H, bounds, shots, plan, confirm: CONFIRM }, null, 2));
const paidPlan = plan.filter(p => p.type !== 'original');
console.log(`[clone] 提示词+转场文档就绪（gate 全 PASS）。付费 r2v=${paidPlan.length}（角色=${plan.filter(p => p.type === 'presenter').length}, 商品=${plan.filter(p => p.type === 'product').length}, 保留原片=${plan.filter(p => p.type === 'original').length}）`);

// ===== 6) 免费骨架预览（原片按切点组装渲染，零付费验证结构/时序）=====
const OM = join(WORK, 'om-' + basename(OUT).replace(/\.mp4$/, '')); mkdirSync(join(OM, 'assets'), { recursive: true });
for (const s of shots) sh(`ffmpeg -v error -y -ss ${s.t0.toFixed(3)} -to ${s.t1.toFixed(3)} -i "${REF}" -vf "${N}" -an -c:v libx264 -crf 18 "${join(OM, 'assets', `s${s.i}.mp4`)}"`);
sh(`ffmpeg -v error -y -i "${REF}" -vn -c:a aac -b:a 192k "${join(OM, 'assets', 'audio.m4a')}"`);
const buildIndex = () => { let hosts = ''; shots.forEach((s, k) => { hosts += `<video id="s${s.i}" class="clip" src="assets/s${s.i}.mp4" data-start="${s.t0.toFixed(3)}" data-duration="${(s.t1 - s.t0).toFixed(3)}" data-track-index="${k + 1}" data-track-kind="video" muted playsinline></video>\n`; }); return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#000}#main{position:relative;width:${W}px;height:${H}px;overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head><body><div id="main" data-composition-id="main" data-start="0" data-duration="${dur.toFixed(3)}" data-width="${W}" data-height="${H}" data-fps="30">\n${hosts}<audio id="soundtrack" class="clip" src="assets/audio.m4a" data-start="0" data-duration="${dur.toFixed(3)}" data-track-index="0" data-track-kind="audio"></audio>\n</div></body></html>`; };
writeFileSync(join(OM, 'index.html'), buildIndex());
writeFileSync(join(OM, 'hyperframes.json'), JSON.stringify({ paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' } }, null, 2));
sh(`cd /root/video-make/openmotion && MOTION_BROWSER_PATH=${BR} PUPPETEER_EXECUTABLE_PATH=${BR} CHROME_PATH=${BR} node ${HF} render "${OM}" -f 30 -o "${join(WORK, 'preview-orig.mp4')}" --quiet`);
console.log('[clone] 免费骨架预览:', join(WORK, 'preview-orig.mp4'));

if (!CONFIRM && !process.argv.includes('--assemble-only')) {
  console.log(`[clone] DRY-RUN：未发起任何付费请求。确认结构/时序/提示词后加 --confirm 批量提交 r2v（逐次同意）。输出规格: aspect=${AR} subtitles=${SUBTITLES} tts=${TTS} voice=${VOICE} lang=${LANGUAGE}`);
  process.exit(0);
}

// ===== 7) 批量提交全部镜头 → 并行轮询（--confirm，已获同意）=====
const charB = b64(CHAR), prodB = b64(PROD);
const tasks = {};
for (const p of paidPlan) {
  if (process.argv.includes('--assemble-only')) { console.log('[clone] assemble-only: 复用 raw', p.shot); continue; }
  const prompt = readFileSync(p.promptFile, 'utf8');
  const media = p.media.includes('character') ? [{ type: 'reference_image', url: charB }, { type: 'reference_image', url: prodB }] : [{ type: 'reference_image', url: prodB }];
  const body = { model: MODEL, input: { prompt, media }, parameters: { resolution: '720P', duration: p.dur, ratio: AR, audio: true, prompt_extend: false } }; // 口播模式同款：原生对口型对白
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' }, body: JSON.stringify(body) });
  const d = await res.json(); const id = d?.output?.task_id;
  if (!id) { console.error('SUBMIT FAILED shot', p.shot, JSON.stringify(d).slice(0, 300)); process.exit(1); }
  tasks[p.shot] = id; console.log('[clone] 已提交 shot', p.shot, id);
}
const done = {};
while (!process.argv.includes('--assemble-only') && Object.keys(done).length < paidPlan.length) {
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
const trims = {}; let driftTotal = 0;
for (const p of paidPlan) {
  const s = shots.find(x => x.i === p.shot);
  let need = (s.t1 - s.t0);
  const raw = join(OM, 'assets', `raw${p.shot}.mp4`);
  const { start: flipStart, flips, ok, amp } = pickStableStart(raw, need);
  const clipDur = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${raw}"`).trim());
  const sil = sh(`ffmpeg -i "${raw}" -af silencedetect=noise=-35dB:d=0.2 -f null - 2>&1`);
  const silences = []; for (const m of sil.matchAll(/silence_start: ([0-9.]+)/g)) silences.push({ start: Number(m[1]) }); for (const m of sil.matchAll(/silence_end: ([0-9.]+)/g)) silences.push({ end: Number(m[1]) });
  const span = speechSpanFromSilence(silences, clipDur);
  const fit = fitShotWindow(need, span.start, span.end, flipStart, clipDur);
  if (fit.error) { console.error(`[clone] 台词完整性闸门 FAIL shot${p.shot}: ${fit.error}`); process.exit(1); }
  const start = fit.start; need = fit.need; driftTotal += fit.drift;
  trims[p.shot] = { start, need };
  sh(`ffmpeg -v error -y -ss ${start.toFixed(3)} -i "${raw}" -t ${need.toFixed(3)} -vf "${N}" -an -c:v libx264 -crf 16 -preset slow "${join(OM, 'assets', `s${p.shot}.mp4`)}"`);
  const rlW = hfJson(`measure look "${raw}" --start=${start.toFixed(3)} --end=${(start + need).toFixed(3)}`);
  const clW = hfJson(`measure look "${join(OM, 'assets', `s${p.shot}.mp4`)}"`);
  const ee = exposureGate(rlW, look); if (ee.length) { console.error(`[clone] 曝光闸门 FAIL shot${p.shot}:`, ee.join('; ')); process.exit(1); }
  const td = toneDrift(clW, rlW); if (td.length) { console.error(`[clone] 原质闸门 FAIL shot${p.shot}:`, td.join('; ')); process.exit(1); }
  if (flips.length) console.log(`[clone] shot ${p.shot}: 段内翻面@${flips[0].toFixed(2)}s(幅度${amp})，裁剪起点=${start.toFixed(2)}s${ok ? '' : '（无≥需求时长的稳定段，取首段仍可能闪，建议重生成或缩短该镜）'}`);
}
const DRIFT_CAP = Number(arg('drift-cap', '0.15'));
// 索引切点按实测 clip 时长重算（fps 取整下舍致 index≠实际）
if (!KEEP_PROD_ORIG) { let acc = 0; for (const p of paidPlan) { const sh0 = shots.find(x => x.i === p.shot); const cd = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${join(OM, 'assets', `s${p.shot}.mp4`)}"`).trim()); sh0.t0 = acc; acc = Number((acc + cd).toFixed(3)); sh0.t1 = acc; } dur = acc; }
if (driftTotal > probe.duration * DRIFT_CAP) { console.error(`[clone] 台词扩窗总漂移 ${driftTotal.toFixed(2)}s 超参考时长15%，须缩句或重生成`); process.exit(1); }
if (!KEEP_PROD_ORIG) { let acc = 0; for (const p of paidPlan) { const s = shots.find(x => x.i === p.shot); s.t0 = acc; acc = Number((acc + trims[p.shot].need).toFixed(3)); s.t1 = acc; } dur = acc; }
// 口播模式同款音轨：原生对白按视频同窗口裁剪拼接（保口型同步）+ 可选 BGM bed（--bgm，免费本地音乐）；不用参考原声、不 TTS。
{
  const ain = paidPlan.map(p => `-ss ${trims[p.shot].start.toFixed(3)} -t ${trims[p.shot].need.toFixed(3)} -i "${join(OM, 'assets', `raw${p.shot}.mp4`)}"`).join(' ');
  const n = paidPlan.length;
  const concat = `[${paidPlan.map((_, i) => `${i}:a`).join('][')}]concat=n=${n}:v=0:a=1[d]`;
  if (BGM) {
    sh(`ffmpeg -v error -y ${ain} -i "${BGM}" -filter_complex "${concat};[d]atrim=0:${dur},volume=1.0[v];[${n}:a]atrim=0:${dur},afade=t=out:st=${(dur - 0.4).toFixed(2)}:d=0.4,volume=0.3[b];[v][b]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-3:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k "${join(OM, 'assets', 'audio.m4a')}"`);
  } else {
    sh(`ffmpeg -v error -y ${ain} -filter_complex "${concat};[d]atrim=0:${dur},loudnorm=I=-14:TP=-3:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k "${join(OM, 'assets', 'audio.m4a')}"`);
  }
  console.log('[clone] 音轨=原生对白拼接' + (BGM ? '+BGM bed' : '') + '（口型同步，无参考原声/无TTS）');
}
writeFileSync(join(OM, 'index.html'), buildIndex());
writeFileSync(join(OM, 'concat.txt'), shots.map(s => `file 'assets/s${s.i}.mp4'`).join('\n'));
sh(`ffmpeg -v error -y -f concat -safe 0 -i "${join(OM, 'concat.txt')}" -i "${join(OM, 'assets', 'audio.m4a')}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a copy -movflags +faststart "${OUT}"`);
console.log('[clone] 组装完成(ffmpeg copy mux，保级化原质):', OUT);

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

// ===== 10) 口播模式同款核验：本地免费 ASR 强制语检核对台词（无字幕、无 TTS、零付费请求）=====
try {
  const wav = join(WORK, 'final-voice16k.wav');
  sh(`ffmpeg -v error -y -i "${OUT}" -vn -ar 16000 -ac 1 -c:a pcm_s16le "${wav}"`);
  const tr = sh(`cd /root/video-make && ASR_LANG=${LANGUAGE} node scripts/transcribe-local.mjs "${wav}"`);
  const transcript = (tr.split('=>')[1] || '').trim().replace(/^"|"$/g, '');
  console.log('[clone] ASR transcript:', transcript.slice(0, 120));
  const norm = (s) => s.toLowerCase().replace(/[\s,.,!?;:"'“”‘’、。，！？；：·—-]/g, '');
  const T = norm(transcript);
  for (const l of SCRIPT.lines) {
    const L = norm(l.text);
    let ratio = 0;
    if (/^en/i.test(LANGUAGE)) { const ws = l.text.toLowerCase().split(/\s+/).filter(Boolean); ratio = ws.length ? ws.filter(w => T.includes(norm(w))).length / ws.length : 0; }
    else { let hit = 0; for (const ch of L) if (T.includes(ch)) hit++; ratio = L.length ? hit / L.length : 0; }
    console.log(`[clone] 台词核对 S${l.shot} 命中率=${ratio.toFixed(2)} ${ratio >= 0.6 ? 'PASS' : 'WARN（ASR 同音误差或口播不符，须人工听检）'}`);
  }
} catch (e) { console.log('[clone] 口播核验失败（不阻断交付，须人工听检）:', String(e.message).slice(0, 160)); }
try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${shots.map(s => s.t0.toFixed(3)).concat(shots[shots.length - 1].t1.toFixed(3)).join(',')}" --lang ${LANGUAGE}`); } catch (e) { console.error('[clone] 台词闸门 FAIL，禁止交付:', String(e.stdout || e.message).slice(0, 400)); process.exit(1); }
try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${shots.map(s => s.t0.toFixed(3)).concat(shots[shots.length - 1].t1.toFixed(3)).join(',')}" --lang ${LANGUAGE}`); } catch (e) { console.error('[clone] 台词闸门 FAIL，禁止交付:', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
console.log('[clone] DELIVERED', OUT, `| aspect=${AR} subtitles=false tts=false lang=${LANGUAGE}`);
