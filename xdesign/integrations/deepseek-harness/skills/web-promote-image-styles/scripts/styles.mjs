#!/usr/bin/env node
// web promote 宣传图风格库：选卡、组合 ≤200 字提示词，并调用物理逻辑预检。
// 用法:
//   node styles.mjs list [--group typographic] [--tag grid] [--q 关键词] [--json]
//   node styles.mjs show <id|alias>
//   node styles.mjs pick --count 4 [--seed 42] [--exclude id1,id2] [--json]
//   node styles.mjs compose <id|alias> --headline "..." [--subject "..."] [--device desktop-web|remote-phone-control|mobile-app]
//        [--orientation front|angled] [--source screenshot|original] [--max-chars 200]
//        [--out prompt.txt] [--brief-out brief.json] [--negative-out negative.txt] [--json]
//   node styles.mjs check
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  checkWebPromoteImagePrompt,
  DEVICES,
  ORIENTATIONS,
  SOURCES,
  DEFAULT_MAX_CHARS,
} from '../../web-promote-image-physics/preflight.mjs';

const LIBRARY_PATH = new URL('../references/styles.json', import.meta.url);

export const LIBRARY = JSON.parse(readFileSync(LIBRARY_PATH, 'utf8'));
export const GROUPS = LIBRARY.groups;
export const STYLES = LIBRARY.styles;
export const BASE_NEGATIVE = '界面拉伸, 屏幕歪斜, 物体漂浮, 多余设备, 过曝, 文字乱码';

const byId = new Map();
for (const style of STYLES) {
  byId.set(style.id, style);
  for (const alias of style.aliases || []) byId.set(alias, style);
}

export function resolveStyle(idOrAlias) {
  const key = String(idOrAlias ?? '').trim();
  return key ? byId.get(key) || null : null;
}

export function listStyles({ group = '', tag = '', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return STYLES.filter((style) => {
    if (group && style.group !== group) return false;
    if (tag && !style.tags.includes(tag)) return false;
    if (!q) return true;
    const haystack = [style.id, style.name, style.zh, style.summary, style.group, ...style.tags, ...style.fits]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function hashSeed(seed) {
  const text = String(seed ?? '');
  if (/^\d+$/.test(text)) return Number(text) >>> 0;
  let hash = 2166136261;
  for (const ch of text) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, rng) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickStyles({ count = 1, seed = '', exclude = [] } = {}) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const excluded = new Set(exclude.map((id) => resolveStyle(id)?.id || String(id)));
  const pool = STYLES.filter((style) => !excluded.has(style.id));
  const rng = mulberry32(hashSeed(seed));
  const buckets = new Map();
  for (const style of pool) {
    if (!buckets.has(style.group)) buckets.set(style.group, []);
    buckets.get(style.group).push(style);
  }
  const groupOrder = shuffle([...buckets.keys()], rng);
  for (const group of groupOrder) buckets.set(group, shuffle(buckets.get(group), rng));
  const picked = [];
  for (let depth = 0; picked.length < total; depth += 1) {
    let added = false;
    for (const group of groupOrder) {
      const item = buckets.get(group)[depth];
      if (!item) continue;
      picked.push(item);
      added = true;
      if (picked.length >= total) break;
    }
    if (!added) break;
  }
  return picked;
}

function devicePhrase(device, orientation) {
  const front = orientation !== 'angled';
  if (device === 'desktop-web') return front ? '桌面上的正面显示器' : '桌面上的显示器';
  if (device === 'mobile-app') return front ? '桌面上的竖直正面手机' : '桌面上的竖直手机';
  if (device === 'remote-phone-control') {
    return front
      ? '桌面上正面显示器与前方支架上的正面手机，同一平面'
      : '桌面上的显示器与前方支架上的手机，同一平面';
  }
  return front ? '桌面上的正面设备' : '桌面上的设备';
}

export function composeWebPromotePrompt({
  style: styleInput,
  subject = '',
  headline = '',
  device = 'desktop-web',
  orientation = 'front',
  source = 'screenshot',
  maxChars = DEFAULT_MAX_CHARS,
} = {}) {
  const style = typeof styleInput === 'object' && styleInput ? styleInput : resolveStyle(styleInput);
  if (!style) throw new Error(`未知风格：${styleInput}；可用 styles.mjs list 查看`);
  const resolvedDevice = String(device || 'desktop-web');
  const resolvedOrientation = String(orientation || 'front');
  const resolvedSource = String(source || 'screenshot');
  const subjectText = String(subject ?? '').trim();
  const headlineText = String(headline ?? '').trim();
  const sourceClause = resolvedSource === 'screenshot'
    ? '[Image 1] 按原始比例等比铺满屏幕'
    : '界面按原始比例等比铺满屏幕';
  const extras = [];
  if (subjectText) extras.push(`主体为${subjectText}`);
  if (headlineText) extras.push(`标题「${headlineText}」`);
  const tail = extras.length ? `；${extras.join('；')}` : '';
  const geometry = resolvedOrientation === 'angled'
    ? `斜放${devicePhrase(resolvedDevice, resolvedOrientation)}，屏幕、边框与界面共用同一透视，${sourceClause}，接触阴影`
    : `正面平视，${devicePhrase(resolvedDevice, resolvedOrientation)}，屏幕四边水平垂直，${sourceClause}，接触阴影`;
  const prompt = `${style.promptStyle}。${geometry}${tail}。`;
  const negativeParts = [
    ...String(style.negative || '').split(/[,，]\s*/).map((x) => x.trim()).filter(Boolean),
    ...BASE_NEGATIVE.split(/[,，]\s*/).map((x) => x.trim()).filter(Boolean),
  ];
  const negative = [...new Set(negativeParts)].join(', ');
  const brief = {
    styleRef: style.id,
    styleName: style.zh,
    styleNotes: style.promptStyle,
    palette: style.palette.map((color) => `${color.name} ${color.hex}`),
    tags: style.tags,
    deviceContext: resolvedDevice,
    source: resolvedSource,
    ...(subjectText ? { subject: subjectText } : {}),
    ...(headlineText ? { headline: headlineText } : {}),
  };
  const preflight = checkWebPromoteImagePrompt({
    prompt,
    negative,
    device: resolvedDevice,
    orientation: resolvedOrientation,
    source: resolvedSource,
    brief,
    maxChars,
  });
  return {
    ok: preflight.ok,
    style: { id: style.id, name: style.name, zh: style.zh, group: style.group },
    prompt,
    negative,
    brief,
    preflight,
    stats: preflight.stats,
  };
}

export function validateLibrary(library = LIBRARY) {
  const errors = [];
  const add = (message) => errors.push(message);
  const hex = /^#[0-9A-Fa-f]{6}$/;
  if (!library || typeof library !== 'object') {
    add('风格库不是对象');
    return { ok: false, errors, stats: { groups: 0, styles: 0 } };
  }
  if (library.version !== 1) add(`version 须为 1，实得 ${library.version}`);
  if (!Array.isArray(library.groups) || !library.groups.length) add('groups 不能为空');
  if (!Array.isArray(library.styles) || library.styles.length < 20) add('styles 至少需要 20 张风格卡');
  const groupIds = new Set();
  for (const [i, group] of (library.groups || []).entries()) {
    if (!group?.id || typeof group.id !== 'string') add(`groups[${i}].id 缺失`);
    else if (groupIds.has(group.id)) add(`groups[${i}].id 重复：${group.id}`);
    else groupIds.add(group.id);
    if (!group?.zh) add(`groups[${i}].zh 缺失`);
  }
  const ids = new Map();
  const prompts = new Map();
  const usedGroups = new Set();
  for (const [i, style] of (library.styles || []).entries()) {
    const at = style?.id || `styles[${i}]`;
    if (!style || typeof style !== 'object') { add(`${at} 不是对象`); continue; }
    if (!/^[a-z0-9-]+$/.test(style.id || '')) add(`${at}.id 须为小写连字符`);
    if (!style.name) add(`${at}.name 缺失`);
    if (!style.zh) add(`${at}.zh 缺失`);
    if (!style.group || !groupIds.has(style.group)) add(`${at}.group 未在 groups 中定义`);
    else usedGroups.add(style.group);
    if (!style.summary) add(`${at}.summary 缺失`);
    if (!style.typeStyle) add(`${at}.typeStyle 缺失`);
    if (!style.layout) add(`${at}.layout 缺失`);
    if (!style.promptStyle || typeof style.promptStyle !== 'string') add(`${at}.promptStyle 缺失`);
    else {
      if (style.promptStyle.length > 60) add(`${at}.promptStyle ${style.promptStyle.length} 字，超过 60 字上限`);
      if (prompts.has(style.promptStyle)) add(`${at}.promptStyle 与 ${prompts.get(style.promptStyle)} 重复`);
      prompts.set(style.promptStyle, at);
    }
    if (!style.negative) add(`${at}.negative 缺失`);
    for (const field of ['tags', 'mood', 'elements', 'fits', 'avoid']) {
      if (!Array.isArray(style[field]) || !style[field].length) add(`${at}.${field} 不能为空`);
      else if (style[field].some((x) => typeof x !== 'string' || !x.trim())) add(`${at}.${field} 含空值`);
    }
    if (!Array.isArray(style.palette) || style.palette.length < 3) add(`${at}.palette 至少 3 色`);
    else {
      for (const [ci, color] of style.palette.entries()) {
        if (!color?.name || !color?.role || !hex.test(color.hex || '')) add(`${at}.palette[${ci}] 需含 name/role/#RRGGBB`);
      }
    }
    if (!Array.isArray(style.aliases)) add(`${at}.aliases 须为数组`);
    const allNames = [style.id, ...(Array.isArray(style.aliases) ? style.aliases : [])];
    for (const name of allNames) {
      if (!name) continue;
      if (ids.has(name)) add(`风格标识重复：${name}（${ids.get(name)} 与 ${at}）`);
      else ids.set(name, at);
    }
  }
  for (const group of groupIds) if (!usedGroups.has(group)) add(`分组 ${group} 没有风格卡`);
  if (!errors.length) {
    for (const style of library.styles) {
      try {
        const result = composeWebPromotePrompt({
          style,
          subject: '产品界面',
          headline: 'ALL YOUR CREATION.',
          device: 'desktop-web',
          orientation: 'front',
          source: 'screenshot',
        });
        if (!result.ok) {
          add(`${style.id} 示例提示词预检失败：${result.preflight.errors.map((e) => `${e.code}:${e.message}`).join('；')}`);
        }
      } catch (error) {
        add(`${style.id} 示例组合失败：${error.message}`);
      }
    }
  }
  return {
    ok: errors.length === 0,
    errors,
    stats: { groups: groupIds.size, styles: library.styles?.length || 0 },
  };
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--json') args.json = true;
    else if (key.startsWith('--')) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) throw new Error(`参数 ${key} 缺值`);
      args[key.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = next;
      i += 1;
    } else args._.push(key);
  }
  return args;
}

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    fail(String(error.message || error), 2);
  }
  const command = args._[0];
  if (!command) fail('usage: node styles.mjs list | show <id> | pick | compose <id> | check', 2);

  if (command === 'list') {
    const styles = listStyles({ group: args.group || '', tag: args.tag || '', query: args.q || '' });
    if (args.json) console.log(JSON.stringify(styles, null, 2));
    else {
      for (const style of styles) {
        console.log(`${style.id.padEnd(30)} ${style.group.padEnd(15)} ${style.zh} / ${style.name} — ${style.summary}`);
      }
      console.error(`共 ${styles.length} 张风格卡`);
    }
    process.exit(0);
  }

  if (command === 'show') {
    const style = resolveStyle(args._[1]);
    if (!style) fail(`未知风格 "${args._[1] || ''}"；可用 styles.mjs list 查看`, args._[1] ? 1 : 2);
    console.log(JSON.stringify(style, null, 2));
    process.exit(0);
  }

  if (command === 'pick') {
    const count = args.count !== undefined ? Number(args.count) : 4;
    if (!Number.isInteger(count) || count <= 0) fail('--count 须为正整数', 2);
    const exclude = args.exclude ? String(args.exclude).split(/[,，]\s*/).filter(Boolean) : [];
    const picked = pickStyles({ count, seed: args.seed ?? '', exclude });
    if (args.json) console.log(JSON.stringify(picked, null, 2));
    else {
      for (const style of picked) {
        console.log(`${style.id.padEnd(30)} ${style.group.padEnd(15)} ${style.zh} — ${style.summary}`);
      }
    }
    process.exit(0);
  }

  if (command === 'compose') {
    const styleId = args._[1] || args.style;
    if (!styleId) fail('usage: node styles.mjs compose <id|alias> --headline "..." [--subject "..."]', 2);
    let result;
    try {
      result = composeWebPromotePrompt({
        style: styleId,
        subject: args.subject || '',
        headline: args.headline || '',
        device: args.device || 'desktop-web',
        orientation: args.orientation || 'front',
        source: args.source || 'screenshot',
        maxChars: args.maxChars !== undefined ? Number(args.maxChars) : DEFAULT_MAX_CHARS,
      });
    } catch (error) {
      fail(String(error.message || error), 1);
    }
    if (result.ok) {
      if (args.out) writeFileSync(resolve(args.out), `${result.prompt}\n`);
      if (args.briefOut) writeFileSync(resolve(args.briefOut), JSON.stringify(result.brief, null, 2) + '\n');
      if (args.negativeOut) writeFileSync(resolve(args.negativeOut), `${result.negative}\n`);
    }
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else {
      const { chars, maxChars, device, orientation: dir, source } = result.stats;
      console.log(`Web promote 生图风格提示词 ${result.ok ? 'PASS' : 'FAIL'} [${result.style.id} · ${result.style.zh}]`);
      console.log(`字符: ${chars}/${maxChars}；设备语境: ${device}；朝向: ${dir}；来源: ${source}`);
      console.log(result.prompt);
      for (const e of result.preflight.errors) console.log(`  ✗ [${e.group}] ${e.message}`);
      for (const n of result.preflight.notes) console.log(`  ⚠ [${n.group}] ${n.message}`);
      console.log(`Negative: ${result.negative}`);
    }
    process.exit(result.ok ? 0 : 1);
  }

  if (command === 'check') {
    const validation = validateLibrary();
    if (args.json) console.log(JSON.stringify(validation, null, 2));
    else if (validation.ok) console.log(`ok: ${validation.stats.styles} 张风格卡 / ${validation.stats.groups} 个分组，示例提示词全部通过物理预检`);
    else for (const error of validation.errors) console.error(`error: ${error}`);
    process.exit(validation.ok ? 0 : 1);
  }

  fail(`未知命令: ${command}`, 2);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();

export { DEVICES, ORIENTATIONS, SOURCES };
