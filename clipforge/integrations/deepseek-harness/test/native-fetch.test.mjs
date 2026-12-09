import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { archiveName, checksumsText, packArchive, readTar } from '../native-archive.mjs';
import { assetBases, digest, prepareNativeRuntime } from '../native-runtime.mjs';

const key = `${process.platform}-${process.arch}`;
const native = process.platform === 'linux' ? Buffer.from([127, 69, 76, 70, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 62, 0]) : Buffer.alloc(0);

async function fixture({ packed = false, sources = [], tampered = false, without = null } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'native-fetch-test-'));
  const media = Buffer.from('media fixture');
  const entries = [['media/ffmpeg', media], ['media/ffprobe', media], ['lib/binary', native]];
  const files = [{ path: 'media/ffmpeg', sha256: digest(media), executable: true }, { path: 'media/ffprobe', sha256: digest(media), executable: true }, { path: 'lib/binary', sha256: digest(native), native: true }];
  const name = archiveName('9.9.9', process.platform, process.arch);
  const archive = packArchive(entries.filter(([path]) => path !== without));
  await mkdir(join(root, 'native-assets'), { recursive: true });
  if (packed) await writeFile(join(root, 'native-assets', name), archive);
  await cp(new URL('../native', import.meta.url), join(root, 'native'), { recursive: true });
  // The fixture cares about the archive, not about a real image pipeline: a stub keeps the runtime loadable on a
  // machine that carries no sharp build for its platform.
  const stub = join(root, 'native', 'node_modules', 'sharp');
  await mkdir(stub, { recursive: true });
  await writeFile(join(stub, 'package.json'), JSON.stringify({ name: 'sharp', version: '0.0.0', main: 'index.js' }));
  await writeFile(join(stub, 'index.js'), 'module.exports = () => {};\n');
  const raw = JSON.stringify({ version: '9.9.9', targets: { [key]: { platform: process.platform, arch: process.arch, files, archive: { name, sha256: digest(archive) } } } });
  await writeFile(join(root, 'native-manifest.json'), raw);
  const cache = join(root, 'cache');
  const fetched = [];
  const fetchImpl = async url => { fetched.push(url); if (tampered) return new Response('tampered'); return url.endsWith(name) && sources.some(([base]) => url.startsWith(base)) ? new Response(archive) : new Response('missing', { status: 404 }); };
  return { root, cache, fetched, fetchImpl, media, native, name, archive };
}

test('the default sources are the plugin source alone, so a release carries no components', () => {
  assert.deepEqual(assetBases('9.9.9'), ['https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/plugins/native/9.9.9']);
  assert.deepEqual(assetBases('9.9.9', 'https://mirror.invalid/plugins'), ['https://mirror.invalid/plugins/native/9.9.9']);
});

test('each platform gets one archive named after the package, version, system and architecture, which system tar lists', async () => {
  const names = { 'win32-x64': 'windows_amd64', 'darwin-x64': 'darwin_amd64', 'darwin-arm64': 'darwin_arm64', 'linux-x64': 'linux_amd64', 'linux-arm64': 'linux_arm64' };
  for (const [platform, arch, suffix] of [['win32', 'x64'], ['darwin', 'x64'], ['darwin', 'arm64'], ['linux', 'x64'], ['linux', 'arm64']].map(([p, a]) => [p, a, names[`${p}-${a}`]]))
    assert.equal(archiveName('1.2.3', platform, arch), `dsh-clipforge-commerce_1.2.3_${suffix}.tar.gz`);
  const f = await fixture();
  try {
    const file = join(f.root, 'system.tar.gz');
    await writeFile(file, f.archive);
    assert.deepEqual(execFileSync('tar', ['-tzf', file], { encoding: 'utf8' }).trim().split('\n'), ['media/ffmpeg', 'media/ffprobe', 'lib/binary']);
    assert.deepEqual([...readTar(gunzipSync(f.archive))], [['media/ffmpeg', f.media], ['media/ffprobe', f.media], ['lib/binary', f.native]]);
    assert.equal(checksumsText([{ name: f.name, sha256: digest(f.archive) }]), `${digest(f.archive)}  ${f.name}\n`);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('packed installs read every asset locally and download nothing', async () => {
  const f = await fixture({ packed: true });
  try {
    const runtime = await prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/n'] });
    assert.deepEqual(f.fetched, []);
    assert.equal(await readFile(runtime.ffmpeg, 'utf8'), 'media fixture');
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('repository installs download the platform archive by name and fall through to the next source', async () => {
  const f = await fixture({ sources: [['https://b.invalid/v', 'b']] });
  try {
    const runtime = await prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: version => [`https://a.invalid/${version}`, 'https://b.invalid/v'] });
    assert.deepEqual(f.fetched, [`https://a.invalid/9.9.9/${f.name}`, `https://b.invalid/v/${f.name}`]);
    assert.equal(await readFile(runtime.ffmpeg, 'utf8'), 'media fixture');
    assert.ok((await readFile(join(runtime.directory, 'lib', 'binary'))).equals(native));
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('a download that does not match the manifest digest never becomes a runnable cache', async () => {
  const f = await fixture({ tampered: true });
  try {
    await assert.rejects(prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/9.9.9'] }), /checksum mismatch/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('an archive that lacks a file the manifest lists never becomes a runnable cache', async () => {
  const f = await fixture({ packed: true, without: 'lib/binary' });
  try {
    await assert.rejects(prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/9.9.9'] }), /has no lib\/binary/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('unreachable sources report the missing archive and leave no cache behind', async () => {
  const f = await fixture();
  try {
    await assert.rejects(prepareNativeRuntime(f.root, f.cache, { fetchImpl: f.fetchImpl, bases: () => ['https://a.invalid/9.9.9'] }), /could not be downloaded/);
    await assert.rejects(readFile(join(f.cache, '9.9.9-' + key + '-')));
  } finally { await rm(f.root, { recursive: true, force: true }); }
});
