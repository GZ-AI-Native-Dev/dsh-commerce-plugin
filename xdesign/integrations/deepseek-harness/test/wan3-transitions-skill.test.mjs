// wan3-transitions skill 回归：① 模板必须通过预检；② 每类常见违规都要被拦住。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transitionPreflight } from '../skills/wan3-transitions/preflight.mjs';

const dir = join(fileURLToPath(new URL('../', import.meta.url)), 'skills', 'wan3-transitions', 'templates');
const load = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const BOUNDS = [0, 3.5, 7, 11];
const clone = (v) => structuredClone(v);
const run = (patch = {}) => transitionPreflight({
  bounds: BOUNDS,
  transitions: clone(load('transitions.json')),
  actions: clone(load('actions.json')),
  framings: clone(load('framings.json')),
  ...patch,
});

test('模板通过预检', () => {
  const r = run();
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
  assert.equal(r.lines.length, 2);
  assert.match(r.lines[0], /^- Cut 1 at 3\.50s/);
});

test('缺明确类型即 FAIL', () => {
  const t = clone(load('transitions.json'));
  t[0].type = 'light flash';
  const r = run({ transitions: t });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /缺明确转场类型/.test(e)));
});

test('遮挡转场没写完整覆盖即 FAIL', () => {
  const t = clone(load('transitions.json'));
  t[0].type = 'occlusion wipe';
  t[0].outgoing = 'her hand moves across the lens quickly';
  t[0].incoming = 'her hand clears and the new room appears behind it';
  t[0].condition = 'the hand passes the lens near this moment';
  const r = run({ transitions: t });
  assert.ok(r.errors.some((e) => /遮挡转场须写明完整覆盖与退出条件/.test(e)));
});

test('变焦转场没写推近或拉远方向即 FAIL', () => {
  const t = clone(load('transitions.json'));
  t[1].type = 'crash zoom';
  t[1].outgoing = 'camera moves fast across the label texture';
  t[1].incoming = 'the label texture occupies the frame and the next shot keeps the same scale';
  t[1].condition = 'the scale change lands exactly on the cut';
  const r = run({ transitions: t });
  assert.ok(r.errors.some((e) => /变焦转场须写明推近或拉远方向/.test(e)));
});

test('甩镜没写方向即 FAIL', () => {
  const t = clone(load('transitions.json'));
  t[1].type = 'whip pan';
  t[1].outgoing = 'camera whips fast into motion blur across the room';
  t[1].incoming = 'the blur keeps going and settles on the new scene';
  t[1].condition = 'both sides are blurred to the same degree at the cut';
  const r = run({ transitions: t });
  assert.ok(r.errors.some((e) => /甩镜须写明一致方向/.test(e)));
});

test('声音转场缺 audio 即 FAIL', () => {
  const t = clone(load('transitions.json'));
  t[1].type = 'J-cut';
  t[1].audio = '';
  const r = run({ transitions: t });
  assert.ok(r.errors.some((e) => /声音转场须写明跨切点音频/.test(e)));
});

test('条数与边界不匹配即 FAIL', () => {
  const t = clone(load('transitions.json')).slice(0, 1);
  const r = run({ transitions: t });
  assert.ok(r.errors.some((e) => /必须逐边界覆盖/.test(e)));
});

test('逐镜动作没写入画出画状态即 FAIL', () => {
  const a = clone(load('actions.json'));
  a[0] = 'she stands still and looks at the jar';
  const r = run({ actions: a });
  assert.ok(r.errors.some((e) => /没写它的收尾状态/.test(e)));
});

test('画面里有脸却没写表情视线即 FAIL', () => {
  const f = clone(load('framings.json'));
  f[0] = 'medium shot on her face, fixed camera';
  const r = run({ framings: f });
  assert.ok(r.errors.some((e) => /没写表情、情绪或视线/.test(e)));
});

test('正式术语全部被闸门识别（含别名）', () => {
  const types = [
    'graphic match', 'eyeline match', 'gaze', 'natural wipe', 'foreground wipe', 'occlusion',
    'whip pan', 'whip zoom', 'crash zoom', 'push-in', 'dolly in', 'pull-out', 'dolly out',
    'match on action', 'cutting on action', 'action match', 'smash cut', 'cut', 'clean hard cut',
    'fade to black', 'dip to black', 'blackout', 'J-cut', 'L-cut', 'jump cut', 'roll', 'impact',
  ];
  const bad = [];
  for (const type of types) {
    const t = [{
      at: 4,
      type,
      outgoing: 'her hand moves up and right, the palm crossing into the lens',
      incoming: 'the hand clears frame and the new room appears behind it',
      continuity: 'same hand, same direction, same speed',
      condition: 'the palm completely covers the frame for two frames',
      dialogue: 'the line finishes before the cut, no syllable is cut',
      audio: 'room tone continues across the cut without a bump',
    }];
    const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
    if (r.errors.some((e) => /缺明确转场类型/.test(e))) bad.push(type);
  }
  assert.deepEqual(bad, [], `这些正式术语没被识别：${bad.join(', ')}`);
});

test('whip zoom 只要求推拉方向，不要求左右方向', () => {
  const t = [{
    at: 4,
    type: 'whip zoom',
    outgoing: 'lens racks in hard onto the label until it fills the frame',
    incoming: 'the same close scale continues, then eases out to a medium shot',
    continuity: 'same push-in direction and final scale',
    condition: 'the zoom lands exactly on the cut while motion blur is present',
    dialogue: 'the next sentence starts on a clean syllable boundary',
    audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.deepEqual(r.errors, []);
});
test('match on action 跨轴即 FAIL', () => {
  const t = [{
    at: 4, type: 'match on action', axis: 'changed',
    outgoing: 'right fingers touching the lid rim, thumb on the outer edge, lid flat on the counter',
    incoming: 'right fingers touching the lid rim, thumb on the outer edge, lid flat on the counter, hand beginning to lift',
    continuity: 'same hand and rim contact', condition: 'the joint pose matches at the cut',
    dialogue: 'line ends before the cut, no syllable cut', audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.ok(r.errors.some((e) => /缺 AXIS/.test(e)));
});

test('match on action 两镜用词不同构即 FAIL', () => {
  const t = [{
    at: 4, type: 'match on action', axis: 'same axis',
    outgoing: 'hand rising above the lid near the pitcher mouth',
    incoming: 'fingers already touching the lid rim by the glass',
    continuity: 'same hand', condition: 'the joint pose matches at the cut',
    dialogue: 'line ends before the cut, no syllable cut', audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.ok(r.errors.some((e) => /TAIL\/HEAD/.test(e)));
});

test('natural wipe 遮挡物未贴镜即 FAIL', () => {
  const t = [{
    at: 4, type: 'natural wipe', occluder: 'the pitcher held at arm length',
    outgoing: 'the pitcher sweeps across the frame', incoming: 'the pitcher clears to reveal the glass',
    continuity: 'same pitcher', condition: 'two frames are completely covered',
    dialogue: 'line ends before the cut, no syllable cut', audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.ok(r.errors.some((e) => /缺 OCCLUDER/.test(e)));
});

test('natural wipe 全遮帧数不足即 FAIL', () => {
  const t = [{
    at: 4, type: 'natural wipe', occluder: 'the forearm passes 12cm in front of the lens', coverage: 1,
    outgoing: 'the forearm sweeps across and fills the frame', incoming: 'the forearm clears to reveal the room',
    continuity: 'same arm', condition: 'the frame is completely covered',
    dialogue: 'line ends before the cut, no syllable cut', audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.ok(r.errors.some((e) => /全遮只有 1 帧/.test(e)));
});

test('graphic match 缺对齐量即 FAIL', () => {
  const t = [{
    at: 4, type: 'graphic match',
    outgoing: 'the plate is held up', incoming: 'the moon is in the sky',
    continuity: 'same object family', condition: 'both are round',
    dialogue: 'line ends before the cut, no syllable cut', audio: '',
  }];
  const r = transitionPreflight({ bounds: [0, 4, 8], transitions: t });
  assert.ok(r.errors.some((e) => /缺对齐量/.test(e)));
});
