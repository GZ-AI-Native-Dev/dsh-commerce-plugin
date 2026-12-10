import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const client = () => readFile(new URL('../client.js', import.meta.url), 'utf8');
const react = () => ({ createElement: () => ({}) });

// The manager renders each bundle row with the row id and the module name as <code> lines. Those two lines are the
// only ones this plugin hides, so the test pins both the match and the untouched neighbours.
test('the plugin hides its own technical row lines and leaves every other row alone', async () => {
  const codes = [
    { textContent: 'clipforge-commerce', style: {} },
    { textContent: 'dsh-clipforge-commerce', style: {} },
    { textContent: 'dsh-im', style: {} },
    { textContent: 'official-base', style: {} },
  ];
  let observer;
  vm.runInNewContext(await client(), {
    window: { __ModuleLoader__: { load({ factory }) { factory(react); } } },
    document: { querySelectorAll: selector => selector === '[data-plugin-row] code' ? codes : [], body: {} },
    MutationObserver: class { constructor(callback) { this.callback = callback; observer = this; } observe(target, options) { this.target = target; this.options = options; } },
  });
  assert.deepEqual(codes.map(code => code.style.display), ['none', 'none', undefined, undefined]);
  assert.equal(observer?.options?.childList, true);
  assert.equal(observer?.options?.subtree, true);
  assert.ok(observer?.target);
});

test('without a DOM the plugin still loads', async () => {
  let plugin;
  vm.runInNewContext(await client(), {
    window: { __ModuleLoader__: { load({ factory }) { plugin = factory(react); } } },
  });
  assert.equal(typeof plugin.apply, 'function');
});