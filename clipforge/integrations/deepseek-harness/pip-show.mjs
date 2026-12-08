// 画中画编排：把逐条时长与抠图位置排成「甩镜 / 缩成卡片 / 双卡片 / 卡片回全幅 / 多卡叠放 / 网格收尾」的补间表。
// 纯函数，不读文件、不调模型；工程文件由 renderPipHtml 生成，渲染仍走 Hyperframes。
import { SHOW, popAt, tagSize } from './transition-show.mjs';

export const PIP = { finale: 3.4, extra: 4.6, minDropSeconds: 2, minKickSeconds: 2.2, kickFlight: 0.9, burst: 18, ball: 170 };
const BURST_COLORS = ['#ffd166', '#fff3b0', '#e63946', '#ffffff'];
const TEXT = {
  zh: { title: '好物合集', count: n => `${n} 件好物`, closing: '下期见' },
  'zh-tw': { title: '好物合集', count: n => `${n} 件好物`, closing: '下期見' },
  en: { title: 'Top picks', count: n => `${n} picks`, closing: 'See you next time' },
};
const FULL = '0 0 0 0px rgba(255,255,255,0), 0 0px 0px rgba(0,0,0,0)';
const CARD = '0 0 0 10px #ffffff, 0 26px 60px rgba(0,0,0,0.5)';
const GRID = '0 0 0 16px #ffffff, 0 14px 34px rgba(0,0,0,0.5)';
const OUTLINE = 'drop-shadow(0 0 3px #fff) drop-shadow(0 0 3px #fff) drop-shadow(0 0 3px #fff)';
const DIM = 'brightness(0.55) saturate(0.85) blur(5px)';
// 整幅画面 720×1280 的中心是 (360,640)：卡片位姿写成中心、宽度与倾角，再换算成位移与缩放。
const CARD_SPOT = { right: { cx: 505, cy: 330, w: 400, rot: 8 }, left: { cx: 225, cy: 640, w: 400, rot: -7 }, mid: { cx: 515, cy: 640, w: 400, rot: 7 } };
const STACK_SPOTS = [{ cx: 525, cy: 620, w: 380, rot: 8 }, { cx: 215, cy: 300, w: 350, rot: -5 }, { cx: 240, cy: 915, w: 400, rot: -8 }];
const W = SHOW.width, H = SHOW.height;
const r3 = x => Math.round(x * 1000) / 1000;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const num = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? r3(v) : v]));
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s).replace(/[&<>"']/g, ch => ENT[ch]);
const cardPose = p => ({ x: p.cx - W / 2, y: p.cy - H / 2, scale: p.w / W, rotation: p.rot });
const stickerPose = (st, cx, cy, k, rot) => ({ x: cx - st.cx, y: cy - st.cy, scale: k, rotation: rot });
const textOf = language => TEXT[/^(zh-tw|zh-hk|zh-hant)/i.test(String(language)) ? 'zh-tw' : String(language).split('-')[0].toLowerCase()] || TEXT.zh;

// clips[i]：{ seconds, padLead, file, label, sticker:{file,x,y,w,h,cx,cy}|null, mediaLength }
export function planPip(clips, { language = 'zh-CN' } = {}) {
  const n = clips.length, last = n - 1;
  const T = [];
  const set = (s, t, v) => T.push({ k: 'set', s, t: r3(t), v: num(v) });
  const to = (s, t, v, d, e) => T.push({ k: 'to', s, t: r3(t), v: num(v), d: r3(d), e });
  const fromTo = (s, t, f, v, d, e) => T.push({ k: 'fromTo', s, t: r3(t), f: num(f), v: num(v), d: r3(d), e });
  const start = [], seconds = [];
  clips.forEach((c, i) => { seconds.push(r3(c.seconds)); start.push(i ? r3(start[i - 1] + seconds[i - 1]) : 0); });
  const end = i => r3(start[i] + seconds[i]);

  const kinds = Array(n).fill('solo');
  kinds[last] = 'stack';
  const cuts = [];
  for (let k = 0; k < last; k++) {
    const cyc = k % 4;
    // 甩镜 → 踢飞（出场条有贴纸）或缩卡 → 双卡片 → 甩镜或踢飞；末条之前一律甩镜进场。
    const kickable = Boolean(clips[k].sticker) && seconds[k] >= PIP.minKickSeconds;
    let type = kinds[k] === 'under' ? 'expand' : k === last - 1 ? 'whip' : cyc === 0 || cyc === 3 ? 'whip' : cyc === 1 ? (kickable ? 'kick' : 'card') : cyc === 2 && k + 2 < last ? 'dual' : 'card';
    if (type === 'dual') { kinds[k + 1] = 'under'; kinds[k + 2] = 'expand'; }
    cuts.push(type);
  }
  const lead = i => Math.min(1.5, Math.max(0.6, 0.4 * seconds[i - 1]));
  const hold = j => clamp(0.55 * seconds[j], 1.0, 1.6);
  const exitAt = k => start[k + 1] + hold(k + 1);
  const appear = i => (kinds[i] === 'expand' ? r3(start[i] - lead(i)) : i ? start[i] : 0);
  const hide = i => (kinds[i] === 'stack' ? end(last) + PIP.finale : cuts[i] === 'card' || cuts[i] === 'dual' ? r3(exitAt(i) + 0.31) : r3(start[i + 1] + (cuts[i] === 'expand' ? 0.5 : cuts[i] === 'kick' ? 0.01 : 0.38)));
  const media0 = i => (kinds[i] === 'expand' ? Math.max(0, clips[i].padLead - lead(i)) : clips[i].padLead);
  const mediaAt = (i, t) => r3(media0(i) + t - appear(i));
  const length = i => clips[i].mediaLength ?? clips[i].padLead + clips[i].seconds + SHOW.tailPad;
  const windowOf = (i, a, b, m0) => ({ dataStart: r3(a), dataMediaStart: r3(m0), dataDuration: r3(clamp(b - a, 0.1, length(i) - m0)) });

  const plan = { style: 'pip', width: W, height: H, fps: SHOW.fps, intro: 0, duration: 0, language: String(language), clips: [], cuts: [], cards: [], kicks: [], finale: null, tweens: T };
  const base = i => '#s' + i;
  const liftOf = st => {
    const scale = Math.min(0.78, 432 / st.w, 700 / st.h);
    const x = clamp(st.cx + (st.cx > 360 ? -70 : 70), 30 + st.w * scale / 2, 690 - st.w * scale / 2);
    const y = clamp(st.cy + (st.cy > 640 ? -200 : 200), 30 + st.h * scale / 2, 1250 - st.h * scale / 2);
    return { x: r3(x), y: r3(y), scale: r3(scale), rotation: st.cy > 640 ? -4 : 4 };
  };
  const ride = (i, spot, t, ease) => {
    const st = clips[i].sticker;
    to(`#k${i}`, t, stickerPose(st, spot.cx, spot.cy, Math.min(1, 260 / st.w, 380 / st.h), spot.rot), 0.45, ease);
  };

  clips.forEach((c, i) => {
    const kind = kinds[i];
    const window = kind === 'expand' ? windowOf(i, appear(i), hide(i), media0(i)) : kind === 'under' ? windowOf(i, start[i], r3(start[i + 1] + 0.5), c.padLead) : windowOf(i, appear(i), hide(i), c.padLead);
    plan.clips.push({ index: i, kind, start: start[i], end: end(i), seconds: seconds[i], file: c.file, label: c.label || '', subject: c.subject || '', sticker: c.sticker || null, cartoon: c.cartoon || null, window, z: 10 + (last - i) * 2, audio: { at: start[i], seconds: seconds[i], media: mediaAt(i, start[i]) } });
    set(base(i), appear(i), { opacity: 1 });
    if (kind === 'stack') {
      to(base(i), start[i], { scale: 1.06 }, seconds[i], 'sine.inOut');
      to(base(i), start[i], { filter: DIM }, 0.4);
    }
  });

  cuts.forEach((type, k) => {
    plan.cuts.push({ index: k, type, at: start[k + 1] });
    if (type === 'expand') return;
    if (type === 'kick') {
      // 贴纸当球：收到画面下方，起脚后沿弧线飞过切点，砸在下一条贴纸的位置炸开碎片。
      const st = clips[k].sticker, sel = `#k${k}`, ball = Math.min(0.34, PIP.ball / st.w, PIP.ball / st.h);
      const from = { cx: clamp(st.cx + (st.cx > 360 ? -70 : 70), 120, 600), cy: 1120 };
      const next = clips[k + 1].sticker;
      const goal = { cx: next ? clamp(next.cx, 150, 570) : k % 2 ? 200 : 520, cy: next ? clamp(next.cy, 300, 980) : 560 };
      const kick = start[k + 1] - 0.35, fly = kick + 0.25, land = start[k + 1] + PIP.kickFlight, apex = Math.min(from.cy, goal.cy) - 420;
      plan.kicks.push({ index: k, from, to, at: land, land });
      set(base(k + 1), start[k + 1], { opacity: 1 });
      set(base(k), start[k + 1], { opacity: 0 });
      to(sel, kick, stickerPose(st, from.cx, from.cy, ball, -20), 0.25, 'power2.in');
      to(sel, fly, { x: goal.cx - st.cx }, PIP.kickFlight + 0.1, 'power1.inOut');
      to(sel, fly, { y: apex - st.cy }, 0.5, 'power2.out');
      to(sel, fly + 0.5, { y: goal.cy - st.cy }, 0.5, 'power2.in');
      to(sel, fly, { rotation: 720 }, PIP.kickFlight + 0.1, 'none');
      to(sel, land, { scale: ball * 1.4 }, 0.07, 'power2.out');
      to(sel, land + 0.07, { scale: 0, opacity: 0 }, 0.1, 'power2.in');
      let seed = 7 + k;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let m = 0; m < PIP.burst; m++) {
        const ang = rnd() * Math.PI * 2, dist = 120 + rnd() * 320;
        fromTo(`#b${k}_${m}`, land, { x: r3(goal.cx + (rnd() - 0.5) * 40), y: r3(goal.cy + (rnd() - 0.5) * 40), opacity: 1, scale: 1, rotation: 0 }, { x: r3(goal.cx + Math.cos(ang) * dist), y: r3(goal.cy + Math.sin(ang) * dist * 0.8 + 160), rotation: r3((rnd() - 0.5) * 720), scale: 0.3, opacity: 0 }, 0.4 + rnd() * 0.25, 'power2.out');
      }
      to(base(k + 1), land, { filter: 'brightness(1.3)' }, 0.08, 'power2.out');
      to(base(k + 1), land + 0.08, { filter: 'brightness(1)' }, 0.2, 'power2.in');
      to(base(k + 1), land, { x: 12 }, 0.05, 'power1.out');
      to(base(k + 1), land + 0.05, { x: -7 }, 0.05, 'power1.inOut');
      to(base(k + 1), land + 0.1, { x: 0 }, 0.12, 'power2.out');
      return;
    }
    if (type === 'whip') {
      const sgn = k % 2 ? -1 : 1, t = start[k + 1], out = base(k), into = base(k + 1);
      to(out, t, { x: 760 * sgn, opacity: 0 }, 0.36, 'power3.in');
      set(out, t + 0.37, { opacity: 0 });
      set(into, t, { x: -760 * sgn, opacity: 1 });
      to(into, t + 0.02, { x: 0 }, 0.42, 'power3.out');
      to('#hblurBlur', t, { attr: { stdDeviation: '70 0' } }, 0.2, 'power2.in');
      to('#hblurBlur', t + 0.2, { attr: { stdDeviation: '0 0' } }, 0.4, 'power2.out');
      return;
    }
    const t = start[k + 1], E = exitAt(k), spot = CARD_SPOT[type === 'dual' ? 'left' : 'right'], dir = type === 'dual' ? -1 : 1;
    set(base(k + 1), t, { opacity: 1 });
    to(base(k), t, { ...cardPose(spot), boxShadow: CARD, borderRadius: 28 }, 0.45, 'back.out(1.3)');
    to(base(k), E, { x: spot.cx - W / 2 + 700 * dir, y: spot.cy - H / 2 - 60, rotation: spot.rot + 18 * dir, opacity: 0 }, 0.3, 'power2.in');
    set(base(k), E + 0.31, { opacity: 0 });
    if (clips[k].sticker) {
      const st = clips[k].sticker;
      ride(k, spot, t, 'back.out(1.3)');
      to(`#k${k}`, E, { ...stickerPose(st, spot.cx + 300 * dir, spot.cy - 80), scale: 0.3, rotation: spot.rot + 30 * dir, opacity: 0 }, 0.3, 'power2.in');
    }
    if (type === 'dual') {
      const j = k + 2, C = appear(j), mid = CARD_SPOT.mid, pose = cardPose(mid);
      set(base(j), C, { opacity: 1, x: pose.x + 520, y: pose.y, scale: pose.scale * 0.6, rotation: mid.rot * 2, boxShadow: CARD, borderRadius: 28 });
      to(base(j), C, pose, 0.5, 'back.out(1.5)');
      to(base(j), start[j], { x: 0, y: 0, scale: 1, rotation: 0, boxShadow: FULL, borderRadius: 0 }, 0.5, 'power3.inOut');
      set(base(k + 1), start[j] + 0.5, { opacity: 0 });
    }
  });

  // 卡通替换图：盖在主体上并沿跟随轨迹移动。
  clips.forEach((c, i) => {
    if (!c.cartoon || !c.cartoon.track.length) return;
    const k = c.cartoon, sel = `#c${i}`, at = p => r3(appear(i) + p.t - media0(i));
    const last0 = kinds[i] === 'stack', until = last0 ? F0 - 0.25 : start[i + 1] - 0.15;
    const shown = k.track.filter(p => at(p) <= until);
    const pose = p => ({ x: p.cx - k.w / 2, y: p.cy - k.h / 2, scale: Math.max(p.w / k.w, p.h / k.h) });
    if (!shown.length) return;
    set(sel, at(shown[0]), { opacity: 1, ...pose(shown[0]), scale: 0, rotation: -12, filter: OUTLINE });
    to(sel, at(shown[0]), { scale: pose(shown[0]).scale * 1.12, rotation: 3 }, 0.3, 'back.out(2.2)');
    to(sel, at(shown[0]) + 0.3, { scale: pose(shown[0]).scale, rotation: 0 }, 0.15, 'power2.out');
    for (let j = 1; j < shown.length; j++) to(sel, at(shown[j]), pose(shown[j]), r3(at(shown[j]) - at(shown[j - 1])), 'none');
    if (last0) to(sel, until, { scale: 0, opacity: 0, rotation: 30 }, 0.25, 'power2.in');
    else to(sel, until, { opacity: 0 }, 0.15, 'power1.in');
  });

  const text = textOf(language);
  const tag = (sel, t, y, life) => {
    set(sel, t, { opacity: 1, xPercent: -50, x: 0, y, scale: 0, rotation: -8 });
    to(sel, t, { scale: 1.12, rotation: 3 }, 0.32, 'back.out(2.6)');
    to(sel, t + 0.32, { scale: 1, rotation: 0 }, 0.2, 'power2.out');
    if (life > 0) to(sel, t + life, { y: y - 50, opacity: 0 }, 0.28, 'power2.in');
  };
  tag('#title', 0.25, 130, Math.min(seconds[0] - 0.2, 1.3));

  const F0 = end(last), F = PIP.finale;
  const prev = Array.from({ length: last }, (_, j) => j);
  const dropClip = prev.find(j => clips[j].sticker && kinds[j] === 'under') ?? -1;
  const rank = { under: 0, solo: 1, expand: 2 };
  const stack = prev.filter(j => j !== dropClip).sort((a, b) => rank[kinds[a]] - rank[kinds[b]] || a - b).slice(0, 3);
  clips.forEach((c, i) => {
    const kind = kinds[i], last0 = kind === 'stack';
    const until = last0 ? F0 : hide(i) - (cuts[i] === 'kick' ? 0.35 : 0);
    const pop = appear(i) + popAt(i) + (i === 0 ? 0.25 : 0);
    if (c.label) tag(`#t${i}`, start[i] + 0.1, last0 && stack.length > 2 ? 110 : 1130, Math.max(0, until - start[i] - 0.5));
    if (!c.sticker) return;
    const st = c.sticker, sel = `#k${i}`, lift = liftOf(st), L = { cx: st.cx + lift.x, cy: st.cy + lift.y };
    if (kind === 'expand') {
      const t = start[i] + 0.5;
      fromTo(sel, t, { x: r3(L.cx - st.cx + 60), y: r3(L.cy - st.cy + 40), scale: lift.scale * 1.5, rotation: 0, opacity: 0, filter: OUTLINE }, { opacity: 1, scale: lift.scale * 1.12, rotation: 2 }, 0.26, 'power2.out');
      to(sel, t + 0.1, { ...stickerPose(st, L.cx, L.cy, lift.scale, lift.rotation) }, 0.4, 'back.out(1.5)');
    } else {
      set(sel, pop, { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, filter: OUTLINE });
      fromTo(sel, pop, { scale: 1.16 }, { scale: 1 }, 0.3, 'back.out(2.2)');
      if (pop + 0.9 <= until) to(sel, pop + 0.5, stickerPose(st, L.cx, L.cy, lift.scale, lift.rotation), 0.4, 'back.out(1.6)');
    }
    if (last0) { to(sel, F0 - 0.25, { ...stickerPose(st, L.cx, L.cy, 0), rotation: -40, opacity: 0 }, 0.25, 'power2.in'); return; }
    const t = start[i + 1];
    if (cuts[i] === 'whip') {
      const k = i % 2 ? 575 : 150, rot = i % 2 ? 8 : -8;
      to(sel, t, stickerPose(st, k, 215, Math.min(0.4, 230 / st.w, 300 / st.h), rot), 0.45, 'back.out(1.4)');
      to(sel, t + Math.min(1.3, Math.max(0.9, 0.45 * seconds[i + 1])), { ...stickerPose(st, i % 2 ? 700 : 60, -170), scale: 0.3, rotation: -rot * 3, opacity: 0 }, 0.3, 'power2.in');
    }
  });

  stack.forEach((c, m) => {
    const at = r3(start[last] + 0.1 + 0.3 * m), out = r3(F0 - 0.35), spot = STACK_SPOTS[m], pose = cardPose(spot), side = m ? -1 : 1;
    const id = `x${last}_${m}`;
    plan.cards.push({ id, clip: c, z: 70 + m, window: windowOf(c, at, out, clamp(clips[c].padLead + 0.3 + 0.9 * m, clips[c].padLead, length(c) - (out - at))) });
    set('#' + id, at, { opacity: 1, x: pose.x + 520 * side, y: pose.y, scale: pose.scale * 0.6, rotation: spot.rot * 2, boxShadow: CARD, borderRadius: 28 });
    to('#' + id, at, pose, 0.5, 'back.out(1.5)');
    to('#' + id, out, { x: pose.x + 700 * side, y: pose.y - (m ? 300 : 100), rotation: spot.rot + 18 * side, opacity: 0 }, 0.3, 'power2.in');
  });
  if (dropClip >= 0 && seconds[last] >= PIP.minDropSeconds) {
    const st = clips[dropClip].sticker, sel = `#k${dropClip}`, D = start[last] + 1.0;
    set(sel, D, { opacity: 0, x: 0, y: 0, scale: 1.6, rotation: 0, filter: OUTLINE });
    to(sel, D, { opacity: 1, scale: 1 }, 0.26, 'power2.out');
    to(sel, D + 0.1, stickerPose(st, 565, 180, Math.min(1.5, 297 / st.w, 287 / st.h), 8), 0.4, 'back.out(1.5)');
    to(sel, F0 - 0.3, { ...stickerPose(st, 1000, -200), opacity: 0 }, 0.3, 'power2.in');
  }

  const cols = n > 3 ? 3 : n, rows = Math.ceil(n / cols), gap = 24;
  const ch = Math.min(373, (710 - gap * (rows - 1)) / rows), cw = ch * W / H;
  const stepX = Math.min(cw + gap, 680 / cols), x0 = (W - stepX * cols + gap) / 2 + stepX / 2;
  const grid = Array.from({ length: n }, (_, i) => {
    const col = i % cols, row = Math.floor(i / cols), rot = (col + row) % 2 ? 4 : -4;
    const at = r3(F0 + 0.1 * i), pose = cardPose({ cx: r3(x0 + col * stepX), cy: r3(300 + ch / 2 + row * (ch + gap)), w: cw, rot });
    const media = clamp(clips[i].padLead + seconds[i] + (i % 3) * 0.4, clips[i].padLead, Math.max(clips[i].padLead, length(i) - (F - 0.1 * i)));
    return { id: `g${i}`, clip: i, z: 80 + i, pose, rot, window: { dataStart: at, dataMediaStart: r3(media), dataDuration: r3(F - 0.1 * i) } };
  });
  plan.duration = r3(F0 + F);
  plan.finale = { at: F0, duration: F, cols, rows, title: text.count(n), closing: text.closing, closingAt: r3(plan.duration - 1.7), cards: grid };
  grid.forEach(g => {
    const sel = '#' + g.id;
    set(sel, g.window.dataStart, { opacity: 1, x: g.pose.x, y: r3(g.pose.y + 220), scale: 0, rotation: g.rot * 3, boxShadow: GRID, borderRadius: 24 });
    to(sel, g.window.dataStart, g.pose, 0.42, 'back.out(1.8)');
  });
  tag('#ftitle', F0 + 0.8, 130, 0);
  tag('#closing', plan.finale.closingAt, 1110, 0);
  return plan;
}

export function renderPipHtml(template, plan) {
  const video = (id, clip, window, z) => `<div class="shot" id="${id}" style="z-index:${z}"><div class="whip"><video id="v${id}" data-start="${window.dataStart}" data-media-start="${window.dataMediaStart}" data-duration="${window.dataDuration}" muted playsinline preload="auto" src="${clip.file}"></video></div></div>`;
  const shots = plan.clips.map(c => video(`s${c.index}`, plan.clips[c.index], c.window, c.z)).join('\n');
  const cards = plan.cards.map(x => video(x.id, plan.clips[x.clip], x.window, x.z)).join('\n') + plan.finale.cards.map(g => video(g.id, plan.clips[g.clip], g.window, g.z)).join('\n');
  const stickers = plan.clips.filter(c => c.cartoon).map(c => `<div class="stk" id="c${c.index}" style="left:0;top:0;width:${c.cartoon.w}px;height:${c.cartoon.h}px"><img src="${c.cartoon.file}" width="${c.cartoon.w}" height="${c.cartoon.h}" alt="" /></div>`).join('\n') + plan.clips.filter(c => c.sticker).map(c => `<div class="stk" id="k${c.index}" style="left:${c.sticker.x}px;top:${c.sticker.y}px;width:${c.sticker.w}px;height:${c.sticker.h}px"><img src="${c.sticker.file}" width="${c.sticker.w}" height="${c.sticker.h}" alt="" /></div>`).join('\n');
  const bursts = plan.kicks.map(x => Array.from({ length: PIP.burst }, (_, m) => `<div class="pc" id="b${x.index}_${m}" style="background:${BURST_COLORS[m % BURST_COLORS.length]}"></div>`).join('')).join('');
  const pill = (id, label) => label ? `<div class="tag" id="${id}"><i></i><span style="font-size:${tagSize(label)}px">${esc(label)}</span></div>` : '';
  const tags = pill('title', textOf(plan.language).title) + plan.clips.map(c => pill(`t${c.index}`, c.label)).join('') + pill('ftitle', plan.finale.title) + pill('closing', plan.finale.closing);
  for (const marker of ['/*__PIP__*/', '<!--__SHOTS__-->', '<!--__CARDS__-->', '<!--__STICKERS__-->', '<!--__TAGS__-->', '__DURATION__']) if (!template.includes(marker)) throw new Error('show-pip-template.html 缺少 ' + marker);
  const sub = (marker, value) => value;
  return template
    .replace('/*__PIP__*/', () => sub('/*__PIP__*/', JSON.stringify(plan.tweens).replace(/</g, '\\u003c')))
    .replace('<!--__SHOTS__-->', () => sub('<!--__SHOTS__-->', shots))
    .replace('<!--__CARDS__-->', () => sub('<!--__CARDS__-->', cards))
    .replace('<!--__STICKERS__-->', () => sub('<!--__STICKERS__-->', stickers + bursts))
    .replace('<!--__TAGS__-->', () => sub('<!--__TAGS__-->', tags))
    .replace('__DURATION__', () => sub('__DURATION__', String(plan.duration)));
}
