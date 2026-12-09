// Update channel: a static npm registry read by this plugin, and the update itself run by Harness's own plugin
// manager, which writes the profile manifest, lockfile and bundle list the way Harness writes them. A Host without
// the manager falls back to the `dsh plugin add` command.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, parseVersion, compareVersions } from './registry.mjs';

export const DEFAULT_REGISTRY = `${DEFAULT_BASE}/registry`;
const INSTALL_TIMEOUT_MS = 30 * 60 * 1000;
// pnpm aborts a tarball download 60s after it starts; the archive is 478MB, which a slow link cannot deliver in that time.
const FETCH_TIMEOUT_MS = 15 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;
const REGISTRY_URL = /^https?:\/\/[^\s&|;<>"'`$(){}[\]]+$/;

export function normalizeRegistry(value) {
  const url = String(value || '').trim().replace(/\/+$/, '');
  if (!REGISTRY_URL.test(url)) throw new Error('插件源地址无效，须为 http(s) URL');
  return url;
}

export async function readPackument(registry, { fetchImpl = fetch, signal, timeoutMs = 15000 } = {}) {
  const base = normalizeRegistry(registry);
  const controller = new AbortController();
  const onStop = () => controller.abort();
  signal?.addEventListener('abort', onStop, { once: true });
  const timer = setTimeout(onStop, timeoutMs);
  try {
    const response = await fetchImpl(`${base}/${PACKAGE_NAME}?t=${Date.now()}`, { cache: 'no-store', headers: { accept: 'application/vnd.npm.install-v1+json, application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`插件源返回 HTTP ${response.status}`);
    const doc = await response.json();
    if (!doc?.versions || typeof doc.versions !== 'object') throw new Error('插件源数据格式不正确');
    return doc;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onStop);
  }
}

// The releases newer than the installed copy, the newest first, at most `NEWER_LIMIT` of them.
export const NEWER_LIMIT = 5;
export function updateStatus(packument, current) {
  const latest = packument?.['dist-tags']?.latest;
  const version = typeof latest === 'string' && parseVersion(latest) ? latest : null;
  const newer = current ? Object.keys(packument?.versions || {})
    .filter(release => parseVersion(release) && compareVersions(release, current) > 0)
    .sort((a, b) => compareVersions(b, a)).slice(0, NEWER_LIMIT)
    .map(release => ({ version: release, publishedAt: packument.time?.[release] || null })) : [];
  return { current, latest: version, hasUpdate: compareVersions(version, current) > 0, publishedAt: version ? packument.time?.[version] || null : null, newer };
}

// The profile a copy belongs to is read from where Harness installed it: <home>/profiles/<name>/node_modules/...
// Separators are normalised, because a Windows path arrives with backslashes.
export function installLocation(moduleUrl = import.meta.url) {
  const file = (moduleUrl.startsWith('file:') ? fileURLToPath(moduleUrl) : String(moduleUrl)).replace(/\\/g, '/');
  const match = /\/profiles\/([A-Za-z0-9_-]{1,64})\/node_modules\//.exec(file);
  return match ? { profile: match[1], profileDir: file.slice(0, match.index + '/profiles/'.length) + match[1] } : null;
}

// The Harness launcher of this process first, then a `dsh` on PATH.
export function launcherCandidates(argv1 = process.argv[1], env = process.env) {
  const list = [];
  if (env.CLIPFORGE_DSH_BIN) list.push({ command: process.execPath, args: [env.CLIPFORGE_DSH_BIN], shell: false });
  if (argv1 && /[\\/]@deepseek-ai[\\/]dsh[\\/]lib[\\/]bin\.(?:m?c?js)$/.test(argv1)) list.push({ command: process.execPath, args: [argv1], shell: false });
  list.push({ command: 'dsh', args: [], shell: process.platform === 'win32' });
  return list;
}

// cmd.exe reports in the console code page, GBK on a Chinese Windows; read as UTF-8 its text is replacement characters.
export function decodeOutput(buffer) {
  if (buffer == null || buffer === '') return '';
  const text = String(buffer);
  if (!text.includes('\uFFFD')) return text;
  try { return new TextDecoder('gbk').decode(buffer); } catch { return text; }
}

export const defaultRunner = (command, args, options) => new Promise(resolveChild => execFile(command, args, { ...options, encoding: 'buffer', maxBuffer: 16 * 1024 * 1024, windowsHide: true },
  (error, stdout, stderr) => resolveChild({ code: Number.isInteger(error?.code) ? error.code : error ? 1 : 0, notFound: error?.code === 'ENOENT', output: `${decodeOutput(stdout)}\n${decodeOutput(stderr)}`.trim().slice(-8000) })));

// pnpm retries on `[WARN] ... error (ERR_X)` lines before it fails for good, and dsh adds a closing
// line of its own: the cause is the last `[ERR_X]` line.
export function failureLine(output) {
  const lines = String(output || '').split('\n');
  return lines.findLast(line => /\bERR_[A-Z0-9_]+\b/.test(line)) || lines.findLast(line => /\berror\b/i.test(line))
    || lines.filter(Boolean).at(-1) || '';
}

export function manualCommand(location, version, registry) {
  return location ? `dsh plugin --profile ${location.profile} add -w ${PACKAGE_NAME}@${version} --registry ${registry} --fetch-timeout ${FETCH_TIMEOUT_MS}` : '';
}

// The one line of the manager's account that says what went wrong.
const installCause = result => failureLine([result.error?.diagnostic, failureLine(result.packageResult?.output), result.error?.code].find(Boolean) || '未知原因');
const SUCCEEDED = ['applied', 'restart-required'];
const settled = async run => {
  try { return await run(); }
  catch (error) { return { application: 'failed', error: { code: 'operation-error', diagnostic: String(error?.message || error) } }; }
};

// A step of the update that did not succeed, and whether the plugin is left installed.
class UpdateFailure extends Error {
  constructor(message, broken = false) { super(message); this.broken = broken; }
}

// The outcome of an update is left beside the profile's manifest: under HMR the copy that started it is unloaded
// halfway, and the copy that loads in its place cannot otherwise know how the update is going or how it ended.
export const NOTICE_FILE = '.dsh-clipforge-commerce-update.json';

// An update still running in this process stays for the next look; an outcome is reported once.
export async function readNotice(profileDir, pid = process.pid) {
  const path = join(profileDir, NOTICE_FILE);
  let notice;
  try { notice = JSON.parse(await readFile(path, 'utf8')); } catch { return null; }
  if (notice?.state === 'installing' && notice.pid === pid) return notice;
  await rm(path, { force: true }).catch(() => {});
  return ['succeeded', 'failed'].includes(notice?.state) && typeof notice.target === 'string' ? notice : null;
}

export async function writeNotice(profileDir, notice) {
  if (!profileDir) return;
  const { received: _received, total: _total, ...rest } = notice;
  await writeFile(join(profileDir, NOTICE_FILE), JSON.stringify({ ...rest, pid: process.pid })).catch(() => {});
}

const digestOf = async file => {
  const hash = createHash('sha512');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return `sha512-${hash.digest('base64')}`;
};

// One release's archive, fetched whole and checked against the registry's digest before the installed copy is
// touched. The file is kept: it is what the installed version is restored from.
export async function downloadArchive({ url, integrity, file }, { fetchImpl = fetch, signal, timeoutMs = DOWNLOAD_TIMEOUT_MS, onProgress } = {}) {
  await mkdir(dirname(file), { recursive: true });
  if (await digestOf(file).then(digest => !integrity || digest === integrity, () => false)) return file;
  const controller = new AbortController();
  const onStop = () => controller.abort();
  signal?.addEventListener('abort', onStop, { once: true });
  const timer = setTimeout(onStop, timeoutMs);
  const part = `${file}.part`;
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`下载安装包失败：HTTP ${response.status}`);
    const total = Number(response.headers?.get?.('content-length')) || 0;
    onProgress?.(0, total);
    const hash = createHash('sha512');
    let received = 0;
    const counting = new Transform({
      transform(chunk, _encoding, done) { hash.update(chunk); received += chunk.length; onProgress?.(received, total); done(null, chunk); },
    });
    await pipeline(Readable.fromWeb(response.body), counting, createWriteStream(part), { signal: controller.signal });
    if (integrity && `sha512-${hash.digest('base64')}` !== integrity) {
      await rm(part, { force: true });
      throw new Error('下载的安装包与插件源公布的校验值不一致');
    }
    await rename(part, file);
    return file;
  } catch (error) {
    throw new Error(error?.name === 'AbortError' ? '下载安装包超时或被取消' : String(error?.message || error));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onStop);
  }
}

// Harness removes a copy with the registry it was installed from in this process, or else the one Harness itself
// is configured with, and pnpm checks the lockfile against that registry before it changes anything. A copy an
// earlier process installed from this plugin's registry is checked against npm, which does not have it. pnpm
// remembers a passed check for a lockfile, so the same check is made against the plugin's registry first.
async function warmLockfile(manager, registry) {
  if (typeof manager.runPnpm !== 'function') return false;
  try { return (await manager.runPnpm(['install', '--prefer-offline', '--frozen-lockfile', `--registry=${registry}`])).exitCode === 0; }
  catch { return false; }
}

// An optional Cordis service, read the way the Host exposes it to plugins that did not inject it.
export function pickService(ctx, name) {
  if (typeof ctx?.get !== 'function') return ctx?.[name];
  try { return ctx.get(name); } catch { return undefined; }
}

export class Updater {
  constructor({ registry = DEFAULT_REGISTRY, moduleUrl = import.meta.url, fetchImpl, runner = defaultRunner, env = process.env, argv1 = process.argv[1], now = Date.now, services = null } = {}) {
    this.registry = typeof registry === 'function' ? registry : () => registry;
    this.moduleUrl = moduleUrl;
    this.fetchImpl = fetchImpl;
    this.runner = runner;
    this.env = env;
    this.argv1 = argv1;
    this.now = now;
    this.services = services;
    this.location = installLocation(moduleUrl);
    this.checked = null;
    this.state = { state: 'idle' };
    this.operation = null;
    this.steps = [];
    // An installer rewrites package.json in place, so a read can land on a truncated file; an unreadable manifest
    // means the version is unknown, and must not leave a rejection nobody is waiting for.
    this.readCurrent = () => readFile(join(dirname(moduleUrl.startsWith('file:') ? fileURLToPath(moduleUrl) : moduleUrl), 'package.json'), 'utf8')
      .then(text => { try { return JSON.parse(text).version ?? null; } catch { return null; } }, () => null);
    this.current = this.readCurrent();
    // A copy loaded in place of one an update removed follows that update, and reports how it ended, once. It can
    // load before the update has written anything, so it is looked for again while nothing else is being reported.
    this.notice = this.takeNotice();
  }

  async takeNotice() {
    if (!this.location || this.operation) return;
    if (this.state.state !== 'idle' && !this.mirrored) return;
    const notice = await readNotice(this.location.profileDir);
    // The read can finish after an update of this copy has started: that update reports its own state.
    if (!notice || this.operation || (this.state.state !== 'idle' && !this.mirrored)) return;
    this.mirrored = notice.state === 'installing';
    if (!this.mirrored || this.state.state === 'idle') {
      const { pid: _pid, ...state } = notice;
      this.state = state;
    }
  }

  // Records the state of an update where the copy that loads in this one's place reads it.
  publish(change) {
    this.state = { ...this.state, ...change };
    if (this.location && ['installing', 'succeeded', 'failed'].includes(this.state.state)) return writeNotice(this.location.profileDir, this.state);
  }

  snapshot(extra = {}) {
    const { state, target, message } = this.state;
    return {
      state, target: target || null, message: message || '', restart: this.state.restart === true, current: this.checked?.current ?? null,
      latest: this.checked?.latest ?? null, hasUpdate: this.checked?.hasUpdate ?? false, publishedAt: this.checked?.publishedAt ?? null,
      newer: this.checked?.newer ?? [], checkedAt: this.checked?.at ?? null,
      from: this.state.from ?? null, step: this.state.step || '', steps: this.steps, received: this.state.received ?? 0, total: this.state.total ?? 0,
      acknowledged: this.state.acknowledged !== false, broken: this.state.broken === true,
      profile: this.location?.profile ?? null, registry: this.checked?.registry ?? normalizeRegistry(this.registry()),
      ...(message && target ? { manualCommand: manualCommand(this.location, target, this.registry()) } : {}),
      ...extra,
    };
  }

  // A fresh look at the registry, at most once every `maxAgeMs` so each page mount does not refetch.
  async check({ signal, maxAgeMs = 10 * 60 * 1000 } = {}) {
    await this.takeNotice();
    const registry = normalizeRegistry(this.registry());
    if (!this.checked || this.checked.registry !== registry || this.now() - this.checked.at > maxAgeMs) {
      const status = updateStatus(await readPackument(registry, { fetchImpl: this.fetchImpl, signal }), await this.current);
      this.checked = { ...status, registry, at: this.now() };
    }
    return this.snapshot();
  }

  async status() {
    await this.takeNotice();
    return this.snapshot({ current: this.checked?.current ?? await this.current });
  }

  // The page stops showing an outcome once the user has dismissed it. The dismissal is recorded where the outcome
  // was, so a copy that loads after a restart does not report the same outcome a second time.
  async acknowledge() {
    if (this.state.state === 'succeeded') await this.publish({ acknowledged: true });
    return this.snapshot();
  }

  archiveDir() {
    return join(this.location.profileDir, '..', '..', 'clipforge-packages');
  }

  // Starts the install and returns at once: the browser polls `status`, as the download runs for minutes.
  async install(version, { isBusy = () => false } = {}) {
    if (!parseVersion(version)) throw new Error('版本号格式不正确');
    if (this.operation) return this.snapshot();
    if (!this.location) throw new Error(`当前副本（${dirname(this.moduleUrl.startsWith('file:') ? fileURLToPath(this.moduleUrl) : this.moduleUrl)}）不在 Harness 的 profile 目录中，无法在线更新`);
    if (await isBusy()) throw new Error('有任务正在生成，等任务结束后再更新插件');
    const registry = normalizeRegistry(this.registry());
    const doc = await readPackument(registry, { fetchImpl: this.fetchImpl });
    if (!doc.versions?.[version]) throw new Error(`插件源上没有 ${version} 这个版本`);
    this.steps = ['checking'];
    this.mirrored = false;
    this.state = { state: 'installing', target: version };
    this.operation = this.run(version, registry, doc).finally(() => { this.operation = null; });
    return this.snapshot();
  }

  async run(version, registry, doc) {
    const { profileDir, profile } = this.location;
    try {
      this.publish({ from: await this.current, step: 'checking', steps: ['checking'], received: 0, total: 0 }).catch(() => {});
      const manager = (typeof this.services === 'function' ? this.services() : this.services)?.pluginManager;
      let last;
      if (typeof manager?.installBundle === 'function' && typeof manager.listBundles === 'function') last = await this.replace(manager, version, registry, doc);
      else last = await this.commandLine(profile, profileDir, version, registry);
      if (last.code !== 0) throw new Error(failureLine(last.output).slice(0, 300));
      const installed = JSON.parse(await readFile(join(profileDir, 'node_modules', PACKAGE_NAME, 'package.json'), 'utf8')).version;
      if (installed !== version) throw new Error(`安装的仍是 ${installed}`);
      this.checked = null;
      // Under HMR the Host has already swapped this plugin for the new version, and this copy is no longer the one
      // running; otherwise the process keeps the old module until Harness restarts. Either way the version on disk is
      // what the next check reads.
      this.current = this.readCurrent();
      await this.pruneArchives(version);
      await this.publish({ state: 'succeeded', target: version, restart: last.restart === true, message: '', step: '', received: 0, total: 0, acknowledged: false });
    } catch (error) {
      await this.publish({ state: 'failed', target: version, message: String(error?.message || error).slice(0, 400), broken: error?.broken === true, step: '' });
    }
    return this.snapshot();
  }

  // The package manager of a Harness without the plugin manager: the `dsh` command line.
  async commandLine(profile, profileDir, version, registry) {
    const args = ['plugin', '--profile', profile, 'add', '-w', `${PACKAGE_NAME}@${version}`, '--registry', registry, '--fetch-timeout', String(FETCH_TIMEOUT_MS)];
    this.steps.push('installing');
    this.publish({ step: 'installing', steps: [...this.steps] }).catch(() => {});
    let last;
    for (const candidate of launcherCandidates(this.argv1, this.env)) {
      last = await this.runner(candidate.command, [...candidate.args, ...args], { cwd: profileDir, env: this.env, shell: candidate.shell, timeout: INSTALL_TIMEOUT_MS });
      if (!last.notFound) break;
    }
    if (last?.notFound) {
      throw new Error('当前 Harness 没有插件管理器，也找不到 dsh 命令行，无法在线更新。请先把 Harness 升级到最新版');
    }
    return last;
  }

  // The new version is fetched whole and checked while the old one keeps running, and only then installed over it.
  // A profile that replaces a running copy only after removing it refuses that; there the old version is removed and
  // the new one installed at once from the file already on disk, and put back from the file kept for it otherwise.
  async replace(manager, version, registry, doc) {
    const dir = this.archiveDir();
    const archive = join(dir, `${PACKAGE_NAME}-${version}-universal.tgz`);
    const step = name => { this.steps.push(name); return this.publish({ step: name, steps: [...this.steps], received: 0, total: 0 }).then(() => {}); };
    step('downloading');
    const dist = doc.versions[version].dist || {};
    await downloadArchive({ url: dist.tarball, integrity: dist.integrity, file: archive }, { fetchImpl: this.fetchImpl,
      onProgress: (received, total) => { this.state = { ...this.state, received, total }; } });
    const listed = await settled(() => manager.listBundles());
    const bundle = Array.isArray(listed) ? listed.find(item => item.name === PACKAGE_NAME) : undefined;
    const previous = [bundle?.version, this.state.from].find(parseVersion) || null;
    const old = previous || '旧版本';
    const options = { saveExact: true, enabled: bundle ? bundle.enabled !== false : true };
    const local = archive.split(sep).join('/');
    // pnpm reads every plugin of the profile from the one registry a command names, so a profile that also holds
    // plugins from other registries only answers for the registry Harness is configured with. The file on disk is
    // installed there first; a profile that holds this plugin alone may need its own registry.
    const install = async (spec, fromFile) => {
      const attempt = extra => settled(() => manager.installBundle(spec, { ...options, ...extra }));
      if (!fromFile) return attempt({ registry });
      const plain = await attempt({});
      return SUCCEEDED.includes(plain.application) || plain.error?.code === 'already-installed' ? plain : attempt({ registry });
    };
    const done = result => SUCCEEDED.includes(result.application) ? { code: 0, restart: result.application === 'restart-required' } : null;
    step('installing');
    let result = await install(local, true);
    const applied = done(result);
    if (applied) return applied;
    if (result.error?.code !== 'already-installed' || typeof manager.removeBundle !== 'function') {
      throw new UpdateFailure(`Harness 未能安装 ${version}，${old} 未被改动：${installCause(result)}`);
    }
    step('removing');
    await warmLockfile(manager, registry);
    const removal = await settled(() => manager.removeBundle(PACKAGE_NAME));
    if (!SUCCEEDED.includes(removal.application)) {
      // The removal stops the copy before pnpm runs, so it is switched on again.
      await settled(() => manager.setBundleEnabled(PACKAGE_NAME, true));
      throw new UpdateFailure(`Harness 未能停止 ${old}，插件未被改动：${installCause(removal)}`);
    }
    step('installing');
    result = await install(local, true);
    const swapped = done(result);
    if (swapped) return swapped;
    step('restoring');
    const kept = previous ? join(dir, `${PACKAGE_NAME}-${previous}-universal.tgz`) : null;
    const source = kept && await digestOf(kept).then(() => kept, () => null);
    const previousSpec = source || (previous ? `${PACKAGE_NAME}@${previous}` : null);
    const back = previousSpec ? await install(previousSpec.split(sep).join('/'), Boolean(source)) : { application: 'failed' };
    if (!SUCCEEDED.includes(back.application)) {
      throw new UpdateFailure(`Harness 未能安装 ${version}，${old} 也未能恢复。请在 Harness 的「插件」页选择「添加插件」，用本地安装包重新安装：${archive}`, true);
    }
    throw new UpdateFailure(`Harness 未能安装 ${version}：${installCause(result)}；已恢复到 ${previous}`);
  }

  // Only the installed version's archive is kept: it is what the next update restores from.
  async pruneArchives(version) {
    const dir = this.archiveDir();
    const keep = `${PACKAGE_NAME}-${version}-universal.tgz`;
    let names;
    try { names = await readdir(dir); } catch { return; }
    await Promise.all(names.filter(name => name !== keep && name.startsWith(PACKAGE_NAME)).map(name => rm(join(dir, name), { force: true })));
  }
}
