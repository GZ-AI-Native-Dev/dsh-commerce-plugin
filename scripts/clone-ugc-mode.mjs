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
//     [--scene-image <img> | --scene-at <0-1 比例|秒>]  场景参考图：缺省 ffmpeg 从参考片 50% 处抽一帧作「仅环境」参考（规则26）；--no-scene-image 关闭
//   口播与插件口播模式同款：模型判卖点→利益点台词（--script，零成本确认）→指定语言逐字入提示词→audio:true 原生对口型→无字幕。
//   --subtitles/--tts 已废弃（复刻强制无字幕；TTS 后期配音必坏口型，规则10）。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve, basename } from 'node:path';
import { fitShotWindow, speechSpanFromSilence, outputWindowSeconds, buildSingleGenPrompt, toneDrift, COLOR_TAGS, exposureGate, exposureGateBackground, EXPOSURE_BG_REGION, referenceTopologyBounds, transitionPlanErrors, transitionPromptPlan, normalizeTransitionPrompt, wan3PromptLengthErrors, GENERIC_PHYSICS, referenceVideoBudget, referenceMediaPlan, buildReferenceVideoPrompt, lintReferenceVideoPrompt, lintReplicateAudioIsolation, speechBudgetPlan, silenceSpansFromDetect, speechBudgetCheck, speechChunksFromTranscript } from '../clipforge/integrations/deepseek-harness/replicate-live.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const REF = resolve(arg('ref') || ''), CHAR = resolve(arg('character') || ''), PROD = resolve(arg('product') || '');
// 规则24（2026-11-26）：复刻不保留原片动作链。原片作运动参考时模型会照搬其动作，与按目标商品写的演示冲突，
// 故默认 motion（仅参考图+文字，模型看不到原片）；原片只供 agent 目检后转写场景/机位文字。
// reference-video 仅限用户明确要求「同款商品、保留原片动作」时选用。穿搭锁目标角色图（非原片、非自由）。
const MODE = arg('mode', 'motion');
const OUTFIT = arg('outfit', '') ? resolve(arg('outfit')) : '';
// 穿搭锁【目标角色图】（永久要求）：--outfit 专用服装图 > --outfit-text 文字 > 目标角色图里的服装（--auto-presenter 自动识别）；原片服装不作参考
const OUTFIT_TEXT = arg('outfit-text', '');
// 正面脸部特写作主身份锚（比三视图拼版更干净的身份信号）；三视图降为补充角度
const CHAR_FACE = arg('character-face', '') ? resolve(arg('character-face')) : '';
const ID_ANCHORS = arg('identity-anchors', '');
const REF_TRIM = arg('ref-trim', '');
if (!['motion', 'reference-video'].includes(MODE)) { console.error('--mode 仅支持 motion | reference-video'); process.exit(2); }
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
const REPRO_DIR = resolve(OUT + '.reproduction'); mkdirSync(REPRO_DIR, { recursive: true });
const ANALYSIS_DIR = join(REPRO_DIR, 'analysis-cache'); mkdirSync(ANALYSIS_DIR, { recursive: true });
const REF_SHA = createHash('sha256').update(readFileSync(REF)).digest('hex');
const cachePath = (name, ext = 'json') => join(ANALYSIS_DIR, `${REF_SHA}-${name}.${ext}`);
const cachedJson = (name, build) => { const p = cachePath(name); if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')); const v = build(); writeFileSync(p, JSON.stringify(v, null, 2)); return v; };
const cachedText = (name, build) => { const p = cachePath(name, 'txt'); if (existsSync(p)) return readFileSync(p, 'utf8'); const v = build(); writeFileSync(p, v); return v; };
// 人物身份描述必须来自对 [Image 1] 的实际识别，禁止手写/沿用其他任务的描述
// （2026-11-25 教训：presenter 误抄巴黎时尚片的「低束发髻+小痣」，与设定图半扎半披长直发不符，成片 clearly_different）。
// --auto-presenter 走 vision（付费，须规则5逐次同意）；CN endpoint + Rickie key（intl 对该 key 401）。
async function describePresenter(imgPath) {
  const key = process.env.DASHSCOPE_API_KEY_Rickie;
  if (!key) throw new Error('--auto-presenter 需环境变量 DASHSCOPE_API_KEY_Rickie');
  const b64img = 'data:image/png;base64,' + readFileSync(imgPath).toString('base64');
  const content = [{ type: 'text', text: '这是目标角色设定图（可能是同一人的多视角三视图）。只输出 JSON {"identity":"一段英文人物身份描述，精确到：年龄段/族裔/性别、发型（分缝/扎法/长度/发色/碎发位置）、脸型、眉形、眼型与瞳色与双眼皮、鼻、唇形与唇色、肤色。只写图里真实可见的特征，禁止添加图里没有的痣/雀斑/疤痕；不要描述背景与拼版布局。","outfit":"英文服装完整描述：逐件写全上装/外套/衬衫/领带/裤/鞋/配饰的颜色、款式、材质与细节（含全身视图里可见的）；图里无服装则写 none","marks":"图中可见的痣/疤/雀斑位置，无则 none","multi_view":"true/false，是否多视角同一人"}' }, { type: 'image_url', image_url: { url: b64img } }];
  const r = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'qwen3-vl-plus', messages: [{ role: 'user', content }] }) });
  if (!r.ok) throw new Error('vision HTTP ' + r.status);
  const d = await r.json();
  const txt = d?.choices?.[0]?.message?.content || '';
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('vision 未返回 JSON');
  const j = JSON.parse(m[0]);
  if (!j.identity || j.identity.length < 40) throw new Error('vision 身份描述过短，停报');
  console.log('[refvideo] 身份识别 marks=' + (j.marks || 'none') + ' multi_view=' + j.multi_view);
  console.log('[refvideo] 目标角色服装（穿搭锁定源）:', (j.outfit || 'none').slice(0, 150));
  return { identity: j.identity + (j.multi_view === true || j.multi_view === 'true' ? ' (the sheet shows multiple angles of this same one person)' : ''), outfit: (j.outfit && j.outfit !== 'none') ? j.outfit : '' };
}

// wan3 reference_video 只接受公网 URL 或 OSS 临时 URL（视频不支持 base64）。走官方临时上传（免费）：
// getPolicy → OSS 表单直传 → oss://<key>，提交时带 X-DashScope-OssResourceResolve: enable。
async function uploadTempUrl(file, mime, ext) {
  const pol = await (await fetch(BASE.replace(/\/$/, '') + '/uploads?action=getPolicy&model=' + encodeURIComponent(MODEL), { headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' } })).json();
  const d = pol?.data; if (!d?.upload_host || !d?.upload_dir) throw new Error('临时上传 policy 获取失败: ' + JSON.stringify(pol).slice(0, 200));
  const key = `${d.upload_dir.replace(/\/$/, '')}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const form = new FormData();
  for (const [n, v] of Object.entries({ OSSAccessKeyId: d.oss_access_key_id, Signature: d.signature, policy: d.policy, 'x-oss-object-acl': d.x_oss_object_acl, 'x-oss-forbid-overwrite': d.x_oss_forbid_overwrite, key, success_action_status: '200' })) form.append(n, v);
  form.append('file', new Blob([new Uint8Array(readFileSync(file))], { type: mime }), basename(file));
  const up = await fetch(d.upload_host, { method: 'POST', body: form });
  if (!up.ok) throw new Error('临时上传失败 HTTP ' + up.status);
  return `oss://${key}`;
}
const HF = '/root/video-make/openmotion/node_modules/hyperframes/bin/hyperframes.mjs';
const BR = '/root/.cache/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-linux64/chrome-headless-shell';

// ===== 1) 参考片分析：OpenMotion 原生（probe + cuts + look + audio），不重复造轮子 =====
const hf = (cmd) => sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs ${cmd}`);
const hfJson = (cmd) => { const raw = hf(cmd); return JSON.parse(raw.slice(raw.indexOf('{'))); };
const probe = cachedJson('probe', () => hfJson(`measure probe "${REF}"`));
let dur = probe.duration; const fps = probe.fps, refW = probe.width, refH = probe.height;
const cutData = cachedJson('cuts', () => hfJson(`measure cuts "${REF}"`));
let cuts = (cutData.cuts || []).filter(c => Number(c?.t) > 0.2 && Number(c?.t) < dur - 0.2).filter((c, i, a) => i === 0 || c.t - a[i - 1].t > 0.25);
const look = cachedJson('look', () => hfJson(`measure look "${REF}"`));          // 光线/环境指纹（warmth/contrast/saturation），质检对齐基准
const audioRaw = cachedText('audio', () => hf(`audio "${REF}"`));                  // 节奏（onset/hits/loudness），节拍锚定
const boundsArg = arg('bounds', '');
const requestedBounds = boundsArg ? boundsArg.split(',').map(Number) : null;
// 规则24：motion 路径不复刻原片动作链/嘴形节奏/切点 → 分镜边界必须按目标商品演示自定（--bounds），不继承原片切点。
if (MODE === 'motion' && !requestedBounds) { console.error('[clone] 规则24：motion 路径不得继承原片切点/嘴形节奏，须用 --bounds t1,t2,... 按目标商品演示流程自定分镜边界'); process.exit(2); }
const topology = MODE === 'reference-video' ? referenceTopologyBounds(cuts, dur, requestedBounds) : { bounds: requestedBounds, errs: [] };
if (topology.errs.length) { console.error('[clone] 参考镜头拓扑闸门 FAIL:', topology.errs.join('; ')); process.exit(2); }
const bounds = topology.bounds;
const shots = bounds.slice(0, -1).map((t, i) => ({ i: i + 1, t0: t, t1: bounds[i + 1] }));
console.log(`[clone] 参考 ${dur.toFixed(2)}s ${fps}fps ${refW}x${refH} | source-shots=${topology.sourceBounds?.length-1||shots.length} planned-shots=${shots.length} kept=${(topology.keptCuts||[]).map(c=>c.toFixed(3)).join(',')} merged=${(topology.mergedCuts||[]).map(c=>c.toFixed(3)).join(',')}`);
console.log(`[clone] 光线指纹 warmth=${look.warmth} contrast=${look.contrast} saturation=${look.saturation}（环境对齐基准）`);
const hitLine = (audioRaw.split('\n').find(l => l.includes('hits')) || '').trim();
console.log(`[clone] 节奏 ${hitLine.slice(0, 100)}${hitLine.length > 100 ? '…' : ''}`);

// ===== 2) 画幅自动对齐参考 =====
let AR = ASPECT;
if (AR === 'auto') { const r = refW / refH; AR = r > 1.2 ? '16:9' : r < 0.85 ? '9:16' : '1:1'; }
const [W, H] = AR === '16:9' ? [1280, 720] : AR === '1:1' ? [1080, 1080] : AR === '3:4' ? [720, 960] : AR === '4:3' ? [960, 720] : [720, 1280];
const N = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,fps=30,setsar=1`;
console.log(`[clone] 输出画幅=${AR} ${W}x${H}（对齐参考 ${refW}x${refH}）`);

// ===== 3) 分析概览图：OpenMotion measure frames（替代 ffmpeg+PIL 接触表，每 0.5s 一帧）=====
const overviewDir = join(ANALYSIS_DIR, `${REF_SHA}-frames`);
if (!existsSync(join(overviewDir, 'every-0.5s-1.jpg'))) sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${REF}" --every=0.5 --out "${overviewDir}"`);
console.log('[clone] 分析概览图:', overviewDir, '(缓存复用)');
if (MODE === 'reference-video' && bounds.length > 2) {
  const edge = Math.max(1 / fps, 0.04), times = bounds.slice(1,-1).flatMap(t => [Math.max(0, t - edge), Math.min(dur, t + edge)]).map(t => t.toFixed(3)).join(',');
  const boundaryDir = join(ANALYSIS_DIR, `${REF_SHA}-transition-boundaries`);
  if (!existsSync(join(boundaryDir, 'at-00.png'))) sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${REF}" --at=${times} --out "${boundaryDir}"`);
  console.log('[clone] ai-transition-prompts 实际切点相邻帧:', boundaryDir, '(缓存复用)');
}

// ===== 3.5) 参考内容核验闸门（2026-11-24 教训：把马克笔分屏广告误当餐盒参考，环境/构图/口播内容全错）=====
// 抽 3 帧必须目检确认：内容是否本任务商品？构图（分屏/整幅）？环境（家居/棚拍）？光线冷暖？原声口播讲的是哪个商品？
// 确认后才可写镜头表与提示词；镜头表的场景/光线/构图须来自这些帧的目检，禁止仅凭 look 数值猜冷暖（warmth>15 即暖光）。
const refCheckDir = join(ANALYSIS_DIR, `${REF_SHA}-ref-check`);
if (!existsSync(join(refCheckDir, 'at-00.png'))) sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${REF}" --at=${[0.1,0.5,0.9].map(f=>(dur*f).toFixed(3)).join(',')} --out "${refCheckDir}"`);
console.log(`[clone] 参考内容核验闸门: 目检 ${refCheckDir} 三帧（商品/构图/环境/光线/口播内容）；warmth=${look.warmth}（>15 为暖光）`);

// ===== 4) 逐镜头分类：OpenMotion measure face 逐镜头内部检测（优化采样：避开切点边界 0.15s 串扰 + 自适应采样数）。
//      face 检测有假阳性（手部/盒子误检为脸）与假阴性（低头漏检），故作顾问信息 + 正脸 likeness 评分，不用于自动分类；
//      分类用质量保底默认（角色镜），--product-shots 显式标商品特写，避免丢角色或误注入角色。 =====
const faceReport = [];
for (const s of shots) {
  const st = Math.max(0, s.t0 + 0.15), en = Math.min(dur, s.t1 - 0.15);
  let fw = 0, fs = 0;
  if (process.argv.includes('--measure-face') && en - st > 0.1) {
    const n = Math.max(4, Math.min(12, Math.floor((en - st) / 0.15)));
    try { const fd = hfJson(`measure face "${REF}" --start=${st.toFixed(3)} --end=${en.toFixed(3)} --samples=${n}`); fw = fd.frames_with_face || 0; fs = fd.frames_sampled || 0; } catch { }
  }
  s.faceDetected = fw > 0;
  faceReport.push(`S${s.i}:${fw}/${fs}`);
  s.character = !PROD_SHOTS.includes(s.i); // 质量保底默认角色镜，--product-shots 显式覆盖
  s.keepOrig = !s.character && KEEP_PROD_ORIG;
}
console.log('[clone] face 检测（不参与分类）:', process.argv.includes('--measure-face') ? faceReport.join(' ') : '默认跳过；诊断时加 --measure-face');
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
// ===== 4.7) reference_video 全参考模式（wan3 能看见原片）：原片作运动参考，仅替换人物/服装/商品 =====
if (MODE === 'reference-video') {
  const sceneFile = arg('scene', '');
  if (!sceneFile) { console.error('[refvideo] 须 --scene <json>（含 environment/camera/sourceActionTopology/interactionProps/actions/framings/actionTopologyPreserved/noNovelProductAction；依目检参考片显式撰写，原片动作拓扑为权威）'); process.exit(2); }
  const scene = JSON.parse(readFileSync(sceneFile, 'utf8'));
  for (const k of ['environment', 'camera']) if (!scene[k] || scene[k].length < 10) { console.error(`[refvideo] scene.${k} 缺显式描述（≥10 字符）`); process.exit(2); }
  if (!Array.isArray(scene.sourceActionTopology) || scene.sourceActionTopology.length !== shots.length || scene.sourceActionTopology.some(x => typeof x !== 'string' || x.length < 10)) { console.error('[refvideo] scene.sourceActionTopology 须逐镜记录原片实际动作阶段，禁止直接写目标商品改编动作'); process.exit(2); }
  if (!Array.isArray(scene.interactionProps)) { console.error('[refvideo] scene.interactionProps 须列出动作必需包装/盒盖/托盘等；确无道具时传空数组'); process.exit(2); }
  if (scene.actionTopologyPreserved !== true || scene.noNovelProductAction !== true || scene.interactionPropsPreserved !== true) { console.error('[refvideo] 动作拓扑闸门 FAIL：须确认 actionTopologyPreserved、interactionPropsPreserved、noNovelProductAction 均为 true'); process.exit(2); }
  // 参考片规格硬闸（wan3：单段 1–15s、≥16fps、单边 240–4096、≤100MB）
  let refFile = REF, refSec = dur;
  if (REF_TRIM) {
    const [a, b] = REF_TRIM.split(',').map(Number);
    if (!(b > a)) { console.error('[refvideo] --ref-trim 须 start,end 且 end>start'); process.exit(2); }
    refFile = join(WORK, 'ref-trim.mp4');
    sh(`ffmpeg -v error -y -ss ${a.toFixed(3)} -to ${b.toFixed(3)} -i "${REF}" -c:v libx264 -crf 16 -preset slow -c:a aac -b:a 192k "${refFile}"`);
    refSec = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${refFile}"`).trim());
    console.log(`[refvideo] 参考裁窗 ${a}-${b}s → ${refSec.toFixed(3)}s`);
  }
  // 【上游修复·规则18】剥离音轨【之前】先实测原片每窗语音时长 → 给出台词【目标字数】驱动写作。
  // 原缺陷：写台词只给「窗长×5」上限、无目标 → 短句 → 口型音节差额 → 模型补 ad-lib 填充音淹没台词。
  const silOut = sh(`ffmpeg -i "${refFile}" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1`);
  const silArr = []; for (const m of silOut.matchAll(/silence_start: ([0-9.]+)/g)) silArr.push({ start: Number(m[1]) }); for (const m of silOut.matchAll(/silence_end: ([0-9.]+)/g)) silArr.push({ end: Number(m[1]) });
  const refFileSha=createHash('sha256').update(readFileSync(refFile)).digest('hex');const asrCache=join(ANALYSIS_DIR,`${refFileSha}-asr-whisper-small.txt`);
  const transcript=existsSync(asrCache)?readFileSync(asrCache,'utf8'):execFileSync(process.execPath,[resolve('scripts/transcribe-local.mjs'),refFile],{encoding:'utf8',maxBuffer:64*1024*1024,env:{...process.env,ASR_LANG:'',ASR_TIMESTAMPS:'1',ASR_MODEL:'onnx-community/whisper-small_timestamped'}});if(!existsSync(asrCache))writeFileSync(asrCache,transcript);
  const speechChunks=speechChunksFromTranscript(transcript);
  const speechBudget = speechBudgetPlan(bounds, silenceSpansFromDetect(silArr, refSec), LANGUAGE,{speechChunks});
  writeFileSync(join(WORK, 'speech-budget.json'), JSON.stringify(speechBudget, null, 2));
  console.log('[refvideo] 台词写作预算（按原片实测口型语音时长，不是窗长上限）:');
  for (const r of speechBudget) console.log(`  S${r.shot} ${r.t0}-${r.t1}s | 原片语音 ${r.refSpeechSpan}s | 目标 ${r.targetChars}${r.unit}（上限 ${r.ceilingChars}${r.unit}）`);
  if (process.argv.includes('--budget-only')) { console.log('[refvideo] --budget-only：仅产出写作预算，未发起任何付费请求 →', join(WORK, 'speech-budget.json')); process.exit(0); }

  const speechCheck=speechBudgetCheck(speechBudget.map(w=>({...w,line:lineFor(w.shot),mouthVisible:!/covered lens|no face|full-frame blur/i.test(scene.framings?.find(f=>Number(f.shot)===w.shot)?.framing||'')})),LANGUAGE);
  if(speechCheck.errs.length){console.error('[refvideo] 台词须按本次实测预算重写：'+speechCheck.errs.join('; '));process.exit(2);}

  // wan3 reference_video 会把原片音轨一并当参考 → 原声泄漏进成片（2026-11-25 实测：中文台词被原片英文原声覆盖）。
  // 运动参考只需要画面，故默认剥离原片音轨后再上传；--ref-keep-audio 仅用于确需原声的场景（不推荐）。
  if (!process.argv.includes('--ref-keep-audio')) {
    const muted = join(WORK, 'ref-video-only.mp4');
    sh(`ffmpeg -v error -y -i "${refFile}" -an -c:v copy "${muted}"`);
    refFile = muted;
    console.log('[refvideo] 已剥离原片音轨（防原声泄漏；运动参考只用画面）');
  }
  const specErrs = [];
  if (refSec > 15) specErrs.push(`参考 ${refSec.toFixed(2)}s > 15s 单段上限（用 --ref-trim start,end 裁窗）`);
  if (fps < 16) specErrs.push(`参考 ${fps}fps < 16fps 下限`);
  if (Math.min(refW, refH) < 240 || Math.max(refW, refH) > 4096) specErrs.push(`参考 ${refW}x${refH} 超出单边 240–4096`);
  if (readFileSync(refFile).length > 100 * 1024 * 1024) specErrs.push('参考文件 > 100MB');
  if (specErrs.length) { console.error('[refvideo] 参考规格闸门 FAIL:', specErrs.join('; ')); process.exit(1); }
  const outDur = Number(arg('duration', String(Math.round(refSec))));
  const budget = referenceVideoBudget(refSec, outDur);
  if (budget.errs.length) { console.error('[refvideo] 预算闸门 FAIL:', budget.errs.join('; ')); process.exit(1); }
  const plan = referenceMediaPlan({ person: true, personFace: !!CHAR_FACE, outfit: !!OUTFIT, product: true });
  const map = plan.map;
  console.log(`[refvideo] 素材映射（media 顺序即编号）: ${plan.media.map(m => m.type === 'reference_video' ? `[Video ${map.video}]=原片运动参考` : `[Image ${map[m.slot]}]=${{ person: '人物三视图(补充角度)', personFace: '人物正面特写(主身份锚)', outfit: '服装(仅款式/颜色/材质/长度)', product: '商品(仅结构/材质/颜色/标签)' }[m.slot]}`).join(' | ')}`);
  console.log(`[refvideo] 预算: 参考 ${refSec.toFixed(3)}s + 输出 ${budget.duration}s = 计费 ${budget.billedSeconds}s（参考视频计费）；ratio=adaptive 保原片画幅`);
  let presenter = arg('presenter', ''), personOutfit = arg('person-outfit', '');
  if (process.argv.includes('--auto-presenter')) { console.log('[refvideo] --auto-presenter：vision 识别角色图身份+服装（付费已含本次同意）'); const d = await describePresenter(CHAR); presenter = d.identity; if (!personOutfit) personOutfit = d.outfit; }
  if (!presenter || presenter.length < 40) { console.error('[refvideo] 人物身份描述缺失或过短（须≥40字符，精确到发型扎法/长度/分缝/脸型/眉/眼/鼻/唇/肤色）。用 --auto-presenter 从角色图实际识别，或 --presenter 手写准确描述；禁止沿用其他任务的描述。'); process.exit(2); }
  console.log('[refvideo] 人物身份锁:', presenter.slice(0, 160) + (presenter.length > 160 ? '…' : ''));
  const shotsP = shots.map(s => { const budgetRow = speechBudget.find(w => Number(w.shot) === s.i); return { i: s.i, t0: s.t0, t1: s.t1, line: lineFor(s.i), speechStart: budgetRow?.speechStart, speechEnd: budgetRow?.speechEnd, action: (scene.actions || []).find(a => Number(a.shot) === s.i)?.action || '', framing: (scene.framings || []).find(a => Number(a.shot) === s.i)?.framing || '' }; });
  if (shotsP.some(s => !s.action || s.action.length < 10)) { console.error('[refvideo] scene.actions 须逐镜显式动作描述'); process.exit(2); }
  if (shotsP.some(s => !s.framing || s.framing.length < 6)) { console.error('[refvideo] scene.framings 须逐镜镜头远近/机位描述'); process.exit(2); }
  const transitionErrs = transitionPlanErrors(scene.transitions, bounds);
  if (transitionErrs.length) { console.error('[refvideo] scene.transitions 未按 ai-transition-prompts 完整技能逐边界设计:', transitionErrs.join('; ')); process.exit(2); }
  const transitions = transitionPromptPlan(scene.transitions);
  let prompt = buildReferenceVideoPrompt({ shots: shotsP, language: LANGUAGE, product: { title: arg('product-name', '商品') }, presenter, personOutfit, identityAnchors: ID_ANCHORS || scene.identityAnchors || '', outfit: OUTFIT ? (scene.outfit || '') : '', outfitText: OUTFIT ? '' : (OUTFIT_TEXT || scene.outfit || ''), keep: scene.keep || '', environment: scene.environment, camera: scene.camera, gestures: scene.gestures || '', requirements: arg('requirements', ''), transitions, map, topology, actionTopology: scene.sourceActionTopology, interactionProps: scene.interactionProps });
  prompt = normalizeTransitionPrompt(prompt);
  const lengthErrs = wan3PromptLengthErrors(prompt);
  if (lengthErrs.length) { console.error('[refvideo] 提示词长度闸门 FAIL:', lengthErrs.join('; ')); process.exit(1); }
  const lint = lintReferenceVideoPrompt(prompt, { shots: shotsP, language: LANGUAGE, environment: scene.environment, camera: scene.camera, map, outfit: OUTFIT ? (scene.outfit || '') : '', outfitText: OUTFIT ? '' : (OUTFIT_TEXT || scene.outfit || '') });
  if (lint.length) { console.error('[refvideo] 提示词 lint FAIL:', lint.join('; ')); process.exit(1); }
  if (PE) { console.log('[refvideo] --pe：Xcoder 按 wan3-pe skill 优化（计费已含本次同意）'); prompt = await peOptimize(prompt); }
  const finalLengthErrs = wan3PromptLengthErrors(prompt);
  if (finalLengthErrs.length) { console.error('[refvideo] 优化后提示词长度闸门 FAIL:', finalLengthErrs.join('; ')); process.exit(1); }
  // 规则17 音频隔离硬闸（提交前）：新商品台词入词 + 参考视频已剥音轨 + 无 reference_audio
  const isoMedia = plan.media.map(m => ({ type: m.type }));
  const iso = lintReplicateAudioIsolation({ prompt, lines: SCRIPT.lines, media: isoMedia, refHasAudio: process.argv.includes('--ref-keep-audio') ? true : false, bgmPath: BGM });
  if (iso.errs.length) { console.error('[refvideo] 音频隔离闸门 FAIL（规则17）:', iso.errs.join('; ')); process.exit(1); }
  for (const w of iso.warns) console.log('[refvideo] 注意:', w);
  const pf = join(WORK, 'prompts-reference-video.txt'); writeFileSync(pf, prompt);
  const archive=REPRO_DIR;writeFileSync(join(archive,'prompt.txt'),prompt);writeFileSync(join(archive,'script.json'),JSON.stringify(SCRIPT,null,2));writeFileSync(join(archive,'reproduction.json'),JSON.stringify({model:MODEL,parameters:{resolution:arg('resolution','720P'),duration:budget.duration,ratio:'adaptive',audio:true,prompt_extend:false},assets:[REF,CHAR,PROD,...(CHAR_FACE?[CHAR_FACE]:[]),...(OUTFIT?[OUTFIT]:[])].map(path=>({path,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')})),map,bounds,topology,scene,speechBudget,promptSha256:createHash('sha256').update(prompt).digest('hex'),stateAtSnapshot:'prepared'},null,2));
  try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${pf}" --strict --single-person --lipsync --wan3pe`); } catch (e) { console.error('[gate] FAIL reference-video', String(e.stdout || e.message).slice(0, 400)); process.exit(1); }
  console.log('[refvideo] 提示词过闸（wan3-pe 五段 + ai-transition 转场段 + 逐字台词 + 三处素材绑定）:', pf);
  if (!CONFIRM && !process.argv.includes('--assemble-only')) { console.log(`[refvideo] DRY-RUN：未发起任何付费请求。确认后加 --confirm 提交（计费 ${budget.billedSeconds}s）。`); process.exit(0); }
  const OMv = join(WORK, 'om-refvideo-' + basename(OUT).replace(/\.mp4$/, '')); mkdirSync(join(OMv, 'assets'), { recursive: true });
  const rawV = join(OMv, 'assets', 'refvideo-raw.mp4');
  const ASSEMBLE_ONLY = process.argv.includes('--assemble-only');
  if (ASSEMBLE_ONLY) {
    if (!existsSync(rawV)) { console.error('[refvideo] --assemble-only 需已有 raw:', rawV); process.exit(2); }
    console.log('[refvideo] assemble-only：复用已有 raw，零付费请求', rawV);
  } else {
  const refUrl = /^https?:\/\//i.test(arg('ref-url', '')) ? arg('ref-url') : await uploadTempUrl(refFile, 'video/mp4', 'mp4');
  console.log('[refvideo] 参考视频 URL:', refUrl.slice(0, 60) + '…');
  const media = [...(CHAR_FACE ? [{ type: 'reference_image', url: b64(CHAR_FACE) }] : []), { type: 'reference_image', url: b64(CHAR) }];
  if (OUTFIT) media.push({ type: 'reference_image', url: b64(OUTFIT) });
  media.push({ type: 'reference_image', url: b64(PROD) }, { type: 'reference_video', url: refUrl });
  const body = { model: MODEL, input: { prompt, media }, parameters: { resolution: arg('resolution', '720P'), duration: budget.duration, ratio: 'adaptive', audio: true, prompt_extend: false } };
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable', ...(refUrl.startsWith('oss://') ? { 'X-DashScope-OssResourceResolve': 'enable' } : {}) }, body: JSON.stringify(body) });
  const d0 = await res.json(); const tid = d0?.output?.task_id;
  if (!tid) { console.error('[refvideo] SUBMIT FAILED（不自动重提）', JSON.stringify(d0).slice(0, 400)); process.exit(1); }
  console.log('[refvideo] submitted', tid);
  let url = null;
  while (!url) { await new Promise(r => setTimeout(r, 8000)); const t = await (await fetch(BASE + '/tasks/' + tid, { headers: { Authorization: `Bearer ${KEY}` } })).json(); const st = t?.output?.task_status; if (st === 'SUCCEEDED') url = t.output.video_url || t.output.results?.[0]?.url; else if (st === 'FAILED' || st === 'UNKNOWN') { console.error('[refvideo] TASK FAILED（读 message 再决策，不自动重提）', JSON.stringify(t).slice(0, 500)); process.exit(1); } }
  writeFileSync(rawV, Buffer.from(await (await fetch(url)).arrayBuffer()));
  }
  const outSec = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${rawV}"`).trim());
  console.log(`[refvideo] raw ${outSec.toFixed(3)}s`);
  // 曝光闸门测【背景主导区域】而非全局：换人物/服装会合法改变全局 luma（规则20）。
  const bgDir = join(OMv, 'bg'); mkdirSync(bgDir, { recursive: true });
  const bgLook = (src, tag) => { const f = join(bgDir, tag + '.mp4'); sh(`ffmpeg -v error -y -i "${src}" -vf "crop=iw:ih*${EXPOSURE_BG_REGION.top}:0:0" -an -c:v libx264 -crf 12 "${f}"`); return hfJson(`measure look "${f}"`); };
  const refBg = bgLook(refFile, 'ref'), rawBg = bgLook(rawV, 'out');
  const globalRaw = hfJson(`measure look "${rawV}"`);
  const deliveryIssues = [];
  const outCutsData = hfJson(`measure cuts "${rawV}"`), outCuts = (outCutsData.cuts || []).map(c => c.t), expectedCuts = bounds.slice(1, -1);
  const missingCuts = expectedCuts.filter(t => !outCuts.some(x => Math.abs(x - t) <= 0.45));
  const extraCuts = outCuts.filter(t => !expectedCuts.some(x => Math.abs(x - t) <= 0.45));
  if (missingCuts.length || extraCuts.length) deliveryIssues.push({ check: 'cut_topology', details: [...missingCuts.map(t => `缺少规划关键切点 ${t.toFixed(3)}s`), ...extraCuts.map(t => `出现未规划切点 ${t.toFixed(3)}s`)] });
  if (expectedCuts.length) {
    const edge = Math.max(1 / (outCutsData.fps || 30), 0.034), times = expectedCuts.flatMap(t => [Math.max(0, t - edge), Math.min(outSec, t + edge)]).map(t => t.toFixed(3)).join(',');
    sh(`cd /root/video-make/openmotion && node node_modules/hyperframes/bin/hyperframes.mjs measure frames "${rawV}" --at=${times} --out "${join(OMv, 'transition-review')}"`);
  }
  console.log(`[refvideo] 曝光判定：背景带 luma 参考 ${refBg.luma} vs 复刻 ${rawBg.luma}（Δ${(rawBg.luma - refBg.luma).toFixed(1)}）；全局 luma ${look.luma}→${globalRaw.luma} 仅作 advisory（换服装/人物会合法改变全局亮度）`);
  const expErrs = exposureGateBackground(rawBg, refBg);
  if (expErrs.length) deliveryIssues.push({ check: 'background_exposure', details: expErrs });
  const clipV = join(OMv, 'assets', 'shot1.mp4');
  // adaptive 已保原片画幅 → 无需缩放/重编码，直接 copy 封装（零调色、零漂移）。
  // 仅当 raw 比例偏离原片时才停报（不自动缩放/调色，避免引入 luma/contrast 漂移）。
  const rp = JSON.parse(sh(`ffprobe -v error -show_streams -of json "${rawV}"`));
  const rv = (rp.streams || []).find(x => x.codec_type === 'video');
  const rawAR = rv.width / rv.height, refAR = refW / refH;
  if (Math.abs(rawAR - refAR) > 0.02) deliveryIssues.push({ check: 'aspect_ratio', details: [`raw ${rv.width}x${rv.height}(${rawAR.toFixed(4)}) 偏离原片 ${refW}x${refH}(${refAR.toFixed(4)})`] });
  sh(`ffmpeg -v error -y -i "${rawV}" -an -c:v copy "${clipV}"`);
  const band = toneDrift(hfJson(`measure look "${clipV}"`), hfJson(`measure look "${rawV}"`));
  if (band.length) deliveryIssues.push({ check: 'wan3_source_fidelity', details: band });
  console.log(`[refvideo] 画幅 ${rv.width}x${rv.height} 保原片比例，copy 封装零重编码（色调取 wan3 原生结果）`);
  const audioV = join(OMv, 'assets', 'audio.m4a');
  if (BGM) sh(`ffmpeg -v error -y -i "${rawV}" -i "${BGM}" -filter_complex "[0:a]volume=1.0[v];[1:a]atrim=0:${outSec},afade=t=out:st=${(outSec - 0.4).toFixed(2)}:d=0.4,volume=0.3[b];[v][b]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-3:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k "${audioV}"`);
  else sh(`ffmpeg -v error -y -i "${rawV}" -af "loudnorm=I=-14:TP=-3:LRA=11" -c:a aac -b:a 192k "${audioV}"`);
  const staged = join(OMv, 'staged.mp4');
  sh(`ffmpeg -v error -y -i "${clipV}" -i "${audioV}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a copy -movflags +faststart "${staged}"`);
  const vBounds = shots.map(s => s.t0).concat(outSec).map(x => Number(x).toFixed(3)).join(',');
  sh(`cp "${staged}" "${OUT}"`);
  const dialogueReport = join(REPRO, 'dialogue-report.json');
  try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${vBounds}" --lang ${LANGUAGE} --report "${dialogueReport}"`); } catch (e) { deliveryIssues.push({ check: 'dialogue', details: [String(e.stdout || e.message).slice(0, 400)] }); }
  const qcReport = OUT + '.qc.json';
  writeFileSync(qcReport, JSON.stringify({ status: deliveryIssues.length ? 'delivered_with_issues' : 'pass', video: OUT, issues: deliveryIssues, dialogue: existsSync(dialogueReport) ? JSON.parse(readFileSync(dialogueReport, 'utf8')) : null, transitionReview: { expectedCuts, detectedCuts: outCuts, boundaryFrames: join(OMv, 'transition-review'), instruction: '逐对检查上一镜尾帧与下一镜首帧：使用手、道具、视线、身体朝向、商品状态、构图与光线是否连续；机器切点检测不能替代动态目检' } }, null, 2));
  console.log(deliveryIssues.length ? '[refvideo] DELIVERED_WITH_ISSUES' : '[refvideo] DELIVERED', OUT, `| 质检报告 ${qcReport} | 计费 ${budget.billedSeconds}s | lang=${LANGUAGE} subtitles=false tts=false`);
  for (const issue of deliveryIssues) console.warn(`[refvideo] 检查发现 ${issue.check}: ${issue.details.join('; ')}`);
  process.exit(0);
}

// ===== 4.8) 整片一次生成（≤30s 默认，口播模式同款免疫：无接缝/无拼接/无裁剪截断）；--multi 强制拆段 =====
if (dur <= 30 && !process.argv.includes('--multi') && !arg('prompts-dir', '')) {
  mkdirSync(WORK, { recursive: true });
  const sceneFile = arg('scene', '');
  if (!sceneFile) { console.error('[clone] 整片路径须 --scene <json>（{environment, actions:[{shot,action}]}，agent 依规则8目检参考后显式撰写；模型看不到参考视频）'); process.exit(2); }
  const scene = JSON.parse(readFileSync(sceneFile, 'utf8'));
  if (!scene.environment || scene.environment.length < 10) { console.error('[clone] scene.environment 缺显式环境描述'); process.exit(2); }
  const shotsP = shots.map(s => ({ i: s.i, t0: s.t0, t1: s.t1, line: lineFor(s.i), action: (scene.actions || []).find(a => Number(a.shot) === s.i)?.action || '', framing: (scene.framings || []).find(a => Number(a.shot) === s.i)?.framing || '' }));
  if (shotsP.some(s => !s.action || s.action.length < 10)) { console.error('[clone] scene.actions 须逐镜显式动作描述'); process.exit(2); }
  if (shotsP.some(s => !s.framing || s.framing.length < 6)) { console.error('[clone] scene.framings 须逐镜镜头远近/机位描述'); process.exit(2); }
  // 规则2：转场须逐边界显式设计（scene.transitions，经 ai-transition-prompts 校验）；缺省才退回干净硬切。
  const transitionErrs = scene.transitions ? transitionPlanErrors(scene.transitions, bounds) : [];
  if (transitionErrs.length) { console.error('[clone] scene.transitions 未按 ai-transition-prompts 逐边界设计:', transitionErrs.join('; ')); process.exit(2); }
  const transitions = scene.transitions ? transitionPromptPlan(scene.transitions) : bounds.slice(1, -1).map(t => ({ at: t, type: 'clean hard cut', condition: 'previous shot action settled, product as visual subject, same light and product state' }));
  const promptFile = arg('prompt', '');
  // 素材编号按 media 顺序：[Image 1]=人物正面特写(主身份锚，可选) [Image N]=人物三视图(体型/服装/发型补充) [Image 末-1]=商品 [Image 末]=场景(仅环境，可选)
  // 规则26：场景参考图 = ffmpeg 直接抽参考帧（缺省 50% 处；--scene-at 为 0–1 比例或秒），或 --scene-image 指定；--no-scene-image 关闭
  let SCENE_IMG = arg('scene-image', '') ? resolve(arg('scene-image')) : '';
  let SCENE_AT = null;
  if (!SCENE_IMG && !process.argv.includes('--no-scene-image')) {
    const a = Number(arg('scene-at', '0.5')); const at = a > 1 ? a : dur * a;
    if (!(at > 0 && at < dur)) { console.error('[clone] --scene-at 须为 0–1 比例或参考片内秒数'); process.exit(2); }
    SCENE_AT = Number(at.toFixed(3)); SCENE_IMG = join(WORK, `scene-frame-${SCENE_AT.toFixed(2)}s.png`);
    sh(`ffmpeg -v error -y -ss ${SCENE_AT.toFixed(3)} -i "${REF}" -frames:v 1 "${SCENE_IMG}"`);
    console.log(`[clone] 场景参考图：ffmpeg 抽参考片 ${SCENE_AT.toFixed(2)}s 帧 → ${SCENE_IMG}`);
  }
  if (SCENE_IMG && !existsSync(SCENE_IMG)) { console.error('[clone] 场景参考图不存在:', SCENE_IMG); process.exit(2); }
  const map = { person: CHAR_FACE ? 2 : 1, product: CHAR_FACE ? 3 : 2, ...(CHAR_FACE ? { personFace: 1 } : {}), ...(SCENE_IMG ? { scene: (CHAR_FACE ? 3 : 2) + 1 } : {}) };
  console.log('[clone] 素材映射（media 顺序即编号）:', (CHAR_FACE ? `[Image 1]=人物正面特写(主身份锚) | [Image 2]=人物三视图(补充角度+服装) | [Image 3]=商品(结构/材质/颜色)` : `[Image 1]=人物 | [Image 2]=商品`) + (SCENE_IMG ? ` | [Image ${map.scene}]=场景参考帧(仅环境，忽略其中人物与物品)` : ''));
  let prompt = promptFile ? readFileSync(promptFile, 'utf8') : buildSingleGenPrompt({ shots: shotsP, language: LANGUAGE, product: { title: arg('product-name', '商品') }, presenter: arg('presenter', ''), requirements: arg('requirements', ''), transitions, environment: scene.environment, outfit: OUTFIT ? (scene.outfit || '') : (scene.outfit || arg('outfit-text', '')), physics: [scene.physics, GENERIC_PHYSICS].filter(Boolean).join(' '), identityAnchors: ID_ANCHORS || scene.identityAnchors || '', map, sceneImage: map.scene });
  prompt = normalizeTransitionPrompt(prompt);
  if (PE) { console.log('[clone] --pe：Xcoder 按 wan3-pe skill 优化（计费已含本次同意）'); prompt = await peOptimize(prompt); }
  const pf = join(WORK, 'prompts-single.txt'); writeFileSync(pf, prompt);
  try { sh(`cd /root/video-make && node scripts/gate-video-prompt.mjs "${pf}" --strict --single-person --lipsync --wan3pe${map.scene ? ` --scene-image ${map.scene}` : ''}`); } catch (e) { console.error('[gate] FAIL single-gen', String(e.stdout || e.message).slice(0, 300)); process.exit(1); }
  console.log(`[clone] 整片一次生成路径：提示词过闸（wan3-pe 五段+ai-transition 转场段+逐字台词${map.scene ? '+场景参考图仅环境绑定' : ''}）`);
  // 复现留痕（规则：素材 SHA-256、参数、分镜、台词、预算、提示词指纹；无 seed，不保证随机结果一致）
  writeFileSync(join(REPRO_DIR, 'prompt.txt'), prompt); writeFileSync(join(REPRO_DIR, 'script.json'), JSON.stringify(SCRIPT, null, 2)); writeFileSync(join(REPRO_DIR, 'scene.json'), JSON.stringify(scene, null, 2));
  writeFileSync(join(REPRO_DIR, 'reproduction.json'), JSON.stringify({ mode: MODE, model: MODEL, parameters: { resolution: '720P', duration: Math.ceil(dur), ratio: AR, audio: true, prompt_extend: false }, assets: [REF, CHAR, PROD, ...[CHAR_FACE, OUTFIT, SCENE_IMG].filter(Boolean)].map(path => ({ path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') })), map, sceneFrame: SCENE_IMG ? { image: map.scene, at: SCENE_AT, source: SCENE_AT == null ? 'user' : 'ffmpeg', usage: 'environment only' } : null, bounds, note: '原片仅用于场景/机位/光线转写与场景参考帧，未作为视频提交给模型；无 seed，重建方案=同素材同提示词重提', promptSha256: createHash('sha256').update(prompt).digest('hex'), stateAtSnapshot: 'prepared' }, null, 2));
  if (!CONFIRM && !process.argv.includes('--assemble-only')) { console.log('[clone] DRY-RUN：未发起付费请求；--confirm 提交单段整片'); process.exit(0); }
  const OMs = join(WORK, 'om-single-' + basename(OUT).replace(/\.mp4$/, '')); mkdirSync(join(OMs, 'assets'), { recursive: true });
  const body = { model: MODEL, input: { prompt, media: [...(CHAR_FACE ? [{ type: 'reference_image', url: b64(CHAR_FACE) }] : []), { type: 'reference_image', url: b64(CHAR) }, { type: 'reference_image', url: b64(PROD) }, ...(SCENE_IMG ? [{ type: 'reference_image', url: b64(SCENE_IMG) }] : [])] }, parameters: { resolution: '720P', duration: Math.ceil(dur), ratio: AR, audio: true, prompt_extend: false } };
  const rawS = join(OMs, 'assets', 'single-raw.mp4');
  if (process.argv.includes('--assemble-only')) { if (!existsSync(rawS)) { console.error('[clone] 单片路径 --assemble-only 需已有 raw:', rawS); process.exit(2); } console.log('[clone] assemble-only：复用已有 raw，零付费请求', rawS); }
  else {
  const res = await fetch(BASE + '/services/aigc/video-generation/video-synthesis', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' }, body: JSON.stringify(body) });
  const d0 = await res.json(); const tid = d0?.output?.task_id; if (!tid) { console.error('SUBMIT FAILED', JSON.stringify(d0).slice(0, 300)); process.exit(1); }
  console.log('[clone] 整片 submitted', tid);
  let url = null;
  while (!url) { await new Promise(r => setTimeout(r, 8000)); const t = await (await fetch(BASE + '/tasks/' + tid, { headers: { Authorization: `Bearer ${KEY}` } })).json(); const st = t?.output?.task_status; if (st === 'SUCCEEDED') url = t.output.video_url || t.output.results?.[0]?.url; else if (st === 'FAILED' || st === 'UNKNOWN') { console.error('TASK FAILED', JSON.stringify(t).slice(0, 300)); process.exit(1); } }
  const vr = await fetch(url); writeFileSync(rawS, Buffer.from(await vr.arrayBuffer()));
  }
  const deliveryIssues = [];
  // 规则11：输出窗以生成片全长为准，只裁掉台词结束后的静音尾巴，绝不按参考片时长裁掉台词。
  const rawSec = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${rawS}"`).trim());
  const silRaw = sh(`ffmpeg -i "${rawS}" -af silencedetect=noise=-35dB:d=0.2 -f null - 2>&1`);
  const silRawList = []; for (const m of silRaw.matchAll(/silence_start: ([0-9.]+)/g)) silRawList.push({ start: Number(m[1]) }); for (const m of silRaw.matchAll(/silence_end: ([0-9.]+)/g)) silRawList.push({ end: Number(m[1]) });
  const speechEnd = speechSpanFromSilence(silRawList, rawSec).end;
  const outDur = outputWindowSeconds(dur, rawSec, speechEnd);
  console.log(`[clone] 输出窗 ${outDur.toFixed(3)}s（参考 ${dur.toFixed(3)}s，生成片 ${rawSec.toFixed(3)}s，语音结束 ${speechEnd.toFixed(3)}s）`);
  if (outDur - dur > dur * 0.15) deliveryIssues.push({ check: 'duration_drift', details: [`输出 ${outDur.toFixed(2)}s 超参考时长15%（台词须完整念完，未裁）`] });
  const rl = hfJson(`measure look "${rawS}"`);
  const expErrs = exposureGate(hfJson(`measure look "${rawS}" --start=0 --end=${outDur.toFixed(3)}`), look);
  if (expErrs.length) deliveryIssues.push({ check: 'exposure', details: expErrs });
  const clipS = join(OMs, 'assets', 'shot1.mp4');
  // 规则9/16：wan3 原质保护——纯视频 copy 封装，不缩放不重编码不调色。
  sh(`ffmpeg -v error -y -i "${rawS}" -t ${outDur.toFixed(3)} -an -c:v copy "${clipS}"`);
  const band = toneDrift(hfJson(`measure look "${clipS}"`), hfJson(`measure look "${rawS}" --start=0 --end=${outDur.toFixed(3)}`));
  if (band.length) deliveryIssues.push({ check: 'wan3_source_fidelity', details: band });
  const audioS = join(OMs, 'assets', 'audio.m4a');
  if (BGM) sh(`ffmpeg -v error -y -i "${rawS}" -i "${BGM}" -filter_complex "[0:a]atrim=0:${outDur.toFixed(3)},volume=1.0[v];[1:a]atrim=0:${outDur.toFixed(3)},afade=t=out:st=${(outDur - 0.4).toFixed(2)}:d=0.4,volume=0.3[b];[v][b]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-3:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k "${audioS}"`);
  else sh(`ffmpeg -v error -y -i "${rawS}" -af "atrim=0:${outDur.toFixed(3)},loudnorm=I=-14:TP=-3:LRA=11" -c:a aac -b:a 192k "${audioS}"`);
  writeFileSync(join(OMs, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#000}#main{position:relative;width:${W}px;height:${H}px;overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head><body><div id="main" data-composition-id="main" data-no-timeline data-start="0" data-duration="${outDur.toFixed(3)}" data-width="${W}" data-height="${H}" data-fps="30"><video id="s1" class="clip" src="assets/shot1.mp4" data-start="0" data-duration="${outDur.toFixed(3)}" data-track-index="1" data-track-kind="video" muted playsinline></video><audio id="soundtrack" class="clip" src="assets/audio.m4a" data-start="0" data-duration="${outDur.toFixed(3)}" data-track-index="0" data-track-kind="audio"></audio></div></body></html>`);
  sh(`ffmpeg -v error -y -i "${clipS}" -i "${audioS}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a copy -movflags +faststart "${OUT}"`);
  try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${shots.map(s => s.t0.toFixed(3)).concat(outDur.toFixed(3)).join(',')}" --lang ${LANGUAGE}`); } catch (e) { deliveryIssues.push({ check: 'dialogue', details: [String(e.stdout || e.message).slice(0, 300)] }); }
  const qcReport = OUT + '.qc.json'; writeFileSync(qcReport, JSON.stringify({ status: deliveryIssues.length ? 'delivered_with_issues' : 'pass', video: OUT, issues: deliveryIssues }, null, 2));
  console.log(deliveryIssues.length ? '[clone] DELIVERED_WITH_ISSUES(single-gen)' : '[clone] DELIVERED(single-gen)', OUT, '| 质检报告', qcReport); for (const issue of deliveryIssues) console.warn(`[clone] 检查发现 ${issue.check}: ${issue.details.join('; ')}`); process.exit(0);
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
const deliveryIssues = [];
try { sh(`cd /root/video-make && node scripts/gate-dialogue.mjs "${OUT}" "${SCRIPT_FILE}" "${shots.map(s => s.t0.toFixed(3)).concat(shots[shots.length - 1].t1.toFixed(3)).join(',')}" --lang ${LANGUAGE}`); } catch (e) { deliveryIssues.push({ check: 'dialogue', details: [String(e.stdout || e.message).slice(0, 400)] }); }
const qcReport = OUT + '.qc.json'; writeFileSync(qcReport, JSON.stringify({ status: deliveryIssues.length ? 'delivered_with_issues' : 'pass', video: OUT, issues: deliveryIssues }, null, 2));
console.log(deliveryIssues.length ? '[clone] DELIVERED_WITH_ISSUES' : '[clone] DELIVERED', OUT, `| 质检报告=${qcReport} aspect=${AR} subtitles=false tts=false lang=${LANGUAGE}`);
for (const issue of deliveryIssues) console.warn(`[clone] 检查发现 ${issue.check}: ${issue.details.join('; ')}`);
