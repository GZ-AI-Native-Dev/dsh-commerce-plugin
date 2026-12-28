import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { hostModuleBases, loadHostSharp } from '../native-runtime.mjs';

test('hostModuleBases lists Electron resources layouts plus the exec-adjacent fallback', () => {
  const bases = hostModuleBases('/opt/app/bin/node.exe', '/opt/app/resources');
  assert.deepEqual(bases, [
    '/opt/app/resources/app.asar.unpacked/dsh/node_modules',
    '/opt/app/resources/dsh/node_modules',
    '/opt/app/bin/node_modules',
  ]);
});

test('hostModuleBases without a resources path falls back to the exec-adjacent base only', () => {
  assert.deepEqual(hostModuleBases('/usr/local/bin/node'), ['/usr/local/bin/node_modules']);
  // Plain Node CLI runs carry no resources path, so nothing host-like is probed.
  const local = hostModuleBases(process.execPath, undefined);
  assert.deepEqual(local, [join(dirname(process.execPath), 'node_modules')]);
});

test('hostModuleBases dedupes identical bases', () => {
  const bases = hostModuleBases('/x/node.exe', '/x/node_modules/d');
  assert.ok(bases.filter(b => b.endsWith('/x/node_modules')).length === 1);
});

test('loadHostSharp returns the host sharp module when resolvable', async () => {
  const root = await mkdtemp(join(tmpdir(), 'native-host-sharp-'));
  const base = join(root, 'host', 'node_modules');
  await mkdir(base, { recursive: true });
  await mkdir(join(base, 'sharp'), { recursive: true });
  await writeFile(join(base, 'sharp', 'package.json'), JSON.stringify({ name: 'sharp', version: '0.35.5', main: 'lib/index.js' }));
  await mkdir(join(base, 'sharp', 'lib'), { recursive: true });
  await writeFile(join(base, 'sharp', 'lib', 'index.js'), 'module.exports = function sharp() { return "host"; };');
  const sharp = loadHostSharp([base]);
  assert.equal(typeof sharp, 'function');
  assert.equal(sharp(), 'host');
});

test('loadHostSharp skips a broken host copy and keeps probing', async () => {
  const root = await mkdtemp(join(tmpdir(), 'native-host-sharp-'));
  const broken = join(root, 'broken', 'node_modules');
  const good = join(root, 'good', 'node_modules');
  for (const base of [broken, good]) {
    await mkdir(join(base, 'sharp', 'lib'), { recursive: true });
    await writeFile(join(base, 'sharp', 'package.json'), JSON.stringify({ name: 'sharp', version: '0.35.5', main: 'lib/index.js' }));
  }
  await writeFile(join(broken, 'sharp', 'lib', 'index.js'), 'throw new Error("broken host copy");');
  await writeFile(join(good, 'sharp', 'lib', 'index.js'), 'module.exports = () => "good";');
  const sharp = loadHostSharp([broken, good]);
  assert.equal(sharp(), 'good');
});

test('loadHostSharp returns null when a host module exports something that is not callable', async () => {
  const root = await mkdtemp(join(tmpdir(), 'native-host-sharp-'));
  const base = join(root, 'odd', 'node_modules');
  await mkdir(join(base, 'sharp', 'lib'), { recursive: true });
  await writeFile(join(base, 'sharp', 'package.json'), JSON.stringify({ name: 'sharp', version: '0.35.5', main: 'lib/index.js' }));
  await writeFile(join(base, 'sharp', 'lib', 'index.js'), 'module.exports = { not: "a function" };');
  assert.equal(loadHostSharp([base]), null);
});

test('loadHostSharp returns null when no base has a sharp package', async () => {
  const root = await mkdtemp(join(tmpdir(), 'native-host-sharp-'));
  await mkdir(join(root, 'empty', 'node_modules'), { recursive: true });
  assert.equal(loadHostSharp([join(root, 'empty', 'node_modules'), join(root, 'missing')]), null);
});
