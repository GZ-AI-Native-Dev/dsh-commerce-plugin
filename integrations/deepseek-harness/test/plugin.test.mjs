import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../index.mjs';

test('native Cordis loads the plugin, registers five tools and disposes them', async () => {
  const ctx = new Context();
  const registered = new Map();
  ctx.provide('tools', { register(tool) { registered.set(tool.name, tool); return () => registered.delete(tool.name); } });
  const fiber = ctx.plugin(plugin, {});
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(registered.size, 5);
  assert.equal(typeof registered.get('clipforge_commerce_create').execute, 'function');
  await fiber.dispose();
  assert.equal(registered.size, 0);
});

test('console exposes two named advertising choices and a commerce default', () => {
  const mode = plugin.Config.dict.adMode;
  assert.equal(mode.meta.description, '广告模式');
  assert.equal(mode.meta.default, 'commerce');
  assert.deepEqual(mode.list.map(option => [option.value, option.meta.description]), [
    ['commerce', '电商广告'], ['fashion', '时尚广告'],
  ]);
  assert.equal(plugin.Config({}).adMode, 'commerce');
  assert.equal(plugin.Config({ adMode: 'fashion' }).adMode, 'fashion');
  assert.throws(() => plugin.Config({ adMode: 'invalid' }));
});
