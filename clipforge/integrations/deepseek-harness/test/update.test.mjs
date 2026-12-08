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
  assert.deepEqual(updateStatus(PACKUMENT, '0.8.60'), { current: '0.8.60', latest: '0.8.61', hasUpdate: true, publishedAt: '2026-12-06T02:00:00.000Z' });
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

// Harness's plugin manager as the Host of 0.2.2+ exposes it: `updateBundle` installs with the Host's own package
// manager (the bundled pnpm of the Desktop app included) and reports how the new version was applied.
async function managed(updateBundle, services = pluginManager => ({ pluginManager })) {
  const { profileDir, dir, moduleUrl } = await installed();
  const runs = [];
  const servicesOf = () => {
    const pluginManager = {
      installed: [],
      updateBundle: async (...args) => {
        runs.push(args);
        return updateBundle(...args, async version => writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version })));
      },
      cancelInstall: async () => ({ status: 'not-running' }),
    };
    return services(pluginManager);
  };
  const updater = new Updater({ registry: 'https://registry.example/plugins/registry', moduleUrl, fetchImpl: jsonFetch(), services: servicesOf,
    runner: async () => { throw new Error('the command line is not used while the plugin manager is there'); } });
  return { updater, runs, profileDir, manager: () => servicesOf().pluginManager };
}

test('with Harness\'s plugin manager the update is delegated to it, and under HMR the new version is live at once', async () => {
  const applied = change => ({ changed: true, application: 'applied', stage: 'enable', target: 'dsh-clipforge-commerce@0.8.61', version: '0.8.61' });
  const { updater, runs } = await managed(async (name, version, { registry, requestId }, write) => {
    assert.equal(typeof requestId, 'string');
    await write(version);
    return { from: '0.8.60', to: version, step: 'install', result: applied() };
  });
  await updater.install('0.8.61');
  const done = await updater.operation;
  assert.equal(done.state, 'succeeded'); assert.equal(done.target, '0.8.61'); assert.equal(done.restart, false);
  assert.equal(done.manualCommand, undefined);
  assert.deepEqual(runs, [['dsh-clipforge-commerce', '0.8.61', { registry: 'https://registry.example/plugins/registry', requestId: runs[0][2].requestId }]]);
  assert.equal((await updater.check()).current, '0.8.61', 'the next check reads the version the manager installed');
});

test('a profile without HMR is told the new version waits for a restart', async () => {
  const { updater } = await managed(async (name, version, options, write) => {
    await write(version);
    return { from: '0.8.60', to: version, step: 'install', result: { changed: true, application: 'restart-required', restartReason: 'no-hmr', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', version } };
  });
  await updater.install('0.8.61');
  assert.equal((await updater.operation).restart, true);
});

test('a failed update reports the manager\'s reason, whether the old version was put back, and the command to run by hand', async () => {
  const { updater } = await managed(async () => ({ from: '0.8.60', to: '0.8.61', step: 'install',
    result: { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'operation-error' },
      packageResult: { exitCode: 1, output: 'Progress: done\nERR_PNPM_TARBALL_INTEGRITY Got unexpected checksum' } },
    restore: { changed: true, application: 'applied', stage: 'enable', target: 'dsh-clipforge-commerce@0.8.60' } }));
  await updater.install('0.8.61');
  const state = await updater.operation;
  assert.equal(state.state, 'failed');
  assert.equal(state.message, 'Harness 插件管理器未能完成安装：ERR_PNPM_TARBALL_INTEGRITY Got unexpected checksum；已装回 0.8.60');
  assert.equal(state.manualCommand, 'dsh plugin --profile web add -w dsh-clipforge-commerce@0.8.61 --registry https://registry.example/plugins/registry --fetch-timeout 900000');

  const refused = await managed(async () => ({ from: '0.8.60', to: '0.8.61', step: 'check',
    result: { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'incompatible-version', diagnostic: 'requires dsh >=0.3.0' } } }));
  await refused.updater.install('0.8.61');
  assert.equal((await refused.updater.operation).message, 'Harness 插件管理器未能完成安装：requires dsh >=0.3.0');

  // Under HMR the manager removes the old version first; when it cannot put it back (it asks the registry of the
  // process that installed the copy, and a copy installed before this start has none) the plugin does it itself.
  const reinstalled = [];
  const lost = await managed(async () => ({ from: '0.8.60', to: '0.8.61', step: 'install',
    result: { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'operation-error' }, packageResult: { exitCode: 1, output: 'ERR_PNPM_TARBALL_INTEGRITY' } },
    restore: { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.60', error: { code: 'operation-error' } } }),
  manager => ({ pluginManager: { ...manager, installBundle: async (...args) => { reinstalled.push(args); return { changed: true, application: 'applied', stage: 'enable', target: 'dsh-clipforge-commerce@0.8.60' }; } } }));
  await lost.updater.install('0.8.61');
  assert.equal((await lost.updater.operation).message, 'Harness 插件管理器未能完成安装：ERR_PNPM_TARBALL_INTEGRITY；已装回 0.8.60');
  assert.deepEqual(reinstalled, [['dsh-clipforge-commerce@0.8.60', { registry: 'https://registry.example/plugins/registry', enabled: true, saveExact: true }]]);

  const cancelled = await managed(async () => ({ from: '0.8.60', to: '0.8.61', step: 'install',
    result: { changed: false, application: 'cancelled', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'operation-error' } } }));
  await cancelled.updater.install('0.8.61');
  assert.equal((await cancelled.updater.operation).message, '安装被取消：operation-error');
});

const REFUSED = { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce', error: { code: 'invalid-spec', diagnostic: 'dsh-clipforge-commerce is installed neither from a registry under its own name nor from a Git commit' } };
const APPLIED = { changed: true, application: 'applied', stage: 'enable', target: 'dsh-clipforge-commerce@0.8.61', version: '0.8.61' };
const ARCHIVE = 'file:/opt/pkgs/dsh-clipforge-commerce-0.8.60-universal.tgz';

// A copy installed from an archive is refused by `updateBundle`; it is installed over where the Host allows that.
async function archiveCopy(results, { source = ARCHIVE, removable = true } = {}) {
  const { moduleUrl, dir, profileDir } = await installed();
  const calls = [];
  const pluginManager = {
    listBundles: async () => [{ name: 'dsh-clipforge-commerce', installed: true, removable, enabled: true, version: '0.8.60', source, availability: 'profile' }],
    updateBundle: async () => ({ from: '0.8.60', to: '0.8.61', step: 'check', result: REFUSED }),
    installBundle: async (...args) => {
      calls.push(args);
      await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.61' }));
      return results[Math.min(calls.length - 1, results.length - 1)];
    },
    removeBundle: async name => { calls.push(['remove', name]); return { changed: true, application: 'applied', stage: 'remove', target: name }; },
  };
  const updater = new Updater({ registry: 'https://registry.example/plugins/registry', moduleUrl, fetchImpl: jsonFetch(), services: { pluginManager },
    runner: async () => { throw new Error('the command line is not used while the plugin manager is there'); } });
  return { updater, calls, moduleUrl, profileDir, dir };
}

test('a copy installed from an archive is installed over from the registry, and waits for a restart where it must', async () => {
  const { updater, calls } = await archiveCopy([{ changed: true, application: 'restart-required', restartReason: 'no-hmr', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', version: '0.8.61' }]);
  await updater.install('0.8.61');
  const done = await updater.operation;
  assert.equal(done.state, 'succeeded'); assert.equal(done.restart, true);
  assert.deepEqual(calls, [['dsh-clipforge-commerce@0.8.61', { registry: 'https://registry.example/plugins/registry', saveExact: true, enabled: true }]]);
});

test('under HMR, where a running copy is installed over only once it is removed, the archive copy is removed and installed again', async () => {
  const { updater, calls } = await archiveCopy([{ changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'already-installed' } }, APPLIED]);
  await updater.install('0.8.61');
  const done = await updater.operation;
  assert.equal(done.state, 'succeeded'); assert.equal(done.restart, false);
  assert.deepEqual(calls, [
    ['dsh-clipforge-commerce@0.8.61', { registry: 'https://registry.example/plugins/registry', saveExact: true, enabled: true }],
    ['remove', 'dsh-clipforge-commerce'],
    ['dsh-clipforge-commerce@0.8.61', { registry: 'https://registry.example/plugins/registry', saveExact: true, enabled: true }],
  ]);
});

test('when the removed archive copy cannot be replaced it is installed again from its archive, and the copy that loads reports why', async () => {
  let installs = 0;
  const { updater, calls, moduleUrl, profileDir } = await archiveCopy(APPLIED, { source: ARCHIVE });
  const manager = updater.services.pluginManager;
  manager.installBundle = async (...args) => {
    calls.push(args);
    installs += 1;
    if (installs === 1) return { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'already-installed' } };
    if (installs === 2) return { changed: false, application: 'failed', stage: 'install', target: 'dsh-clipforge-commerce@0.8.61', error: { code: 'operation-error', diagnostic: 'Progress: resolved 1\nERR_PNPM_FETCH_404 GET https://registry.example/x.tgz: File not found - 404\nProgress: done' } };
    await writeFile(join(dirname(fileURLToPath(moduleUrl)), 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.60' }));
    return APPLIED;
  };
  const reloaded = new Updater({ registry: 'https://registry.example/plugins/registry', moduleUrl, fetchImpl: jsonFetch() });
  await updater.install('0.8.61');
  assert.equal((await updater.operation).message, 'Harness 插件管理器未能完成安装：ERR_PNPM_FETCH_404 GET https://registry.example/x.tgz: File not found - 404；已装回 0.8.60');
  assert.equal(calls.at(-1)[0], ARCHIVE, 'the copy goes back where it came from');
  // The copy that loads again is a fresh Updater, and under HMR it loads before the outcome is written: it reads
  // the outcome with its next status, once.
  await reloaded.notice;
  assert.equal(reloaded.state.state, 'idle');
  assert.equal((await reloaded.status()).state, 'failed');
  assert.deepEqual([reloaded.state.state, reloaded.state.target, reloaded.state.message], ['failed', '0.8.61', 'Harness 插件管理器未能完成安装：ERR_PNPM_FETCH_404 GET https://registry.example/x.tgz: File not found - 404；已装回 0.8.60']);
  assert.equal((await readdir(profileDir)).includes('.dsh-clipforge-commerce-update.json'), false, 'the outcome is reported once');
  const again = new Updater({ registry: 'https://registry.example/plugins/registry', moduleUrl, fetchImpl: jsonFetch() });
  await again.notice;
  assert.equal(again.state.state, 'idle');
});

test('a copy the manager cannot replace at all still falls back to the command line, and says so where there is none', async () => {
  const missingSource = await archiveCopy([APPLIED]);
  missingSource.updater.services.pluginManager.listBundles = async () => [{ name: 'dsh-clipforge-commerce', installed: true, removable: true, enabled: true, version: '0.8.60', availability: 'profile' }];
  missingSource.updater.services.pluginManager.installBundle = async () => { throw new Error('must not be called'); };
  missingSource.updater.runner = async () => {
    await writeFile(join(missingSource.dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.61' }));
    return { code: 0, output: 'Done' };
  };
  await missingSource.updater.install('0.8.61');
  assert.equal((await missingSource.updater.operation).state, 'succeeded');

  const managedOnly = await archiveCopy([APPLIED]);
  managedOnly.updater.services.pluginManager.listBundles = async () => [{ name: 'dsh-clipforge-commerce', installed: true, removable: true, enabled: true, version: '0.8.60', availability: 'profile' }];
  managedOnly.updater.runner = async () => ({ notFound: true, output: '', code: 1 });
  await managedOnly.updater.install('0.8.61');
  assert.match((await managedOnly.updater.operation).message, /Harness 无法替换当前这份安装，也找不到 dsh 命令行/);

  const { moduleUrl, dir, profileDir } = await installed();
  const runs = [];
  const updater = new Updater({ registry: 'https://registry.example', moduleUrl, fetchImpl: jsonFetch(), argv1: '/opt/app/node_modules/@deepseek-ai/dsh/lib/bin.js', env: {},
    runner: async (command, args) => {
      runs.push(args);
      if (!command) return { notFound: true, output: '', code: 1 };
      await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'dsh-clipforge-commerce', version: '0.8.61' }));
      return { code: 0, output: 'Done' };
    } });
  await updater.install('0.8.61');
  assert.equal((await updater.operation).state, 'succeeded');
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
