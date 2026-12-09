import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { DEFAULT_REGISTRY, Updater, decodeOutput, failureLine, installLocation, launcherCandidates, manualCommand, normalizeRegistry, pickService, readPackument, updateStatus } from '../update.mjs';
import { buildIndex, buildRegistry, compareVersions, parseVersion } from '../registry.mjs';

const PACKUMENT = { 'dist-tags': { latest: '0.8.61' }, time: { '0.8.60': '2026-12-04T09:52:20.443Z', '0.8.61': '2026-12-06T02:00:00.000Z' }, versions: { '0.8.60': {}, '0.8.61': {} } };
const jsonFetch = (doc = PACKUMENT, status = 200) => async () => ({ ok: status === 200, status, json: async () => doc });

// A copy Harness installed into the `web` profile of a temporary home, with its manifest beside the entry.
async function installed(version = '0.8.60') {
  const home = await mkdtemp(join(tmpdir(), 'cf-update-'));
  const dir = join(home, 'profiles', 'web', 'node_modules', 'dsh-clipforge-commerce');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version }));
  return { home, dir, profileDir: join(home, 'profiles', 'web'), moduleUrl: pathToFileURL(join(dir, 'index.mjs')).href };
}

test('the profile a copy belongs to is read from where Harness installed it', () => {
  assert.deepEqual(installLocation(pathToFileURL('/home/u/.dsh/profiles/web/node_modules/.pnpm/dsh-clipforge-commerce@0.8.60/node_modules/dsh-clipforge-commerce/index.mjs').href), { profile: 'web', profileDir: '/home/u/.dsh/profiles/web' });
  assert.equal(installLocation(pathToFileURL('/root/video-make/clipforge/integrations/deepseek-harness/index.mjs').href), null, 'a source checkout has no profile to update');
});

test('a copy installed on Windows resolves its profile the same way', () => {
  const expected = { profile: 'web', profileDir: 'C:/Users/u/.dsh/profiles/web' };
  assert.deepEqual(installLocation('C:\\Users\\u\\.dsh\\profiles\\web\\node_modules\\dsh-clipforge-commerce\\index.mjs'), expected);
  assert.deepEqual(installLocation('C:\\Users\\u\\.dsh\\profiles\\web\\node_modules\\.pnpm\\dsh-clipforge-commerce@0.8.60\\node_modules\\dsh-clipforge-commerce\\index.mjs'), expected);
  assert.equal(installLocation('C:\\src\\deepseek-harness\\index.mjs'), null, 'a source checkout on Windows has no profile to update');
});

test('the Harness launcher of this process is used first, then a dsh on PATH, the explicit one before both', () => {
  const bin = '/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js';
  assert.deepEqual(launcherCandidates(bin, {}), [{ command: process.execPath, args: [bin], shell: false }, { command: 'dsh', args: [], shell: false }]);
  assert.deepEqual(launcherCandidates(undefined, { CLIPFORGE_DSH_BIN: '/tools/dsh.js' }).map(c => c.args[0]).slice(0, 1), ['/tools/dsh.js']);
  assert.equal(launcherCandidates('/usr/local/bin/dsh', {}).length, 1, 'an unrelated argv[1] is never executed');
  assert.equal(manualCommand({ profile: 'web' }, '0.8.61', DEFAULT_REGISTRY), `dsh plugin --profile web add -w dsh-clipforge-commerce@0.8.61 --registry ${DEFAULT_REGISTRY} --fetch-timeout 900000`);
  assert.equal(manualCommand(null, '0.8.61', DEFAULT_REGISTRY), '');
});

test('a manifest that is empty, truncated or missing leaves the version unknown instead of a failing read', async () => {
  const { dir, moduleUrl } = await installed();
  const updater = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), env: {} });
  assert.equal(await updater.current, '0.8.60');
  for (const content of ['', '{"name":"dsh-clipforge-commerce","version":', '{}']) {
    await writeFile(join(dir, 'package.json'), content);
    assert.equal(await updater.readCurrent(), null, JSON.stringify(content));
  }
  await rm(join(dir, 'package.json'));
  assert.equal(await updater.readCurrent(), null);
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.62' }));
  assert.equal(await updater.readCurrent(), '0.8.62');
  assert.equal(updateStatus(PACKUMENT, null).hasUpdate, false, 'with the installed version unknown no update is offered');
});

test('a newer latest is an update; the same, an older or a malformed one is none', () => {
  assert.deepEqual(updateStatus(PACKUMENT, '0.8.60'), { current: '0.8.60', latest: '0.8.61', hasUpdate: true, publishedAt: '2026-12-06T02:00:00.000Z', newer: [{ version: '0.8.61', publishedAt: '2026-12-06T02:00:00.000Z' }] });
  assert.deepEqual(updateStatus(PACKUMENT, '0.8.61').newer, [], 'nothing is listed above the installed version');
  assert.equal(updateStatus(PACKUMENT, null).newer.length, 0);
  assert.deepEqual(updateStatus({ ...PACKUMENT, versions: { '0.8.59': {}, '0.8.60': {}, '0.8.61': {}, 'next': {} }, time: {} }, '0.8.60').newer, [{ version: '0.8.61', publishedAt: null }], 'only releases newer than the installed one are listed, and a malformed version is left out');
  const many = Object.fromEntries(['0.8.1', ...Array.from({ length: 9 }, (_, index) => `0.8.${index + 2}`)].map(release => [release, {}]));
  assert.deepEqual(updateStatus({ ...PACKUMENT, versions: many, time: {} }, '0.8.1').newer.map(release => release.version), ['0.8.10', '0.8.9', '0.8.8', '0.8.7', '0.8.6'], 'the newest releases come first and the list is capped');
  assert.equal(updateStatus(PACKUMENT, '0.8.61').hasUpdate, false);
  assert.equal(updateStatus({ 'dist-tags': { latest: '0.8.60' } }, '0.8.61').hasUpdate, false);
  assert.equal(updateStatus({ 'dist-tags': { latest: 'next' } }, '0.8.60').latest, null);
  assert.equal(updateStatus({}, '0.8.60').hasUpdate, false);
  assert.equal(parseVersion('1.2.3-beta.10') && compareVersions('1.2.3-beta.10', '1.2.3-beta.9') > 0, true);
  assert.equal(parseVersion('v1.2.3'), null);
});

test('the registry is read once per cache window and again after it, from whichever registry is configured', async () => {
  const { moduleUrl } = await installed();
  let calls = 0, now = 1_000_000;
  const updater = new Updater({ registry: 'https://registry.example/plugins/', moduleUrl, fetchImpl: async () => { calls++; return jsonFetch()(); }, now: () => now });
  assert.equal((await updater.check()).hasUpdate, true);
  assert.equal((await updater.check()).latest, '0.8.61');
  assert.equal(calls, 1);
  now += 11 * 60 * 1000;
  await updater.check();
  assert.equal(calls, 2);
  assert.equal((await updater.check()).profile, 'web');
  await assert.rejects(readPackument('https://registry.example', { fetchImpl: jsonFetch(PACKUMENT, 503) }), /HTTP 503/);
  assert.throws(() => normalizeRegistry('https://registry.example/a;b'), /插件源地址无效/);
  assert.equal(normalizeRegistry('https://registry.example/'), 'https://registry.example');
});

test('the update runs Harness\'s own plugin command in the profile directory and verifies what pnpm placed', async () => {
  const { profileDir, dir, moduleUrl } = await installed();
  const runs = [];
  const updater = new Updater({ registry: 'https://registry.example/plugins/registry', moduleUrl, fetchImpl: jsonFetch(), argv1: '/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', env: {},
    runner: async (command, args, options) => {
      runs.push({ command, args, options });
      await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.61' }));
      return { code: 0, output: 'Done in 40s using pnpm v11.25.0' };
    } });
  assert.equal((await updater.install('0.8.61')).state, 'installing', 'the call returns while the download runs');
  assert.equal((await updater.status()).state, 'installing');
  const done = await updater.operation;
  assert.equal(done.state, 'succeeded'); assert.equal(done.message, ''); assert.equal(done.manualCommand, undefined);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].command, process.execPath);
  assert.deepEqual(runs[0].args, ['/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', 'plugin', '--profile', 'web', 'add', '-w', 'dsh-clipforge-commerce@0.8.61', '--registry', 'https://registry.example/plugins/registry', '--fetch-timeout', '900000']);
  assert.equal(runs[0].options.cwd, profileDir);
  assert.equal((await updater.check()).hasUpdate, false, 'the next check reads the installed version');
  assert.equal((await updater.check()).current, '0.8.61');
});

test('a refused, failed or unfindable install reports why and how to finish by hand', async () => {
  const source = new Updater({ registry: 'https://registry.example', moduleUrl: pathToFileURL('/src/index.mjs').href, fetchImpl: jsonFetch() });
  await assert.rejects(source.install('0.8.61'), error => /不在 Harness 的 profile 目录中/.test(error.message) && error.message.includes('/src'));
  const { moduleUrl, dir, profileDir } = await installed();
  assert.equal(manualCommand({ profile: 'desktop' }, '0.8.61', DEFAULT_REGISTRY).includes('--profile desktop'), true, 'the desktop manual command targets the app profile');
  const updater = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), env: {} });
  await assert.rejects(updater.install('0.9.0'), /插件源上没有 0.9.0/);
  await assert.rejects(updater.install('latest; rm -rf /'), /版本号格式不正确/);
  await assert.rejects(updater.install('0.8.61', { isBusy: () => true }), /有任务正在生成/);

  const failed = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), env: {}, runner: async () => ({ code: 1, output: 'Progress: done\n' + 'x'.repeat(700) + '\nERR_PNPM_FETCH_404 GET https://registry.example/x: File not found - 404' }) });
  assert.equal((await failed.install('0.8.61')).state, 'installing');
  const state = await failed.operation;
  assert.equal(state.state, 'failed');
  assert.equal(state.message, 'ERR_PNPM_FETCH_404 GET https://registry.example/x: File not found - 404');
  assert.equal(state.manualCommand, 'dsh plugin --profile web add -w dsh-clipforge-commerce@0.8.61 --registry https://registry.example --fetch-timeout 900000');
  await updater.install('0.8.61');
  const missing = await updater.operation;
  assert.match(missing.message, /当前 Harness 没有插件管理器，也找不到 dsh 命令行/);

  const unchanged = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), env: {}, runner: async () => ({ code: 0, output: 'Done' }) });
  await unchanged.install('0.8.61');
  assert.match((await unchanged.operation).message, /安装的仍是 0.8.60/);

  const cause = 'x'.repeat(9000) + '\n[WARN] GET https://registry.example/dsh-clipforge-commerce-0.8.61-universal.tgz error (ERR_PNPM_TARBALL_INTEGRITY). Will retry in 1 minute. 1 retries left.\n' + '[ERR_PNPM_TARBALL_INTEGRITY] Got unexpected checksum for "https://registry.example/dsh-clipforge-commerce-0.8.61-universal.tgz".\nIf you trust the new content, re-run.\ndsh: pnpm failed in profile directory /tmp/home/profiles/web';
  const verbose = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), env: {}, runner: async () => ({ code: 1, output: cause }) });
  await verbose.install('0.8.61');
  assert.equal((await verbose.operation).message, '[ERR_PNPM_TARBALL_INTEGRITY] Got unexpected checksum for "https://registry.example/dsh-clipforge-commerce-0.8.61-universal.tgz".');
  assert.equal(failureLine('Done\nno network'), 'no network', 'without an error line the last line is shown');
  assert.equal(failureLine(''), '');
});

test('the static registry lists each installable release with its digests and a Harness index pointing at the same files', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'cf-dist-'));
  try {
    const stage = await mkdtemp(join(tmpdir(), 'cf-stage-'));
    await mkdir(join(stage, 'package'));
    const manifest = { name: 'dsh-clipforge-commerce', version: '0.8.60', description: 'ad', author: 'A', engines: { node: '>=22.19' }, dsh: { bundle: { patch: './cordis.patch.yml' } }, dependencies: { yaml: '2.8.2' }, bundledDependencies: ['yaml'] };
    const write = async (value, file) => { await writeFile(join(stage, 'package', 'package.json'), JSON.stringify({ ...manifest, version: value })); execFileSync('tar', ['-czf', join(dist, file), '-C', stage, 'package']); await writeFile(join(dist, `${file}.sha256`), 'x'); };
    await write('0.8.60', 'dsh-clipforge-commerce-0.8.60-universal.tgz');
    await writeFile(join(stage, 'package', 'package.json'), JSON.stringify({ ...manifest, version: '0.8.61', dependencies: undefined }));
    execFileSync('tar', ['-czf', join(dist, 'dsh-clipforge-commerce-0.8.61-universal.tgz'), '-C', stage, 'package']);
    const out = join(dist, 'site');
    const { releases, skipped } = await buildRegistry({ dist, out, base: 'https://cdn.example/plugins' });
    assert.deepEqual(releases.map(r => r.version), ['0.8.61']);
    assert.deepEqual(skipped.map(r => r.version), ['0.8.60'], 'a release that still declares dependencies would make pnpm ask the registry for them');
    const doc = JSON.parse(await readFile(join(out, 'registry', 'dsh-clipforge-commerce'), 'utf8'));
    assert.equal(doc['dist-tags'].latest, '0.8.61');
    assert.equal(doc.time['0.8.61'], releases[0].publishedAt);
    const bytes = await readFile(join(dist, 'dsh-clipforge-commerce-0.8.61-universal.tgz')), sha1 = createHash('sha1').update(bytes).digest('hex'), sha512 = createHash('sha512').update(bytes).digest('base64');
    assert.deepEqual(doc.versions['0.8.61'].dist, { tarball: 'https://cdn.example/plugins/dsh-clipforge-commerce-0.8.61-universal.tgz', shasum: sha1, integrity: `sha512-${sha512}` });
    assert.equal(doc.versions['0.8.61'].dependencies, undefined);
    assert.equal(doc.versions['0.8.61'].dsh.bundle.patch, './cordis.patch.yml');
    const index = JSON.parse(await readFile(join(out, 'index.json'), 'utf8'));
    assert.equal(buildIndex(releases, 'https://cdn.example/plugins', { icon: 'i.svg' }).plugins[0].icon, 'i.svg');
    assert.equal(index.format, 1);
    assert.deepEqual(index.plugins[0].versions, [{ version: '0.8.61', publishTimestamp: Math.floor(Date.parse(releases[0].publishedAt) / 1000), source: { type: 'npm', registry: 'https://cdn.example/plugins/registry' } }]);
    assert.deepEqual((await readdir(dist)).sort(), ['dsh-clipforge-commerce-0.8.60-universal.tgz', 'dsh-clipforge-commerce-0.8.60-universal.tgz.sha256', 'dsh-clipforge-commerce-0.8.61-universal.tgz', 'site']);
    await assert.rejects(buildRegistry({ dist: join(dist, 'empty'), out, write: false }), /ENOENT/);
    const { files } = await buildRegistry({ dist, out: join(dist, 'none'), base: 'https://cdn.example/plugins', write: false });
    assert.deepEqual([...files.keys()], ['registry/dsh-clipforge-commerce', 'index.json']);
    assert.equal((await readdir(dist)).includes('none'), false);
  } finally { await rm(dist, { recursive: true, force: true }); }
});

const REGISTRY = 'https://registry.example/plugins/registry';
const TARBALL = Buffer.from('the archive of 0.8.61');
const INTEGRITY = `sha512-${createHash('sha512').update(TARBALL).digest('base64')}`;
const PACKED = { 'dist-tags': { latest: '0.8.61' }, versions: { '0.8.60': {}, '0.8.61': { dist: { tarball: `${REGISTRY}/dsh-clipforge-commerce-0.8.61-universal.tgz`, integrity: INTEGRITY } } } };
const APPLIED = { changed: true, application: 'applied', stage: 'enable', target: 'dsh-clipforge-commerce@0.8.61', version: '0.8.61' };
const RESTART = { changed: true, application: 'restart-required', restartReason: 'no-hmr', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', version: '0.8.61' };
const ALREADY = { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'already-installed', diagnostic: 'is already a dependency' } };
const REMOVED = { changed: true, application: 'applied', stage: 'remove', target: 'dsh-clipforge-commerce' };
const REFUSED = { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'invalid-spec', diagnostic: 'dsh-clipforge-commerce is installed neither from a registry under its own name nor from a Git commit' } };

// The registry as a fetch sees it: the packument as JSON, the archive as a stream of bytes.
function serving(doc = PACKED, { bytes = TARBALL, status = 200 } = {}) {
  return async url => url.endsWith('.tgz')
    ? { ok: status === 200, status, headers: { get: () => String(bytes.length) }, body: ReadableStream.from([bytes]) }
    : { ok: true, status: 200, json: async () => doc };
}

// Harness's plugin manager as the Host of 0.2.2+ exposes it, with a copy of 0.8.60 from `source` installed. Each
// install answers the next entry of `results`; one that succeeds writes that version where the copy is installed.
async function managed(results, { source = 'dsh-clipforge-commerce@0.8.60', fetchImpl = serving() } = {}) {
  const { profileDir, dir, moduleUrl } = await installed();
  const calls = [];
  let installs = 0;
  const pluginManager = {
    listBundles: async () => [{ name: 'dsh-clipforge-commerce', installed: true, removable: true, enabled: true, version: '0.8.60', source, availability: 'profile' }],
    installBundle: async (spec, options) => {
      calls.push([spec, options]);
      const result = results[Math.min(installs, results.length - 1)];
      installs += 1;
      if (['applied', 'restart-required'].includes(result.application)) {
        await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: String(spec).match(/\d+\.\d+\.\d+/u)[0] }));
      }
      return result;
    },
    removeBundle: async name => { calls.push(['remove', name]); return REMOVED; },
    setBundleEnabled: async (name, enabled) => { calls.push(['enable', name, enabled]); return { ...APPLIED, target: `${name}@0.8.60` }; },
    runPnpm: async args => { calls.push(['pnpm', ...args]); return { exitCode: 0 }; },
  };
  const updater = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl, services: { pluginManager },
    runner: async () => { throw new Error('the command line is not used while the plugin manager is there'); } });
  return { updater, calls, profileDir, dir, moduleUrl, packages: join(profileDir, '..', '..', 'clipforge-packages') };
}
const archiveOf = (packages, version) => join(packages, `dsh-clipforge-commerce-${version}-universal.tgz`);

test('the new version is downloaded and checked whole while the old one keeps running, then installed from the file on disk', async () => {
  const live = await managed([APPLIED]);
  let progress = 0;
  live.updater.fetchImpl = serving(PACKED);
  await live.updater.install('0.8.61');
  const done = await live.updater.operation;
  assert.deepEqual([done.state, done.target, done.restart, done.acknowledged, done.message], ['succeeded', '0.8.61', false, false, '']);
  assert.deepEqual(done.steps, ['checking', 'downloading', 'installing']);
  assert.equal(done.manualCommand, undefined);
  assert.deepEqual(live.calls, [[archiveOf(live.packages, '0.8.61'), { saveExact: true, enabled: true }]], 'nothing is installed before the archive is on disk, and no registry is named for the file on disk');
  assert.equal(await readFile(archiveOf(live.packages, '0.8.61'), 'utf8'), 'the archive of 0.8.61');
  assert.equal((await live.updater.check()).current, '0.8.61', 'the next check reads the version that was installed');

  const restart = await managed([RESTART]);
  await restart.updater.install('0.8.61');
  assert.equal((await restart.updater.operation).restart, true, 'a profile without HMR is told the new version waits for a restart');
});

test('under HMR, where a running copy is installed over only once it is removed, the lockfile is checked against the plugin\'s registry, then the old one is removed and the new one installed', async () => {
  const swap = await managed([ALREADY, APPLIED]);
  await swap.updater.install('0.8.61');
  const done = await swap.updater.operation;
  assert.deepEqual([done.state, done.restart], ['succeeded', false]);
  assert.deepEqual(done.steps, ['checking', 'downloading', 'installing', 'removing', 'installing']);
  assert.deepEqual(swap.calls, [
    [archiveOf(swap.packages, '0.8.61'), { saveExact: true, enabled: true }],
    ['pnpm', 'install', '--prefer-offline', '--frozen-lockfile', `--registry=${REGISTRY}`],
    ['remove', 'dsh-clipforge-commerce'],
    [archiveOf(swap.packages, '0.8.61'), { saveExact: true, enabled: true }],
  ]);
  assert.equal(swap.calls.every(([spec]) => typeof spec === 'string' && !spec.includes('\\')), true, 'the archive is named the way pnpm reads a path on every platform');
});

const NOT_FOUND = { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'operation-error', diagnostic: 'Progress: resolved 1\nERR_PNPM_FETCH_404 GET https://registry.npmmirror.com/dsh-clipforge-commerce: Not Found - 404' } };
const OTHER_NOT_FOUND = { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_FETCH_404 GET https://registry.example/plugins/registry/@xmanrui%2Fdsh-im: Not Found - 404' } };

test('a profile that does not answer for the file on disk gets the plugin\'s own registry named next; one that answers for neither reports the last refusal', async () => {
  const alone = await managed([NOT_FOUND, APPLIED]);
  await alone.updater.install('0.8.61');
  const done = await alone.updater.operation;
  assert.deepEqual([done.state, done.message], ['succeeded', '']);
  assert.deepEqual(done.steps, ['checking', 'downloading', 'installing'], 'a second attempt is not a second step');
  assert.deepEqual(alone.calls, [
    [archiveOf(alone.packages, '0.8.61'), { saveExact: true, enabled: true }],
    [archiveOf(alone.packages, '0.8.61'), { saveExact: true, enabled: true, registry: REGISTRY }],
  ]);

  const mixed = await managed([NOT_FOUND, OTHER_NOT_FOUND]);
  await mixed.updater.install('0.8.61');
  await mixed.updater.operation;
  assert.deepEqual(mixed.calls.map(([, options]) => options.registry), [undefined, REGISTRY]);
  assert.equal((await mixed.updater.status()).message, `Harness 未能安装 0.8.61，0.8.60 未被改动：${failureLine(OTHER_NOT_FOUND.error.diagnostic)}`);
  assert.equal(JSON.parse(await readFile(join(mixed.dir, 'package.json'), 'utf8')).version, '0.8.60', 'the installed copy is not replaced');
});

test('a removal Harness cannot finish leaves the old version installed and switched back on, and says why', async () => {
  const stuck = await managed([ALREADY]);
  stuck.updater.services.pluginManager.removeBundle = async () => ({ changed: false, application: 'failed', stage: 'remove', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_META_FETCH_404 GET https://registry.npmjs.org/dsh-clipforge-commerce: Not Found - 404' } });
  await stuck.updater.install('0.8.61');
  const state = await stuck.updater.operation;
  assert.deepEqual([state.state, state.broken], ['failed', false]);
  assert.equal(state.message, 'Harness 未能停止 0.8.60，插件未被改动：ERR_PNPM_META_FETCH_404 GET https://registry.npmjs.org/dsh-clipforge-commerce: Not Found - 404');
  assert.deepEqual(stuck.calls.slice(-1), [['enable', 'dsh-clipforge-commerce', true]], 'the copy that was stopped is switched on again');
  assert.equal(JSON.parse(await readFile(join(stuck.dir, 'package.json'), 'utf8')).version, '0.8.60');

  const bare = await managed([REFUSED]);
  await bare.updater.install('0.8.61');
  assert.equal((await bare.updater.operation).message, 'Harness 未能安装 0.8.61，0.8.60 未被改动：dsh-clipforge-commerce is installed neither from a registry under its own name nor from a Git commit');

  const noRemoval = await managed([ALREADY]);
  delete noRemoval.updater.services.pluginManager.removeBundle;
  delete noRemoval.updater.services.pluginManager.setBundleEnabled;
  await noRemoval.updater.install('0.8.61');
  assert.equal((await noRemoval.updater.operation).message, 'Harness 未能安装 0.8.61，0.8.60 未被改动：is already a dependency');
  assert.equal(noRemoval.calls.some(call => call[0] === 'remove'), false);
});

test('an archive that cannot be fetched or that fails its check is never installed', async () => {
  const missing = await managed([APPLIED], { fetchImpl: serving(PACKED, { status: 404 }) });
  await missing.updater.install('0.8.61');
  assert.equal((await missing.updater.operation).message, '下载安装包失败：HTTP 404');
  assert.deepEqual(missing.calls, []);

  const tampered = await managed([APPLIED], { fetchImpl: serving(PACKED, { bytes: Buffer.from('another archive') }) });
  await tampered.updater.install('0.8.61');
  assert.equal((await tampered.updater.operation).message, '下载的安装包与插件源公布的校验值不一致');
  assert.deepEqual(tampered.calls, []);
  assert.deepEqual((await readdir(tampered.packages)).filter(name => name.includes('0.8.61')), [], 'a file that failed its check is not kept');
});

test('when the removed copy cannot be replaced it is installed again from the archive kept for it, and the copy that loads in its place reports why, once', async () => {
  const { updater, calls, profileDir, packages, moduleUrl } = await managed([ALREADY,
    { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'operation-error', diagnostic: 'Progress: resolved 1\nERR_PNPM_FETCH_404 GET https://registry.example/x.tgz: File not found - 404\nProgress: done' } },
    { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_FETCH_404 GET https://registry.example/y.tgz: File not found - 404' } },
    APPLIED]);
  await mkdir(packages, { recursive: true });
  await writeFile(archiveOf(packages, '0.8.60'), 'the archive of 0.8.60');
  // The copy that loads in place of the removed one is a fresh Updater, and it can load before the outcome is written.
  const reloaded = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await updater.install('0.8.61');
  const done = await updater.operation;
  assert.equal(done.message, 'Harness 未能安装 0.8.61：ERR_PNPM_FETCH_404 GET https://registry.example/y.tgz: File not found - 404；已恢复到 0.8.60');
  assert.deepEqual(done.steps, ['checking', 'downloading', 'installing', 'removing', 'installing', 'restoring']);
  const registryOf = call => call[0] === 'pnpm' ? call.find(arg => String(arg).startsWith('--registry='))?.slice('--registry='.length) : call[1]?.registry;
  assert.deepEqual(calls.map(call => [String(call[0]).slice(-21), registryOf(call)]), [
    ['-0.8.61-universal.tgz', undefined], ['pnpm', REGISTRY], ['remove', undefined],
    ['-0.8.61-universal.tgz', undefined], ['-0.8.61-universal.tgz', REGISTRY],
    ['-0.8.60-universal.tgz', undefined],
  ], 'the copy goes back from the file kept for it, again with no registry named first');
  assert.equal(JSON.parse(await readFile(join(profileDir, 'node_modules', 'dsh-clipforge-commerce', 'package.json'), 'utf8')).version, '0.8.60');
  await reloaded.notice;
  assert.equal(reloaded.state.state, 'idle');
  assert.equal((await reloaded.status()).state, 'failed');
  assert.deepEqual([reloaded.state.target, reloaded.state.message], ['0.8.61', 'Harness 未能安装 0.8.61：ERR_PNPM_FETCH_404 GET https://registry.example/y.tgz: File not found - 404；已恢复到 0.8.60']);
  assert.equal((await readdir(profileDir)).includes('.dsh-clipforge-commerce-update.json'), false, 'the outcome is reported once');
  const again = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await again.notice;
  assert.equal(again.state.state, 'idle');
});

test('a copy with no archive kept for it is put back from the registry under the version it had', async () => {
  const { updater, calls } = await managed([ALREADY, { changed: false, application: 'failed', stage: 'install', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_TARBALL_INTEGRITY' } },
    { changed: false, application: 'failed', stage: 'install', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_TARBALL_INTEGRITY' } }, APPLIED]);
  await updater.install('0.8.61');
  assert.equal((await updater.operation).message, 'Harness 未能安装 0.8.61：ERR_PNPM_TARBALL_INTEGRITY；已恢复到 0.8.60');
  assert.equal(calls.at(-1)[0], 'dsh-clipforge-commerce@0.8.60');
  assert.equal(calls.at(-1)[1].registry, REGISTRY);

  const lost = await managed([ALREADY, { changed: false, application: 'failed', stage: 'install', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_TARBALL_INTEGRITY' } },
    { changed: false, application: 'failed', stage: 'install', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_TARBALL_INTEGRITY' } },
    { changed: false, application: 'failed', stage: 'install', error: { code: 'operation-error', diagnostic: 'ERR_PNPM_NO_MATCHING_VERSION' } }]);
  await lost.updater.install('0.8.61');
  const state = await lost.updater.operation;
  assert.equal(state.broken, true);
  assert.match(state.message, /^Harness 未能安装 0\.8\.61，0\.8\.60 也未能恢复。请在 Harness 的「插件」页选择「添加插件」，用本地安装包重新安装：.*dsh-clipforge-commerce-0\.8\.61-universal\.tgz$/);
});

test('every look at the version list is a fresh request, so a release made moments ago is not hidden by a copy kept along the way', async () => {
  const asked = [];
  const doc = await readPackument('https://registry.example/plugins/registry', { fetchImpl: async (url, options) => { asked.push([url, options]); return jsonFetch()(); } });
  assert.ok(doc.versions);
  assert.match(asked[0][0], /^https:\/\/registry\.example\/plugins\/registry\/dsh-clipforge-commerce\?t=\d+$/);
  assert.equal(asked[0][1].cache, 'no-store');
});

test('the copy that loads in place of one an update removed follows the update until it ends, and drops one another process left unfinished', async () => {
  const { profileDir, moduleUrl } = await installed();
  const record = join(profileDir, '.dsh-clipforge-commerce-update.json');
  await writeFile(record, JSON.stringify({ state: 'installing', target: '0.8.61', from: '0.8.60', step: 'installing', steps: ['checking', 'downloading', 'removing', 'installing'], pid: process.pid }));
  const reloaded = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await reloaded.notice;
  assert.deepEqual([reloaded.state.state, reloaded.state.step, reloaded.state.pid], ['installing', 'installing', undefined]);
  assert.equal((await readdir(profileDir)).includes('.dsh-clipforge-commerce-update.json'), true, 'an update still running is read again');
  await writeFile(record, JSON.stringify({ state: 'succeeded', target: '0.8.61', from: '0.8.60', restart: false, acknowledged: false, steps: ['checking', 'downloading', 'removing', 'installing'], pid: process.pid }));
  const done = await reloaded.status();
  assert.deepEqual([done.state, done.target, done.acknowledged, done.restart], ['succeeded', '0.8.61', false, false]);
  assert.equal((await readdir(profileDir)).includes('.dsh-clipforge-commerce-update.json'), false, 'the outcome is reported once');
  assert.equal((await reloaded.acknowledge()).acknowledged, true);
  const recordAfterDismissal = JSON.parse(await readFile(record, 'utf8'));
  assert.deepEqual([recordAfterDismissal.state, recordAfterDismissal.acknowledged], ['succeeded', true], 'the dismissal is recorded for a copy that loads after a restart');
  const restarted = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await restarted.notice;
  assert.deepEqual([restarted.state.state, restarted.state.acknowledged], ['succeeded', true], 'the outcome is still known, as one already dismissed');

  await writeFile(record, JSON.stringify({ state: 'installing', target: '0.8.61', pid: 0 }));
  const next = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await next.notice;
  assert.equal(next.state.state, 'idle');
  assert.equal((await readdir(profileDir)).includes('.dsh-clipforge-commerce-update.json'), false);

  const direct = new Updater({ registry: REGISTRY, moduleUrl, fetchImpl: serving() });
  await writeFile(record, JSON.stringify({ state: 'succeeded', target: '0.8.61', acknowledged: false, steps: ['checking'], pid: 0 }));
  assert.equal((await direct.status()).state, 'succeeded', 'an outcome written after this copy loaded is read by its next status');
});

test('without the plugin manager the update runs Harness\'s own plugin command in the profile directory', async () => {
  const { moduleUrl, dir } = await installed();
  const runs = [];
  const updater = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), argv1: '/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', env: {},
    runner: async (command, args) => {
      runs.push(args);
      if (!command) return { notFound: true, output: '', code: 1 };
      await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.61' }));
      return { code: 0, output: 'Done' };
    } });
  await updater.install('0.8.61');
  const done = await updater.operation;
  assert.equal(done.state, 'succeeded');
  assert.deepEqual(runs, [['/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', 'plugin', '--profile', 'web', 'add', '-w', 'dsh-clipforge-commerce@0.8.61', '--registry', 'https://registry.example', '--fetch-timeout', '900000']]);

  const old = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), argv1: '/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', env: {},
    runner: async () => ({ notFound: true, output: '', code: 1 }) });
  await old.install('0.8.61');
  assert.match((await old.operation).message, /当前 Harness 没有插件管理器，也找不到 dsh 命令行/);
});

test('the output of a command run through cmd.exe is read in its own code page', () => {
  const gbk = Buffer.from('276473682720b2bbcac7c4dab2bfbbf2cde2b2bfc3fcc1eea3acd2b2b2bbcac7bfc9d4cbd0d0b5c4b3ccd0f2', 'hex');
  assert.equal(decodeOutput(gbk), "'dsh' 不是内部或外部命令，也不是可运行的程序");
  assert.equal(decodeOutput(Buffer.from('Done in 641ms')), 'Done in 641ms');
  assert.equal(decodeOutput(null), '');
});

test('pickService reads Cordis optional services the way the Host exposes them', () => {
  assert.equal(pickService({ get: name => name === 'desktopPnpm' ? 'svc' : undefined }, 'desktopPnpm'), 'svc');
  assert.equal(pickService({ desktopProfiles: 'plain' }, 'desktopProfiles'), 'plain');
  assert.equal(pickService({ get: () => { throw new Error('not ready'); } }, 'desktopPnpm'), undefined);
});
