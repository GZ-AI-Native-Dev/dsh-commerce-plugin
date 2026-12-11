import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sanitizeVendoredManifests, verifyClosure, payloadNames } from '../pack-closure.mjs';

async function fixture(manifests) {
  const root = await mkdtemp(join(tmpdir(), 'pack-closure-'));
  const nodeModules = join(root, 'node_modules');
  await mkdir(nodeModules, { recursive: true });
  for (const [name, manifest] of Object.entries(manifests)) {
    const dir = join(nodeModules, name);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name, version: '0.0.0', ...manifest }));
  }
  return { root, nodeModules };
}

test('sanitation keeps declarations the payload satisfies and drops the rest', async () => {
  const { root, nodeModules } = await fixture({
    hyperframes: { optionalDependencies: { sharp: '^0.35.0' } },
    sharp: { optionalDependencies: { '@img/sharp-darwin-arm64': '0.35.5' } },
    ws: { peerDependencies: { bufferutil: '*' }, peerDependenciesMeta: { bufferutil: { optional: true } } },
  });
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'plugin', peerDependencies: { '@deepseek-ai/cordis': '>=4 <5' } }));
  const removed = await sanitizeVendoredManifests(nodeModules);
  assert.deepEqual(removed.sort(), [
    'sharp: optionalDependencies.@img/sharp-darwin-arm64',
    'ws: peerDependencies.bufferutil',
  ]);
  await verifyClosure(nodeModules, join(root, 'package.json'));
  const hyperframes = JSON.parse(await (await import('node:fs/promises')).readFile(join(nodeModules, 'hyperframes', 'package.json'), 'utf8'));
  assert.deepEqual(hyperframes.optionalDependencies, { sharp: '^0.35.0' }, 'a payload-satisfied optional dependency survives');
});

test('the closure gate refuses a declaration nothing in the payload can satisfy', async () => {
  const { root, nodeModules } = await fixture({ hyperframes: {} });
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'plugin', dependencies: { 'not-in-payload': '^1.0.0' } }));
  await assert.rejects(verifyClosure(nodeModules, join(root, 'package.json')), /not-in-payload/);
});

test('host singletons survive sanitation and satisfy the gate without being vendored', async () => {
  const { root, nodeModules } = await fixture({ '@deepseek-ai/schemastery': { peerDependencies: { '@deepseek-ai/cordis': '>=4 <5' } } });
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'plugin', peerDependencies: { '@deepseek-ai/cordis': '>=4 <5' } }));
  assert.deepEqual(await sanitizeVendoredManifests(nodeModules), []);
  const names = await payloadNames(nodeModules);
  assert.ok(names.has('@deepseek-ai/schemastery'));
  await verifyClosure(nodeModules, join(root, 'package.json'));
});

test('nested node_modules copies are sanitized too', async () => {
  const { root, nodeModules } = await fixture({ outer: {} });
  await mkdir(join(nodeModules, 'outer', 'node_modules', 'inner'), { recursive: true });
  await writeFile(join(nodeModules, 'outer', 'node_modules', 'inner', 'package.json'), JSON.stringify({ name: 'inner', optionalDependencies: { 'ghost-native-pack': '*' } }));
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'plugin' }));
  const removed = await sanitizeVendoredManifests(nodeModules);
  assert.deepEqual(removed, ['inner: optionalDependencies.ghost-native-pack']);
  const inner = JSON.parse(await (await import('node:fs/promises')).readFile(join(nodeModules, 'outer', 'node_modules', 'inner', 'package.json'), 'utf8'));
  assert.equal(inner.optionalDependencies, undefined);
});