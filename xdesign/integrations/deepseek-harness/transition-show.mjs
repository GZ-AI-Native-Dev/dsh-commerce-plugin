// 转场show：多条短视频 → 元素分析 → 规则编排 → Hyperframes 工程时间轴。
// 纯函数，不读文件、不调模型；素材准备与渲染在 native-engine.mjs 的 show()。
export const SHOW = { width: 720, height: 1280, fps: 30, leadPad: 0.6, tailPad: 1.0, minClipSeconds: 1.6, maxClips: 9, maxCover: 6.5 };
export const SHOW_TRANSITIONS = {
  grow: { lead: 0.4, tail: 0.43, needs: ['out'] },
  panels: { lead: 0.1, tail: 0.74, needs: [] },
  ignite: { lead: 0.4, tail: 0.2, needs: ['out', 'in'] },
  whip: { lead: 0, tail: 0.5, needs: [], fast: true },
  heart: { lead: 0.6, tail: 0.5, needs: [] },
  dots: { lead: 0.2, tail: 0.14, needs: [] },
  slide: { lead: 0.14, tail: 0.14, needs: [] },
};
const STICKER_POOL = ['grow', 'panels', 'ignite', 'slide', 'heart', 'ignite', 'grow', 'dots'];
const PLAIN_POOL = ['slide', 'panels', 'heart', 'dots', 'whip', 'slide', 'panels', 'heart'];
const CLOSING = { zh: '下期见', 'zh-tw': '下期見', en: 'See you next time' };
export const popAt = i => (i === 0 ? 0.2 : 0.9);
const r3 = x => Math.round(x * 1000) / 1000;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s).replace(/[&<>"']/g, ch => ENT[ch]);
export const coverScale = sticker => Math.max(SHOW.width / sticker.w, SHOW.height / sticker.h) * 1.25;
export const tagSize = label => Math.min(40, Math.floor(560 / Math.max(1, [...label].length * 1.1)));
export const bandSize = label => Math.min(96, Math.floor(620 / Math.max(1, [...label].length * 1.11)));

// 归一化入参；不合法直接抛错。
export function showInput(args) {
  const list = args.showVideos;
  if (!Array.isArray(list) || list.length < 2 || list.length > SHOW.maxClips) throw new Error(`showVideos 需要 2–${SHOW.maxClips} 条短视频（本机 .mp4/.mov 路径或 http(s) 链接）`);
  const videos = list.map((item, index) => {
    if (typeof item !== 'string' || !item.trim()) throw new Error(`showVideos 第 ${index + 1} 条不是字符串`);
    const value = item.trim();
    if (/^https?:\/\//i.test(value)) { const u = new URL(value); if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error(`showVideos 第 ${index + 1} 条须为公开 HTTP(S) 链接`); return u.href; }
    if (!/^([A-Za-z]:[\\/]|\/)/.test(value) || !/\.(mp4|mov)$/i.test(value)) throw new Error(`showVideos 第 ${index + 1} 条须为本机绝对路径 .mp4/.mov 或 http(s) 链接`);
    return value;
  });
  const seconds = args.showClipSeconds ?? 4;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 2 || seconds > 10) throw new Error('showClipSeconds 须为 2–10 秒');
  const labels = args.showLabels ?? [];
  if (!Array.isArray(labels) || labels.length > videos.length || labels.some(x => typeof x !== 'string' || x.length > 24)) throw new Error(`showLabels 须为不超过 ${videos.length} 条、每条 ≤24 字的文案`);
  const audio = args.showAudio ?? 'keep';
  if (!['keep', 'mute'].includes(audio)) throw new Error('showAudio 须为 keep 或 mute');
  const cartoons = args.showCartoons ?? [];
  if (!Array.isArray(cartoons) || cartoons.length > videos.length || cartoons.some(x => typeof x !== 'string' || x.length > 2048 || (x.trim() !== '' && !/^https?:\/\//i.test(x.trim()) && !(/^([A-Za-z]:[\\/]|\/)/.test(x.trim()) && /\.(png|jpe?g|webp)$/i.test(x.trim()))))) throw new Error(`showCartoons 须为不超过 ${videos.length} 条的卡通图路径（本机绝对路径 .png/.jpg/.webp 或 http(s) 链接，不替换的条目留空串）`);
  const style = args.showStyle ?? 'transitions';
  if (!['transitions', 'pip'].includes(style)) throw new Error('showStyle 须为 transitions 或 pip');
  return { showVideos: videos, showClipSeconds: seconds, showLabels: labels.map(x => x.trim()).filter(Boolean), showAudio: audio, showIntro: args.showIntro ?? true, showStyle: style, showCartoons: cartoons.map(x => x.trim()) };
}

const closingKey = language => { const value = String(language).toLowerCase(); return /^(zh-tw|zh-hk|zh-hant)/.test(value) ? 'zh-tw' : value.split('-')[0]; };
// clips[i]：{ seconds, padLead, file, label, subject, sky, motion, sticker:{file,x,y,w,h,cx,cy}, shards:{pieces:[{file,x,y,w,h,cx,cy}]} }
export function planShow(clips, { intro = true, language = 'zh-CN' } = {}) {
  const n = clips.length;
  const plan = { width: SHOW.width, height: SHOW.height, fps: SHOW.fps, intro: 0, duration: 0, clips: [], transitions: [], effects: [], closing: '', closingAt: 0 };
  let at = 0;
  clips.forEach((clip, i) => {
    const seconds = r3(clip.seconds);
    plan.clips.push({ index: i, start: at, end: r3(at + seconds), seconds, lead: 0, tail: 0, mediaStart: clip.padLead, window: null, file: clip.file, label: clip.label || '', subject: clip.subject || '', sky: Boolean(clip.sky), motion: clip.motion || 'low', sticker: clip.sticker || null, shards: clip.shards || null, popAt: popAt(i), pop: 0, lift: null, lifted: null, effects: [], audio: null });
    at += seconds;
  });
  const fast = i => ['high', 'medium'].includes(plan.clips[i].motion);
  let previous = '', shatterAt = -1;
  for (let k = 0; k < n - 1; k++) {
    const out = plan.clips[k].sticker ? 'out' : '', both = out && plan.clips[k + 1].sticker;
    const base = out ? STICKER_POOL : PLAIN_POOL;
    let pool = base.slice(k % 4).concat(base.slice(0, k % 4));
    if (!both) pool = pool.filter(type => !SHOW_TRANSITIONS[type].needs.includes('in'));
    if (fast(k) || fast(k + 1)) pool = ['whip', ...pool];
    let type = pool.find(t => (t !== 'grow' || coverScale(plan.clips[k].sticker) <= SHOW.maxCover) && t !== previous) || (out ? 'grow' : 'slide');
    if (shatterAt < 0 && plan.clips[k].shards && ['panels', 'dots', 'slide'].includes(type)) shatterAt = k;
    previous = type;
    const spec = SHOW_TRANSITIONS[type];
    plan.transitions.push({ index: k, type, at: plan.clips[k].end, t0: r3(plan.clips[k].end - spec.lead), t1: r3(plan.clips[k].end + spec.tail), shatter: false });
    plan.clips[k].tail = spec.tail;
    plan.clips[k + 1].lead = spec.lead;
  }
  if (shatterAt >= 0) plan.transitions[shatterAt].shatter = true;
  plan.intro = intro && n >= 2 ? r3(0.2 + Math.max(0, n - 2) * (n > 6 ? 0.36 : 0.45) + 0.28 + 0.12) : 0;
  plan.duration = r3(plan.intro + at + 0.05);
  plan.clips.forEach(clip => {
    const { start, lead, tail } = clip;
    clip.window = { dataStart: r3(plan.intro + start - lead), dataMediaStart: r3(clip.mediaStart - lead), dataDuration: r3(clip.seconds + lead + tail) };
    clip.audio = { at: r3(plan.intro + start), seconds: clip.seconds, media: clip.mediaStart };
    clip.pop = r3(start + clip.popAt);
    if (!clip.sticker) return;
    const { cx, cy, w, h } = clip.sticker, scale = 0.78;
    const half = { w: w * scale / 2, h: h * scale / 2 };
    const lift = { x: clamp((cx > 360 ? 1 : -1) * 70, 30 + half.w - cx, 690 - half.w - cx), y: clamp(cy > 640 ? -200 : 200, 30 + half.h - cy, 1250 - half.h - cy), scale, rotation: cy > 640 ? -4 : 4 };
    clip.lift = { x: r3(lift.x), y: r3(lift.y), scale, rotation: lift.rotation };
    clip.lifted = { cx: r3(cx + lift.x), cy: r3(cy + lift.y), left: r3(cx + lift.x - half.w), top: r3(cy + lift.y - half.h), right: r3(cx + lift.x + half.w) };
  });
  plan.closing = CLOSING[closingKey(language)] || '';
  plan.closingAt = plan.closing && plan.clips.at(-1).seconds >= 2.2 ? r3(plan.clips.at(-1).end - 1.7) : 0;
  if (!plan.closingAt) plan.closing = '';
  plan.clips.forEach((clip, i) => {
    const next = plan.transitions[i], free = (next ? next.t0 : clip.end) - clip.start, P = clip.popAt;
    const add = (type, local) => {
      const entry = { type, at: r3(clip.start + local) };
      // 结束语独占片尾：放不进结束语之前的片内文案省略。
      if (plan.closing && i === n - 1 && ['tag', 'band'].includes(type) && entry.at + 1.5 > plan.closingAt) return;
      clip.effects.push(entry); plan.effects.push({ clip: i, ...entry });
    };
    const fits = (offset, more = 0) => free >= offset + more;
    const variant = i % 4, last = i === n - 1;
    if (clip.sticker) { add('pop', P); if (fits(P + 0.9, 0.5)) add('lift', P + 0.5); }
    if (clip.sticker && variant % 2 === 1 && fits(P + 1.6)) add('wobble', P + 1.0);
    if (clip.label && fits(P + 0.9, 0.4)) add('tag', P + 0.25);
    if (clip.label && variant % 2 === 1 && free >= 3.4) add('band', Math.min(free - 1.6, clip.seconds * 0.55));
    if (clip.sticker && variant % 2 === 0 && fits(P + 2.4) && !(last && plan.closing)) add('eyes', P + 1.6);
    if (clip.sticker && variant === 2 && fits(P + 1.3)) add('echo', P + 0.8);
    if (clip.sticker && variant % 2 === 0 && fits(P + 1.5)) add('redglow', P + 1.1);
    if (clip.sticker && variant === 3 && fits(P + 2.3)) add('arrow', P + 0.6);
    if (clip.sky && free >= 3.3) add('sky', 0.3);
    if (!clip.sticker && variant % 2 === 0 && fits(2.0)) add('eyes', 0.9);
    if (last && clip.seconds >= 2.4) add('push', Math.max(0, clip.seconds - Math.min(2.1, clip.seconds - 1)));
  });
  const tail = plan.clips.at(-1);
  const words = String(language).split('-')[0].toLowerCase();
  plan.arrowText = { zh: '看这里', en: 'Look here' }[words] || '';
  // 未安排上浮动效的贴纸停在原位：后续转场按原位取它的位置。
  for (const clip of plan.clips) if (clip.sticker && !clip.effects.some(e => e.type === 'lift')) {
    clip.lift = null;
    clip.lifted = { cx: clip.sticker.cx, cy: clip.sticker.cy, left: clip.sticker.x, top: clip.sticker.y, right: clip.sticker.x + clip.sticker.w };
  }
  if (plan.closing) {
    const at = plan.closingAt;
    tail.effects.push({ type: 'closing', at });
    plan.effects.push({ clip: n - 1, type: 'closing', at });
    plan.closingAt = at;
  } else plan.closing = '';
  return plan;
}

const GOLD = ['#ffd166', '#fff3b0', '#ff9f1c'];
// 工程文件 = 模板 + 编排表（SHOW）+ 由编排表生成的静态 DOM。
export function renderShowHtml(template, plan) {
  const { clips, transitions } = plan;
  const place = (id, cls, c, inner) => `<div class="${cls}" id="${id}" style="left:${c.sticker.x}px;top:${c.sticker.y}px;width:${c.sticker.w}px;height:${c.sticker.h}px">${inner}</div>`;
  const sticker = c => c.sticker ? place(`stk${c.index}`, 'stk', c, `<img src="${c.sticker.file}" width="${c.sticker.w}" height="${c.sticker.h}" alt="" />`) : '';
  const echoes = c => c.sticker ? [0, 1, 2].map(m => `<img class="stkEcho" id="echo${c.index}_${m}" src="${c.sticker.file}" style="left:${c.sticker.x}px;top:${c.sticker.y}px;width:${c.sticker.w}px;height:${c.sticker.h}px" alt="" />`).join('') : '';
  const shards = c => {
    if (!c.shards || !c.sticker) return '';
    const pieces = c.shards.pieces.map(p => `<img src="${p.file}" width="${p.w}" height="${p.h}" style="left:${r3(p.x - c.sticker.x)}px;top:${r3(p.y - c.sticker.y)}px" data-cx="${r3(p.cx - c.sticker.x)}" data-cy="${r3(p.cy - c.sticker.y)}" alt="" />`).join('');
    return place(`shards${c.index}`, 'shards', c, pieces);
  };
  const shots = clips.slice().reverse().map(c => {
    const out = transitions[c.index], into = transitions[c.index - 1];
    const cls = ['shot', out && ['dots', 'ignite'].includes(out.type) ? 'dots' : '', [out, into].some(t => t && t.type === 'slide') ? 'vblur' : ''].filter(Boolean).join(' ');
    const video = `<video id="v${c.index}" data-start="${c.window.dataStart}" data-media-start="${c.window.dataMediaStart}" data-duration="${c.window.dataDuration}" muted playsinline preload="auto" src="${c.file}"></video>`;
    return `<div class="${cls}" id="s${c.index}"><div class="whip">${video}</div></div>`;
  }).join('\n');
  const panels = transitions.filter(t => t.type === 'panels').map(t => [0, 1, 2].map(m => `<div class="panel" id="panel${t.index}_${m}"><img src="assets/pw_${t.index}_${m}.jpg" alt="" /></div>`).join('')).join('\n');
  const pill = (id, label) => label ? `<div id="${id}" class="tag sticker"><i></i><span style="font-size:${tagSize(label)}px">${esc(label)}</span></div>` : '';
  const tags = clips.map(c => pill(`tag${c.index}`, c.label)).join('');
  const bands = clips.filter(c => c.effects.some(e => e.type === 'band')).map(c => `<div class="band" id="band${c.index}"><div class="bandIn"><span style="font-size:${bandSize(c.label)}px">${esc(c.label)}</span></div></div>`).join('');
  const pages = plan.intro ? [...clips.slice(1), clips[0]].map((c, i) => `<img class="pg${i === clips.length - 1 ? ' plain' : ''}" src="assets/pg_${c.index}.jpg" style="top:${i * 1280}px" alt="" />`).join('\n') : '';
  const bursts = {
    ...Object.fromEntries(clips.filter(c => c.sticker).map(c => [`s${c.index}`, { cx: c.sticker.cx, cy: c.sticker.cy, n: 30, s: 9, colors: GOLD }])),
    panel: { cx: 360, cy: 640, n: 40, s: 10, colors: ['#fff3b0', '#ffd166', '#ffffff'] },
    dots: { cx: 360, cy: 640, n: 70, s: 16, colors: ['#ff8fab', '#ffc2d1', '#ff4d6d', '#fff0f3'] },
    whip: { cx: 360, cy: 640, n: 40, s: 8, colors: GOLD },
    dust: { cx: 360, cy: 640, n: 60, s: 10, colors: ['#ff4d3d', '#c8161d', '#ffd166', '#ff8a5c'] },
    heart: { cx: 360, cy: 640, n: 50, s: 14, colors: ['#ff4d6d', '#c8161d', '#ff8fab', '#ffd166'] },
  };
  for (const marker of ['/*__SHOW__*/', '/*__BURSTS__*/', '<!--__SHOTS__-->', '<!--__STICKERS__-->', '<!--__PANELS__-->', '<!--__ECHOES__-->', '<!--__TAGS__-->', '<!--__INTRO__-->', '__DURATION__']) if (!template.includes(marker)) throw new Error('show-template.html 缺少 ' + marker);
  const sub = (marker, value) => value;
  return template
    .replace('/*__SHOW__*/', () => sub('/*__SHOW__*/', JSON.stringify(plan).replace(/</g, '\\u003c')))
    .replace('/*__BURSTS__*/', () => sub('/*__BURSTS__*/', JSON.stringify(bursts)))
    .replace('<!--__SHOTS__-->', () => sub('<!--__SHOTS__-->', shots))
    .replace('<!--__STICKERS__-->', () => sub('<!--__STICKERS__-->', clips.map(c => sticker(c) + shards(c)).join('\n')))
    .replace('<!--__PANELS__-->', () => sub('<!--__PANELS__-->', panels))
    .replace('<!--__ECHOES__-->', () => sub('<!--__ECHOES__-->', clips.map(echoes).join('\n')))
    .replace('<!--__TAGS__-->', () => sub('<!--__TAGS__-->', tags + bands + pill('closing', plan.closing)))
    .replace('<!--__INTRO__-->', () => sub('<!--__INTRO__-->', plan.intro ? `<div id="intro"><div id="introTrack" style="height:${clips.length * 1280}px">${pages}</div></div>` : ''))
    .replace('__DURATION__', () => sub('__DURATION__', String(plan.duration)));
}

