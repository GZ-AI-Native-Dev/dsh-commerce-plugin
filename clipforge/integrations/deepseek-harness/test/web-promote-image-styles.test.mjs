// web-promote-image-styles 回归：① 100 张风格卡结构完整且示例提示词全部通过物理预检；
// ② 选卡/组合覆盖设备语境、来源与朝向；③ pick 跨分组保证多样；④ CLI 退出码与产物稳定。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LIBRARY,
  STYLES,
  GROUPS,
  BASE_NEGATIVE,
  resolveStyle,
  listStyles,
  pickStyles,
  composeWebPromotePrompt,
  validateLibrary,
  DEVICES,
  ORIENTATIONS,
  SOURCES,
} from '../skills/web-promote-image-styles/scripts/styles.mjs';

const harness = fileURLToPath(new URL('../', import.meta.url));
const skill = join(harness, 'skills', 'web-promote-image-styles');
const cli = join(skill, 'scripts', 'styles.mjs');
const physicsCli = join(harness, 'skills', 'web-promote-image-physics', 'preflight.mjs');
const skillMd = readFileSync(join(skill, 'SKILL.md'), 'utf8');
const promoteMd = readFileSync(join(harness, 'skills', 'clipforge-web-promote', 'SKILL.md'), 'utf8');
const physicsMd = readFileSync(join(harness, 'skills', 'web-promote-image-physics', 'SKILL.md'), 'utf8');

test('风格库：100 张卡、10 个分组，结构完整且每张示例都能通过物理预检', () => {
  assert.equal(LIBRARY.version, 1);
  assert.equal(GROUPS.length, 10);
  assert.equal(STYLES.length, 100);
  assert.deepEqual(DEVICES, ['desktop-web', 'remote-phone-control', 'mobile-app']);
  assert.deepEqual(ORIENTATIONS, ['front', 'angled']);
  assert.deepEqual(SOURCES, ['screenshot', 'original']);
  assert.deepEqual(validateLibrary(), { ok: true, errors: [], stats: { groups: 10, styles: 100 } });
  const byGroup = new Map(GROUPS.map((g) => [g.id, 0]));
  const forbidden = /angled|tilted|three-quarter|perspective|isometric|diagonal|倾斜|斜放|斜切|透视|俯视|侧面|floating|悬浮|漂浮|变形|融化|穿透|Dribbble|Behance|showcase|SCREEN_CONTENT_RULE/i;
  for (const style of STYLES) {
    byGroup.set(style.group, byGroup.get(style.group) + 1);
    assert.ok(style.promptStyle.length <= 60, `${style.id} promptStyle 过长：${style.promptStyle.length}`);
    assert.ok(!forbidden.test(style.promptStyle), `${style.id} promptStyle 含禁用词：${style.promptStyle}`);
    assert.ok(style.palette.length >= 3 && style.palette.length <= 5, `${style.id} 色板数量`);
    for (const color of style.palette) assert.match(color.hex, /^#[0-9A-Fa-f]{6}$/);
    const result = composeWebPromotePrompt({
      style: style.id,
      subject: '产品界面',
      headline: 'ALL YOUR CREATION.',
      device: 'desktop-web',
      orientation: 'front',
      source: 'screenshot',
    });
    assert.equal(result.ok, true, `${style.id}: ${JSON.stringify(result.preflight.errors)}`);
    assert.equal(result.preflight.errors.length, 0);
    assert.ok(result.stats.chars <= 200, `${style.id} 提示词 ${result.stats.chars} 字符`);
    assert.ok(result.prompt.includes('[Image 1]'));
    assert.ok(result.prompt.includes('正面平视'));
    assert.ok(result.prompt.includes('屏幕四边水平垂直'));
    assert.ok(result.prompt.includes('接触阴影'));
    assert.ok(result.prompt.includes('ALL YOUR CREATION.'));
    assert.equal(result.brief.styleRef, style.id);
    assert.equal(result.brief.styleNotes, style.promptStyle);
    assert.ok(result.negative.includes(BASE_NEGATIVE.split(', ')[0]));
  }
  for (const [group, count] of byGroup) assert.equal(count, 10, `分组 ${group} 应有 10 张卡`);
});

test('validateLibrary 能拦住结构错误', () => {
  const broken = structuredClone(LIBRARY);
  broken.styles[0].palette[0].hex = 'red';
  broken.styles[1].id = broken.styles[0].id;
  const schema = validateLibrary(broken);
  assert.equal(schema.ok, false);
  const schemaText = schema.errors.join('\n');
  assert.match(schemaText, /palette\[0\]/);
  assert.match(schemaText, /风格标识重复/);

  const risky = structuredClone(LIBRARY);
  risky.styles[2].promptStyle = '含 Dribbble showcase 的倾斜构图';
  const prompt = validateLibrary(risky);
  assert.equal(prompt.ok, false);
  const promptText = prompt.errors.join('\n');
  assert.match(promptText, /示例提示词预检失败/);
  assert.match(promptText, /orientation-tilt/);
});

test('组合提示词：正面/斜放、截图/原创、三种设备语境与文案约束', () => {
  const front = composeWebPromotePrompt({
    style: 'swiss-international',
    subject: '插件管理界面',
    headline: 'ALL YOUR CREATION. ONE VIEW.',
    device: 'desktop-web',
    orientation: 'front',
    source: 'screenshot',
  });
  assert.equal(front.ok, true, JSON.stringify(front.preflight.errors));
  assert.match(front.prompt, /正面平视，桌面上的正面显示器，屏幕四边水平垂直，\[Image 1\] 按原始比例等比铺满屏幕，接触阴影；主体为插件管理界面；标题「ALL YOUR CREATION. ONE VIEW.」/);
  assert.ok(!front.prompt.includes('手机'));
  assert.equal(front.stats.device, 'desktop-web');
  assert.equal(front.stats.orientation, 'front');
  assert.equal(front.stats.source, 'screenshot');

  const original = composeWebPromotePrompt({
    style: 'papercut-collage',
    subject: '电脑与手机联动',
    headline: '继续工作',
    device: 'remote-phone-control',
    orientation: 'front',
    source: 'original',
  });
  assert.equal(original.ok, true, JSON.stringify(original.preflight.errors));
  assert.ok(!original.prompt.includes('[Image 1]'));
  assert.match(original.prompt, /正面平视，桌面上正面显示器与前方支架上的正面手机，同一平面/);
  assert.match(original.prompt, /界面按原始比例等比铺满屏幕/);
  assert.match(original.prompt, /标题「继续工作」/);
  assert.equal(original.stats.source, 'original');

  const mobile = composeWebPromotePrompt({
    style: 'kawaii-pastel',
    headline: '今天也轻松完成',
    device: 'mobile-app',
    orientation: 'front',
    source: 'original',
  });
  assert.equal(mobile.ok, true, JSON.stringify(mobile.preflight.errors));
  assert.match(mobile.prompt, /桌面上的竖直正面手机/);
  assert.ok(!mobile.preflight.errors.some((e) => e.code === 'device-phone-missing'));

  const angled = composeWebPromotePrompt({
    style: 'constructivist-poster',
    headline: 'LINK IN. VIDEO OUT.',
    device: 'desktop-web',
    orientation: 'angled',
    source: 'screenshot',
  });
  assert.equal(angled.ok, true, JSON.stringify(angled.preflight.errors));
  assert.match(angled.prompt, /斜放桌面上的显示器/);
  assert.match(angled.prompt, /共用同一透视/);
  assert.match(angled.prompt, /\[Image 1\]/);
  assert.ok(!angled.prompt.includes('正面平视'));
  assert.equal(angled.stats.orientation, 'angled');

  assert.throws(() => composeWebPromotePrompt({ style: 'not-a-style' }), /未知风格/);
  const badDevice = composeWebPromotePrompt({ style: 'swiss-international', device: 'tablet-only' });
  assert.equal(badDevice.ok, false);
  assert.ok(badDevice.preflight.errors.some((e) => e.code === 'device-invalid'));
  const badSource = composeWebPromotePrompt({ style: 'swiss-international', source: 'collage' });
  assert.equal(badSource.ok, false);
  assert.ok(badSource.preflight.errors.some((e) => e.code === 'source-invalid'));

  const tooLong = composeWebPromotePrompt({
    style: 'swiss-international',
    headline: 'A'.repeat(110),
    device: 'desktop-web',
    source: 'screenshot',
  });
  assert.equal(tooLong.ok, false);
  assert.ok(tooLong.preflight.errors.some((e) => e.code === 'prompt-too-long'));
});

test('别名、分组筛选与跨分组多样选卡', () => {
  assert.equal(resolveStyle('swiss-typographic-editorial').id, 'swiss-international');
  assert.equal(resolveStyle('ukiyoe-woodblock-print').id, 'ukiyoe-woodblock');
  assert.equal(resolveStyle('art-deco-emerald').id, 'art-deco');
  assert.equal(resolveStyle('papercraft-desk-diorama').id, 'isometric-3d-diorama');
  assert.equal(resolveStyle('1970s-cut-paper-collage').id, 'papercut-collage');
  assert.equal(resolveStyle('midnight-studio-editorial').id, 'dark-luxury-cinematic');
  assert.equal(resolveStyle(''), null);
  assert.equal(resolveStyle('nope'), null);

  const print = listStyles({ group: 'print' });
  assert.equal(print.length, 10);
  assert.ok(print.every((s) => s.group === 'print'));
  assert.ok(listStyles({ tag: 'typography' }).some((s) => s.id === 'swiss-international'));
  assert.ok(listStyles({ query: 'developer' }).some((s) => s.id === 'cyanotype-blueprint'));
  assert.ok(listStyles({ query: '开发者工具' }).length >= 2);

  const picked = pickStyles({ count: 4, seed: 'promo-batch' });
  assert.equal(picked.length, 4);
  assert.equal(new Set(picked.map((s) => s.group)).size, 4);
  assert.deepEqual(
    pickStyles({ count: 4, seed: 'promo-batch' }).map((s) => s.id),
    picked.map((s) => s.id),
  );
  const excluded = pickStyles({ count: 4, seed: 'promo-batch', exclude: picked.map((s) => s.id) });
  assert.equal(excluded.length, 4);
  assert.ok(excluded.every((s) => !picked.some((p) => p.id === s.id)));
  assert.equal(new Set(excluded.map((s) => s.group)).size, 4);

  const ten = pickStyles({ count: 10, seed: 'promo-batch' });
  assert.equal(ten.length, 10);
  assert.equal(new Set(ten.map((s) => s.group)).size, 10);
  const twelve = pickStyles({ count: 12, seed: 42 });
  assert.equal(twelve.length, 12);
  assert.equal(new Set(twelve.map((s) => s.group)).size, 10);
  assert.equal(new Set(twelve.slice(0, 10).map((s) => s.group)).size, 10);
  assert.deepEqual(pickStyles({ count: 0 }), []);
});

test('命令行：list/show/pick/compose/check 与物理预检联动', () => {
  const dir = mkdtempSync(join(tmpdir(), 'web-promote-image-styles-'));
  const jsonRun = (args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
    return { ...result, json: result.stdout ? JSON.parse(result.stdout) : null };
  };

  const list = jsonRun(['list', '--group', 'print', '--json']);
  assert.equal(list.status, 0, list.stderr);
  assert.equal(list.json.length, 10);
  assert.ok(list.json.every((s) => s.group === 'print'));

  const show = jsonRun(['show', 'swiss-typographic-editorial']);
  assert.equal(show.status, 0, show.stderr);
  assert.equal(show.json.id, 'swiss-international');
  const showMissing = spawnSync(process.execPath, [cli, 'show', 'not-a-style'], { encoding: 'utf8' });
  assert.equal(showMissing.status, 1);

  const pick = jsonRun(['pick', '--count', '3', '--seed', '7', '--json']);
  assert.equal(pick.status, 0, pick.stderr);
  assert.equal(pick.json.length, 3);
  assert.equal(new Set(pick.json.map((s) => s.group)).size, 3);

  const promptPath = join(dir, 'prompt.txt');
  const briefPath = join(dir, 'brief.json');
  const negativePath = join(dir, 'negative.txt');
  const compose = jsonRun([
    'compose', 'swiss-international',
    '--subject', '插件管理界面',
    '--headline', 'ALL YOUR CREATION. ONE VIEW.',
    '--device', 'desktop-web',
    '--orientation', 'front',
    '--source', 'screenshot',
    '--out', promptPath,
    '--brief-out', briefPath,
    '--negative-out', negativePath,
    '--json',
  ]);
  assert.equal(compose.status, 0, compose.stderr);
  assert.equal(compose.json.ok, true);
  assert.equal(readFileSync(promptPath, 'utf8'), compose.json.prompt + '\n');
  assert.equal(JSON.parse(readFileSync(briefPath, 'utf8')).styleRef, 'swiss-international');
  assert.equal(readFileSync(negativePath, 'utf8').trim(), compose.json.negative);

  const physics = spawnSync(process.execPath, [
    physicsCli, '--prompt', promptPath, '--device', 'desktop-web', '--orientation', 'front', '--source', 'screenshot', '--brief', briefPath, '--json',
  ], { encoding: 'utf8' });
  assert.equal(physics.status, 0, physics.stdout + physics.stderr);
  assert.equal(JSON.parse(physics.stdout).ok, true);

  const originalPath = join(dir, 'original.txt');
  const composeOriginal = jsonRun([
    'compose', 'papercut-collage',
    '--subject', '电脑与手机联动',
    '--headline', '继续工作',
    '--device', 'remote-phone-control',
    '--source', 'original',
    '--out', originalPath,
    '--json',
  ]);
  assert.equal(composeOriginal.status, 0, composeOriginal.stderr);
  const physicsOriginal = spawnSync(process.execPath, [
    physicsCli, '--prompt', originalPath, '--device', 'remote-phone-control', '--orientation', 'front', '--source', 'original', '--json',
  ], { encoding: 'utf8' });
  assert.equal(physicsOriginal.status, 0, physicsOriginal.stdout + physicsOriginal.stderr);

  const badStyle = spawnSync(process.execPath, [cli, 'compose', 'not-a-style', '--headline', 'X'], { encoding: 'utf8' });
  assert.equal(badStyle.status, 1);

  const failPath = join(dir, 'should-not-write.txt');
  const failCompose = jsonRun(['compose', 'swiss-international', '--headline', 'A'.repeat(110), '--out', failPath, '--json']);
  assert.equal(failCompose.status, 1);
  assert.equal(failCompose.json.ok, false);
  assert.ok(failCompose.json.preflight.errors.some((e) => e.code === 'prompt-too-long'));
  assert.equal(existsSync(failPath), false);

  const check = spawnSync(process.execPath, [cli, 'check'], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /ok: 100 张风格卡 \/ 10 个分组/);

  const unknownArg = spawnSync(process.execPath, [cli, 'list', '--bogus'], { encoding: 'utf8' });
  assert.equal(unknownArg.status, 2);
  assert.match(unknownArg.stderr, /未知参数|缺值/);
  const missing = spawnSync(process.execPath, [cli], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
});

test('文档与接入：skill 说明、promote/physics 互链及打包白名单', () => {
  assert.ok(skillMd.includes('100 张风格卡'));
  assert.ok(skillMd.includes('10 个分组'));
  assert.ok(skillMd.includes('200 字'));
  assert.ok(skillMd.includes('Dribbble'));
  assert.ok(skillMd.includes('web-promote-image-physics'));
  assert.ok(skillMd.includes('pick'));
  assert.ok(skillMd.includes('compose'));
  assert.ok(promoteMd.includes('web-promote-image-styles'));
  assert.ok(promoteMd.includes('100 张卡片'));
  assert.ok(physicsMd.includes('web-promote-image-styles'));
  const pack = readFileSync(join(harness, 'pack.mjs'), 'utf8');
  assert.ok(pack.includes("'skills'"));
  assert.ok(readFileSync(join(harness, 'package.json'), 'utf8').includes('"skills"'));
});
