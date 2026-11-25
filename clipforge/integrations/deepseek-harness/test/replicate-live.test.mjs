import test from 'node:test';
import assert from 'node:assert/strict';
import { densityCheck, buildReplicateShotPrompt, lintReplicatePrompt, pickStableStartFromEvents, gradePlanFor, lookBand, composeReplicateIndex } from '../replicate-live.mjs';

test('densityCheck 中文/英文密度硬约束', () => {
  assert.equal(densityCheck('今天开箱这只玫瑰金星期日历型。', 3.667, 'zh'), '');
  assert.ok(densityCheck('今天开箱这只玫瑰金星期日历型坑纹外圈总统链双窗显示全部都讲一遍', 3.667, 'zh'));
  assert.equal(densityCheck('Leak-proof, and everything stays fresh.', 3.333, 'en'), '');
  assert.ok(densityCheck('one two three four five six seven eight nine ten eleven twelve', 3.333, 'en'));
  assert.ok(densityCheck('', 2, 'zh'));
});

test('buildReplicateShotPrompt 五段+逐字台词+单人+原生口型，lint 全过', () => {
  const p = buildReplicateShotPrompt({ i: 2, t0: 1, t1: 4.667, line: '今天开箱这只玫瑰金星期日历型。', language: 'zh', product: { title: '玫瑰金腕表' }, presenter: 'black short hair man, navy suit' });
  for (const sec of ['[Core Task]', '[Plot Summary]', '[Audio Style]', '[Camera & Core Constraints]', '[Transitions & Cuts]', '[Negative Prompts]']) assert.ok(p.includes(sec), sec);
  assert.ok(p.includes('说: "今天开箱这只玫瑰金星期日历型。"') || p.includes('says: "今天开箱这只玫瑰金星期日历型。"'));
  assert.deepEqual(lintReplicatePrompt(p, { language: 'zh', dur: 3.667 }), []);
});

test('lintReplicatePrompt 拦截分屏/静音混音/塞词/缺台词', () => {
  const base = buildReplicateShotPrompt({ i: 1, t0: 0, t1: 2, line: '开箱。', language: 'zh' });
  assert.ok(lintReplicatePrompt(base.replace('single person full-frame (NO split-screen, NO diptych)', 'vertical split-screen diptych, two panels'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('Native lip-synced', '生成静音，后期混 TTS 口播；Native lip-synced'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('开箱。', '开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('says: "开箱。"', 'says nothing'), { language: 'zh', dur: 2 }).length);
});

test('pickStableStartFromEvents 翻面前截断/稳定头选取', () => {
  assert.equal(pickStableStartFromEvents([], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 3, t: 1, frames: 5 }], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 0.1, frames: 9 }], 3, 4), 0.4);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 3.5, frames: 9 }], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 1, frames: 9 }], 3, 2), 0);
});

test('toneDrift 禁调色时代：成片色调须与 wan3 原片一致', async () => {
  const { toneDrift } = await import('../replicate-live.mjs');
  const raw = { luma: 148, contrast: 61.6, saturation: 0.134, warmth: 1.9 };
  assert.deepEqual(toneDrift({ luma: 148.5, contrast: 61.2, saturation: 0.136, warmth: 2.4 }, raw), []);
  assert.ok(toneDrift({ luma: 102, contrast: 57, saturation: 0.39, warmth: 38 }, raw).length >= 3);
});

test('composeReplicateIndex 含 data-no-timeline 与切点时间线', () => {
  const html = composeReplicateIndex([0, 1, 4.667, 8, 10.067], 10.067);
  assert.ok(html.includes('data-no-timeline'));
  assert.ok(html.includes('data-start="1.000"') && html.includes('data-start="4.667"') && html.includes('data-start="8.000"'));
  assert.ok(html.includes('data-track-kind="audio"'));
});

test('fitShotWindow 台词完整性扩窗（口型安全，禁变速）', async () => {
  const { fitShotWindow, speechSpanFromSilence } = await import('../replicate-live.mjs');
  assert.deepEqual(fitShotWindow(1.0, 0.61, 1.22, 0, 2), { start: 0.46, need: 1.0, drift: 0 });
  assert.deepEqual(fitShotWindow(3.667, 0, 4.0, 0, 4), { start: 0, need: 4.0, drift: 0.333 });
  assert.deepEqual(fitShotWindow(2.067, 0.344, 2.12, 0, 3), { start: 0.194, need: 2.067, drift: 0 });
  assert.ok(fitShotWindow(2, 0, 4.5, 0, 4).error);
  assert.deepEqual(fitShotWindow(1.0, 0.61, 1.22, 0.5, 2), { start: 0.5, need: 1.0, drift: 0 });
});

test('speechSpanFromSilence 静音补集=语音跨度', async () => {
  const { speechSpanFromSilence } = await import('../replicate-live.mjs');
  assert.deepEqual(speechSpanFromSilence([{ start: 0, end: 0.61 }, { start: 1.216, end: 1.535 }], 2), { start: 0.61, end: 2 });
  assert.deepEqual(speechSpanFromSilence([], 4), { start: 0, end: 4 });
});

test('dialogueWindowCheck 丢段/整窗静音拦截', async () => {
  const { dialogueWindowCheck } = await import('../replicate-live.mjs');
  assert.deepEqual(dialogueWindowCheck([{ t0: 0, t1: 1, hasSpeech: true }, { t0: 1, t1: 5, hasSpeech: true }]), []);
  assert.ok(dialogueWindowCheck([{ t0: 0, t1: 1, hasSpeech: true }, { t0: 8, t1: 10, hasSpeech: false }]).length);
});

test('buildSingleGenPrompt 整片五段+逐镜台词+转场段，lint 全过', async () => {
  const { buildSingleGenPrompt, lintSingleGenPrompt } = await import('../replicate-live.mjs');
  const shots = [{ i: 1, t0: 0, t1: 1, line: '开箱。', action: 'sits on bed holding closed cream-and-black watch box, glances down', framing: 'medium waist-up, fixed camera, bed and headboard visible' }, { i: 2, t0: 1, t1: 5, line: '今天开箱这只玫瑰金星期日历型。', action: 'lifts lid revealing rose-gold watch on cushion, raises open box toward camera', framing: 'medium waist-up tightening to chest-up, fixed' }, { i: 3, t0: 5, t1: 8.36, line: '坑纹外圈，总统链，双窗显示。', action: 'close-up of open box on white bedding, hands tilt box so dial reads clearly', framing: 'macro close-up of watch in box, no face, slight handheld' }, { i: 4, t0: 8.36, t1: 10.427, line: '就这一刻，值了。', action: 'holds open box at chest toward camera, smiles and settles', framing: 'medium close-up chest-up, face visible, fixed' }];
  const environment = 'warm bedroom: dark tufted headboard, wood panel wall, white bedding, golden window light from right';
  const outfit = 'yellow-cream vertical striped pajama shirt open over white ribbed tank, matching striped pajama pants, thin necklace';
  const transitions = [{ at: 1, type: 'clean hard cut', condition: 'box settled' }, { at: 5, type: 'clean hard cut', condition: 'lid open steady' }, { at: 8.36, type: 'clean hard cut', condition: 'close-up readable' }];
  const p = buildSingleGenPrompt({ shots, language: 'zh', product: { title: '腕表' }, transitions, environment, outfit });
  assert.deepEqual(lintSingleGenPrompt(p, { shots, language: 'zh', environment, outfit }), []);
  assert.ok(lintSingleGenPrompt(p, { shots, language: 'zh', environment: '', outfit }).length);
  assert.ok(lintSingleGenPrompt(p, { shots, language: 'zh', environment, outfit: '' }).length);
  assert.ok(p.includes('[Transitions & Cuts]') && p.includes('Cut 3 at 8.36s'));
  assert.ok(p.includes('Hasselblad medium-format') && p.includes('hinge pivot'));
  assert.ok(p.includes('OVER-SMOOTH OR OVER-BRIGHT') && p.includes('pores') && p.includes('airbrushed skin'));
  assert.ok(p.includes('remains visible in every') && p.includes('vanishing tissue'));
  assert.ok(p.includes('OVER-BRIGHT') && p.includes('flood-filled'));
  const { exposureGate } = await import('../replicate-live.mjs');
  assert.deepEqual(exposureGate({ luma: 100 }, { luma: 99.7 }), []);
  assert.ok(exposureGate({ luma: 116.8 }, { luma: 99.7 }).length);
  const bad = p.replace(/^- Cut 2 .*$/m, '');
  assert.ok(lintSingleGenPrompt(bad, { shots, language: 'zh', environment, outfit }).length);
});

test('mergeCutClusters 转场burst保留首尾边界', async () => {
  const { mergeCutClusters } = await import('../replicate-live.mjs');
  assert.deepEqual(mergeCutClusters([5.37, 5.5, 5.57, 6.53, 6.97]), [5.37, 6.97]);
  assert.deepEqual(mergeCutClusters([1, 4.667, 8]), [1, 4.667, 8]);
  assert.deepEqual(mergeCutClusters([]), []);
});
