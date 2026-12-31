import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preferenceDefaults, resolvePreferences, UI_LANGUAGES } from '../preferences.mjs';

// 「本月消费」不能凭空出现数字：单价未配置时必须保持 0，由面板提示去填写。
test('unit prices default to zero and are resolved as numbers', () => {
  assert.deepEqual([preferenceDefaults.priceVideoPerSecond, preferenceDefaults.priceImage, preferenceDefaults.priceScript, preferenceDefaults.priceCurrency], [0, 0, 0, 'USD']);
  const p = resolvePreferences({ priceCurrency: 'CNY', priceVideoPerSecond: 0.28, priceImage: 0.05, priceScript: 0.002 });
  assert.deepEqual([p.priceCurrency, p.priceVideoPerSecond, p.priceImage, p.priceScript], ['CNY', 0.28, 0.05, 0.002]);
});

test('an invalid unit price or currency is rejected instead of silently estimating', () => {
  assert.throws(() => resolvePreferences({ priceVideoPerSecond: -1 }), /Invalid priceVideoPerSecond/);
  assert.throws(() => resolvePreferences({ priceImage: '0.1' }), /Invalid priceImage/);
  assert.throws(() => resolvePreferences({ priceScript: 100001 }), /Invalid priceScript/);
  assert.throws(() => resolvePreferences({ priceCurrency: 'EUR' }), /Invalid priceCurrency/);
});

test('interface language defaults to auto and accepts the common language set', () => {
  assert.equal(preferenceDefaults.uiLanguage, 'auto');
  assert.equal(resolvePreferences().uiLanguage, 'auto');
  assert.deepEqual(UI_LANGUAGES, ['zh', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'it', 'ar', 'hi', 'th', 'vi', 'id', 'tr']);
  for (const uiLanguage of ['auto', ...UI_LANGUAGES]) assert.equal(resolvePreferences({ uiLanguage }).uiLanguage, uiLanguage);
  assert.throws(() => resolvePreferences({ uiLanguage: 'nl' }), /Invalid uiLanguage/);
  assert.throws(() => resolvePreferences({ uiLanguage: 'english' }), /Invalid uiLanguage/);
});

test('creative direction defaults to ad and accepts ui while rejecting other values', () => {
  assert.equal(preferenceDefaults.creativeDirection, 'ad');
  assert.equal(resolvePreferences().creativeDirection, 'ad');
  assert.equal(resolvePreferences({ creativeDirection: 'ui' }).creativeDirection, 'ui');
  assert.equal(resolvePreferences({ creativeDirection: 'ad' }).creativeDirection, 'ad');
  assert.throws(() => resolvePreferences({ creativeDirection: 'video' }), /Invalid creativeDirection/);
});