// 复刻爆款自动化推导（规则19）：只给 参考视频 + 目标角色图 + 目标商品图 → 自动产出 scene / script / identity / outfit / BGM。
// 【不硬编码模型/密钥/endpoint】：所有模型调用由调用方注入 ask（插件用 this.ask(c,...)，即平台配置的脚本/审核模型）。
// 纯本地测量（ffmpeg/ffprobe）与纯函数不依赖任何模型。
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { speechBudgetPlan, silenceSpansFromDetect } from '../../clipforge/integrations/deepseek-harness/replicate-live.mjs';

const sh = (c) => execFileSync('bash', ['-c', c], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// 参考片切点（ffmpeg scene，阈值 0.25）+ 静音区间（供口型预算）。纯本地，无模型。
export function measureReference(refFile, dur) {
  const meta = sh(`ffmpeg -v info -i "${refFile}" -vf "select='gt(scene,0.05)',metadata=print:file=-" -an -f null - 2>&1`);
  const cands = [];
  for (const m of meta.matchAll(/pts_time:([0-9.]+)\s*\nlavfi\.scene_score=([0-9.]+)/g)) { const t = +m[1], s = +m[2]; if (t > 0.2 && t < dur - 0.2) cands.push({ t, s }); }
  let cuts = []; for (const c of cands) if (c.s >= 0.25 && (!cuts.length || c.t - cuts[c.length - 1] > 0.3)) cuts.push(c.t);
  const bounds = [0, ...cuts, dur];
  const sil = sh(`ffmpeg -i "${refFile}" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1`);
  const arr = []; for (const m of sil.matchAll(/silence_start: ([0-9.]+)/g)) arr.push({ start: +m[1] }); for (const m of sil.matchAll(/silence_end: ([0-9.]+)/g)) arr.push({ end: +m[1] });
  return { bounds, cuts, silenceSpans: silenceSpansFromDetect(arr, dur) };
}

// 目标角色图 → 身份 + 服装（穿搭锁定源）+ 面部硬锚点。ask 由调用方注入。
export async function describeCharacter(ask, imageDataUrl) {
  const j = await ask([
    { type: 'text', text: '这是目标角色设定图。只输出 JSON {"identity":"英文人物身份描述：年龄段/族裔/性别、发型（分缝/扎法/长度/发色/碎发）、脸型、眉形、眼型与瞳色与双眼皮、鼻、唇形唇色、肤色；只写真实可见特征，禁添加图里没有的痣/雀斑/疤痕；不描述背景与拼版布局","outfit":"英文服装完整描述，逐件写全上装/外套/衬衫/领带/裤/鞋/配饰的颜色款式材质细节（含全身视图可见的）；无服装则 none","identity_anchors":"英文硬锚点：最可辨识的3-5个面部特征，精确可渲染","marks":"可见痣/疤/雀斑，无则 none","multi_view":true/false}' },
    { type: 'image_url', image_url: { url: imageDataUrl } },
  ]);
  if (!j?.identity || j.identity.length < 40) throw new Error('角色身份识别过短，停报');
  return { identity: j.identity + (j.multi_view ? ' (the sheet shows multiple angles of this same one person)' : ''), outfit: j.outfit && j.outfit !== 'none' ? j.outfit : '', anchors: j.identity_anchors || '', marks: j.marks || 'none' };
}

// 目标商品图 → 逐字事实 + 正确用法（不猜功效）。ask 由调用方注入。
export async function readProduct(ask, imageDataUrl) {
  return await ask([
    { type: 'text', text: '这是目标商品图。逐字读出可见文字，不猜测不补全。只输出 JSON {"brand":"品牌","name":"产品名","visible_text":["可见文字原文"],"category":"品类","usage":"该商品的正确使用/佩戴/操作方式（依图可见形态判断）","specs":["规格类原文"],"unclear":["看不清的"]}' },
    { type: 'image_url', image_url: { url: imageDataUrl } },
  ]);
}

// 参考片抽帧 → scene。保留原片场景/光线/机位/节奏，但商品交互适配为【目标商品真实用法】。
export async function buildScene(ask, { frameDataUrls, frameTimes, bounds, product, usageNotes }) {
  const n = bounds.length - 1;
  const content = [{ type: 'text', text: `这是一条带货参考视频按时间顺序抽取的帧（秒：${frameTimes.join(', ')}）。镜头边界在 ${bounds.slice(1, -1).map(x => x.toFixed(2)).join(', ') || '无（单镜到底）'}s，共 ${n} 个镜头。

【目标商品】${JSON.stringify(product)}
${usageNotes ? `【目标商品用途说明（仅文字知识，不是参考图）】${usageNotes}` : ''}

任务：写出复刻该参考片所需的 scene。必须保留参考片的场景/光线/机位/景别/节奏/手势韵律/转场；但**商品交互必须改成目标商品的真实用法**——参考片里的商品与目标商品往往不同类（例如参考片是手持面部仪在脸上滚，目标商品是挂颈按摩仪），照搬原动作会是错误用法。人物性别/外观以目标角色为准，用中性措辞描述动作。

只输出 JSON：
{"environment":"逐段场景/光线/陈设的显式英文描述（含光线方向与冷暖）","camera":"逐段机位/景别/运镜与timing的显式英文描述","gestures":"全程手部与身体动作节奏英文描述，已适配目标商品用法","keep":"须原样保留的背景/陈设/道具/转场清单（不含服装：穿搭锁目标角色图）","actions":[{"shot":1,"action":"该镜具体动作英文描述，已适配目标商品真实用法，含商品状态与持握/佩戴方式"}],"framings":[{"shot":1,"framing":"该镜景别/机位英文描述"}],"transitions":[{"at":0,"type":"动作匹配/视线/完整遮挡/同方向甩镜/J-cut/L-cut/黑场/干净硬切之一","outgoing":"上一镜切前的具体动作阶段","incoming":"下一镜从哪个动作阶段继续，禁止重新起手","continuity":"使用手、道具、视线、身体朝向、机位、构图、光线、商品状态锚点","condition":"肉眼可见且可执行的切点条件","dialogue":"台词在自然停顿处切或完整跨切点，绝不截断音节/音素，保持原生口型同步","audio":"仅声音转场填写，否则空字符串"}],"ref_product":"参考片里原本是什么商品","adaptation":"说明你把哪些原动作改成了目标商品的什么用法"}
actions 与 framings 各 ${n} 条，逐镜对应；transitions 各 ${Math.max(0, n - 1)} 条（单镜到底则为空数组）。` }];
  for (let i = 0; i < frameDataUrls.length; i++) content.push({ type: 'text', text: `t=${frameTimes[i]}s` }, { type: 'image_url', image_url: { url: frameDataUrls[i] } });
  const j = await ask(content);
  if ((j?.actions || []).length < n || (j?.framings || []).length < n) throw new Error(`scene 逐镜数量不足（需各 ${n} 条），停报`);
  return { environment: j.environment, camera: j.camera, gestures: j.gestures, keep: j.keep, actions: j.actions, framings: j.framings, transitions: j.transitions || [], ref_product: j.ref_product, adaptation: j.adaptation };
}

// 商品事实 + 口型预算 → 逐镜台词（目标字数驱动，修「台词含混」的产出步骤）。ask 由调用方注入。
export async function writeScript(ask, { product, budget, language, usageNotes }) {
  const budgetText = budget.map(x => `S${x.shot} 目标${x.targetChars}${x.unit}（该窗原片语音 ${x.refSpeechSpan}s，窗长 ${x.window}s，上限 ${x.ceilingChars}${x.unit}）`).join('；');
  const j = await ask([{ type: 'text', text: `你是带货口播编剧。为下面这件商品写逐镜口播台词。

【商品事实（逐字来自商品图，不得虚构功效/价格/参数）】${JSON.stringify(product)}
${usageNotes ? `【用途说明】${usageNotes}` : ''}
【语言】${language}
【口型预算（必须写到目标字数）】${budgetText}

硬要求：
1. 把卖点转化为用户可感知的利益点——不说参数说体验、口语化、像真人在分享。
2. **每句字数必须落在该镜目标的 ±15% 内，且不超过上限**。目标字数按参考片该窗实测口型语音时长算：写短了视频模型会为对齐原片口型补 ad-lib 填充音、把台词淹没成含混音；写长了念不完。
3. 事实必须与商品图一致（每份用量、粒数、档位数等），不得编造。
4. 台词连续覆盖全部 ${budget.length} 个镜头，同一说话人。
5. 不写字幕提示、不写镜头术语。

只输出 JSON {"sellingPoints":["利益点，非参数罗列"],"lines":[{"shot":1,"text":"台词原文"}]}` }]);
  if (!Array.isArray(j?.lines) || j.lines.length !== budget.length) throw new Error('台词数量与镜头数不符，停报');
  return j;
}

// 本地免费 BGM（禁复用参考片 BGM）。纯本地，无模型。
export function pickBgm(dirs, needSec = 15) {
  const cands = [];
  for (const d of dirs || []) { if (!existsSync(d)) continue; for (const f of readdirSync(d)) if (/^bgm.*\.(wav|mp3|m4a)$/i.test(f)) cands.push(join(d, f)); }
  if (!cands.length) return '';
  let best = cands[0], bestD = Infinity;
  for (const c of cands) { try { const s = Number(sh(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "${c}"`).trim()); const d = Math.abs(s - needSec); if (s >= needSec - 0.5 && d < bestD) { best = c; bestD = d; } } catch { } }
  return best;
}

export { speechBudgetPlan, silenceSpansFromDetect };
