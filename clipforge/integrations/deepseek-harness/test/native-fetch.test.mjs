import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { assetBases, digest, prepareNativeRuntime } from '../native-runtime.mjs';

const key = `${process.platform}-${process.arch}`;
const native = process.platform === 'linux' ? Buffer.from([127, 69, 76, 70, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 62, 0]) : Buffer.alloc(0);

async function fixture({ packed, sources }) {
  const root = await mkdtemp(join(tmpdir(), 'native-fetch-test-'));
  const assetName = `${digest(native)}.gz`;
  const media = Buffer.from('media fixture');
  const files = [{ path: 'media/ffmpeg', sha256: digest(media), executable: true }, { path: 'media/ffprobe', sha256: digest(media), executable: true }, { path: 'lib/binary', sha256: digest(native), native: true }];
  if (packed) {
    await mkdir(join(root, 'native-assets'));
    for (const f of files) await writeFile(join(root, 'native-assets', `${f.sha256}.gz`), gzipSync(Buffer.alloc(f.native ? native.length : media.length).fill(f.native ? native : media)));
  }
  await cp(new URL('../native', import.meta.url), join(root, 'native'), { recursive: true });
  const raw = JSON.stringify({ version: '9.9.9', targets: { [key]: { platform: process.platform, arch: process.arch, files } } });
  await writeFile(join(root, 'native-manifest.json'), raw);
  const cache = join(root, 'cache');
  const fetched = [];
  const fetchImpl = async url => { fetched.push(url); const hit = sources.find(([base]) => url.startsWith(base)); return hit ? new Response(gzipSync(url.endsWith(assetName) ? native : media)) : new Response('missing', { status: 404 }); };
  return { root, cache, fetched, fetchImpl, media, native };
}

test('the default sources are the plugin source alone, so a release carries no components', () => {
  assert.deepEqual(assetBases('9.9.9'), ['https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/plugins/native/9.9.9']);
  assert.deepEqual(assetBases('9.9.9', 'https://mirror.invalid/plugins'), ['https://mirror.invalid/plugins/native/9.9.9']);
});

test('packed installs read every asset locally and download nothing', async () => {
  const f = await fixture({ packed: true, sources: [] });
  try {
    const runtime = await prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/n'] });
    assert.deepEqual(f.fetched, []);
    assert.equal(await readFile(runtime.ffmpeg, 'utf8'), 'media fixture');
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('repository installs download each missing asset by digest and fall through to the next source', async () => {
  const f = await fixture({ packed: false, sources: [['https://b.invalid/v', 'b']] });
  try {
    const runtime = await prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: version => [`https://a.invalid/${version}`, 'https://b.invalid/v'] });
    assert.deepEqual(f.fetched.sort(), [digest(f.native), digest(f.media), digest(f.media)].flatMap(sha256 => [`https://a.invalid/9.9.9/${sha256}.gz`, `https://b.invalid/v/${sha256}.gz`]).sort());
    assert.equal(await readFile(runtime.ffmpeg, 'utf8'), 'media fixture');
    assert.ok((await readFile(join(runtime.directory, 'lib', 'binary'))).equals(native));
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('a download that does not match the manifest digest never becomes a runnable cache', async () => {
  const f = await fixture({ packed: false, sources: [] });
  try {
    const fetchImpl = async () => new Response(gzipSync(Buffer.from('tampered')));
    await assert.rejects(prepareNativeRuntime(f.root, f.cache, { fetchImpl, bases: () => ['https://a.invalid/9.9.9'] }), /checksum mismatch/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('unreachable sources report the missing asset and leave no cache behind', async () => {
  const f = await fixture({ packed: false, sources: [] });
  try {
    await assert.rejects(prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/9.9.9'] }), /could not be downloaded/);
    await assert.rejects(readFile(join(f.cache, '9.9.9-' + key + '-')));
  } finally { await rm(f.root, { recursive: true, force: true }); }
});
