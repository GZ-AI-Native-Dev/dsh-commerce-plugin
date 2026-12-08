// Update channel: a static npm registry read by this plugin, and the update itself run by Harness's own plugin
// manager, which writes the profile manifest, lockfile and bundle list the way Harness writes them. A Host without
// the manager falls back to the `dsh plugin add` command.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, parseVersion, compareVersions } from './registry.mjs';

export const DEFAULT_REGISTRY = `${DEFAULT_BASE}/registry`;
const INSTALL_TIMEOUT_MS = 30 * 60 * 1000;
// pnpm aborts a tarball download 60s after it starts; the archive is 478MB, which a slow link cannot deliver in that time.
const FETCH_TIMEOUT_MS = 15 * 60 * 1000;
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
    const response = await fetchImpl(`${base}/${PACKAGE_NAME}`, { headers: { accept: 'application/vnd.npm.install-v1+json, application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`插件源返回 HTTP ${response.status}`);
    const doc = await response.json();
    if (!doc?.versions || typeof doc.versions !== 'object') throw new Error('插件源数据格式不正确');
    return doc;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onStop);
  }
}

export function updateStatus(packument, current) {
  const latest = packument?.['dist-tags']?.latest;
  const version = typeof latest === 'string' && parseVersion(latest) ? latest : null;
  return { current, latest: version, hasUpdate: compareVersions(version, current) > 0, publishedAt: version ? packument.time?.[version] || null : null };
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

// A copy put back by the update below loads as a fresh plugin, which cannot know the update failed: the outcome is
// left beside the profile's manifest for it, with the process that wrote it.
export const NOTICE_FILE = '.dsh-clipforge-commerce-update.json';
const SUCCEEDED = ['applied', 'restart-required'];

export async function readNotice(profileDir, pid = process.pid) {
  const path = join(profileDir, NOTICE_FILE);
  let notice;
  try { notice = JSON.parse(await readFile(path, 'utf8')); } catch { return null; }
  await rm(path, { force: true }).catch(() => {});
  return notice?.pid === pid && typeof notice.message === 'string' ? notice : null;
}

export async function writeNotice(profileDir, notice) {
  if (!profileDir) return;
  await writeFile(join(profileDir, NOTICE_FILE), JSON.stringify({ ...notice, pid: process.pid })).catch(() => {});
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

// `updateBundle` replaces a copy a registry installed under its own name and refuses every other. A copy installed
// from an archive or a directory is installed over, where the Host lets a running copy be replaced, and removed
// first where it does not. Either way the profile then holds a registry copy, which later updates replace.
export async function reinstallFromRegistry(manager, version, registry, restored) {
  if (typeof manager?.installBundle !== 'function' || typeof manager.listBundles !== 'function') return null;
  const bundle = (await manager.listBundles()).find(item => item.name === PACKAGE_NAME);
  if (!bundle?.installed || !bundle.removable || bundle.source === undefined || !parseVersion(bundle.version)) return null;
  const options = { registry, saveExact: true, enabled: bundle.enabled !== false };
  const settled = async spec => {
    try { return await manager.installBundle(spec, options); }
    catch (error) { return { application: 'failed', error: { code: 'operation-error', diagnostic: String(error?.message || error) } }; }
  };
  let result = await settled(`${PACKAGE_NAME}@${version}`);
  if (SUCCEEDED.includes(result.application)) return { code: 0, restart: result.application === 'restart-required' };
  if (result.error?.code !== 'already-installed' || typeof manager.removeBundle !== 'function') {
    throw new Error(`Harness 插件管理器未能完成安装：${installCause(result)}`);
  }
  const { version: previous, source } = bundle;
  await manager.removeBundle(PACKAGE_NAME);
  result = await settled(`${PACKAGE_NAME}@${version}`);
  if (SUCCEEDED.includes(result.application)) return { code: 0, restart: result.application === 'restart-required' };
  // This copy is being unloaded and will not report; the one that loads again reads it from the notice.
  const previousSpec = parseVersion(source) ? `${PACKAGE_NAME}@${previous}` : source;
  const back = await settled(previousSpec).catch(() => ({ application: 'failed' }));
  const recovered = SUCCEEDED.includes(back.application) ? `；已装回 ${previous}` : '';
  const message = `Harness 插件管理器未能完成安装：${installCause(result)}${recovered}`;
  await restored(message);
  throw new Error(message);
}

// An optional Cordis service, read the way the Host exposes it to plugins that did not inject it.
export function pickService(ctx, name) {
  if (typeof ctx?.get !== 'function') return ctx?.[name];
  try { return ctx.get(name); } catch { return undefined; }
}

// Harness's own plugin manager (Harness 0.2.2+): it installs through the package manager the Host itself runs with,
// the bundled pnpm of the Desktop app included, and under HMR it replaces the running plugin with the new version
// without a restart. Returns the outcome in the shape the command-line runner produces, or null when this copy was
// not installed from a registry under its own name, which the manager leaves alone and the command has to replace.
export async function managerUpdate(manager, version, registry, { restored = async () => {} } = {}) {
  if (typeof manager?.updateBundle !== 'function') return null;
  const requestId = randomUUID();
  let timer;
  const guard = new Promise((_, reject) => { timer = setTimeout(() => { manager.cancelInstall?.(requestId); reject(new Error('Harness 插件管理器超过 30 分钟没有完成安装')); }, INSTALL_TIMEOUT_MS); });
  let update;
  try { update = await Promise.race([manager.updateBundle(PACKAGE_NAME, version, { registry, requestId }), guard]); }
  finally { clearTimeout(timer); }
  const { from, step, result, restore } = update;
  const { code, diagnostic } = result.error || {};
  if (step === 'check' && code === 'invalid-spec') return reinstallFromRegistry(manager, version, registry, restored);
  if (result.application === 'applied') return { code: 0, restart: false };
  if (result.application === 'restart-required') return { code: 0, restart: true };
  const cause = [diagnostic, failureLine(result.packageResult?.output), code].find(Boolean) || '未知原因';
  let recovered = '';
  if (restore?.application === 'applied' || restore?.application === 'restart-required') recovered = `；已装回 ${from}`;
  else if (step !== 'check' && parseVersion(from) && typeof manager.installBundle === 'function') {
    // Under HMR the old version is removed before the new one is installed, and the manager puts it back from the
    // registry of the process that installed it: none, for a copy installed before this start, so it asks the public
    // registry, which does not have this plugin. Put the running version back from the plugin's own registry.
    try {
      await manager.installBundle(`${PACKAGE_NAME}@${from}`, { registry, enabled: true, saveExact: true });
      recovered = `；已装回 ${from}`;
    } catch { recovered = `；旧版本 ${from} 未能装回`; }
  }
  const message = `${result.application === 'cancelled' ? '安装被取消' : 'Harness 插件管理器未能完成安装'}：${cause}${recovered}`;
  // Under HMR the copy that was put back loads afresh, so it learns of the failure from the notice.
  if (step !== 'check') await restored(message);
  throw new Error(message);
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
    // An installer rewrites package.json in place, so a read can land on a truncated file; an unreadable manifest
    // means the version is unknown, and must not leave a rejection nobody is waiting for.
    this.readCurrent = () => readFile(join(dirname(moduleUrl.startsWith('file:') ? fileURLToPath(moduleUrl) : moduleUrl), 'package.json'), 'utf8')
      .then(text => { try { return JSON.parse(text).version ?? null; } catch { return null; } }, () => null);
    this.current = this.readCurrent();
    // A copy loaded in place of one an update removed reports that update's outcome, once. It can load before the
    // update that failed has written it, so it is looked for again while nothing else is being reported.
    this.notice = this.takeNotice();
  }

  async takeNotice() {
    if (!this.location || this.state.state !== 'idle') return;
    const notice = await readNotice(this.location.profileDir);
    if (notice) this.state = { state: 'failed', target: notice.target, message: notice.message };
  }

  snapshot(extra = {}) {
    const { state, target, message } = this.state;
    return {
      state, target: target || null, message: message || '', restart: this.state.restart === true, current: this.checked?.current ?? null,
      latest: this.checked?.latest ?? null, hasUpdate: this.checked?.hasUpdate ?? false, publishedAt: this.checked?.publishedAt ?? null,
      profile: this.location?.profile ?? null,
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
    return this.operation ? this.snapshot() : this.snapshot({ current: this.checked?.current ?? await this.current });
  }

  // Starts the install and returns at once: the browser polls `status`, as the download runs for minutes.
  async install(version, { isBusy = () => false } = {}) {
    if (!parseVersion(version)) throw new Error('版本号格式不正确');
    if (this.operation) return this.snapshot();
    if (!this.location) throw new Error(`当前副本（${dirname(this.moduleUrl.startsWith('file:') ? fileURLToPath(this.moduleUrl) : this.moduleUrl)}）不在 Harness 的 profile 目录中，无法在线更新`);
    if (await isBusy()) throw new Error('有任务正在生成，等任务结束后再更新插件');
    const registry = normalizeRegistry(this.registry());
    if (!(await readPackument(registry, { fetchImpl: this.fetchImpl })).versions?.[version]) throw new Error(`插件源上没有 ${version} 这个版本`);
    this.state = { state: 'installing', target: version };
    this.operation = this.run(version, registry).finally(() => { this.operation = null; });
    return this.snapshot();
  }

  async run(version, registry) {
    const { profileDir, profile } = this.location;
    const args = ['plugin', '--profile', profile, 'add', '-w', `${PACKAGE_NAME}@${version}`, '--registry', registry, '--fetch-timeout', String(FETCH_TIMEOUT_MS)];
    try {
      let last;
      const manager = typeof this.services === 'function' ? this.services() : this.services;
      const managed = await managerUpdate(manager?.pluginManager, version, registry, { restored: message => writeNotice(profileDir, { target: version, message }) });
      if (managed) last = managed;
      else {
        for (const candidate of launcherCandidates(this.argv1, this.env)) {
          last = await this.runner(candidate.command, [...candidate.args, ...args], { cwd: profileDir, env: this.env, shell: candidate.shell, timeout: INSTALL_TIMEOUT_MS });
          if (!last.notFound) break;
        }
        if (last?.notFound) {
          if (typeof manager?.pluginManager?.updateBundle === 'function') throw new Error('Harness 无法替换当前这份安装，也找不到 dsh 命令行。请在 Harness 的「插件」页卸载本插件，再用「添加插件」从插件源重新安装，之后即可在线更新');
          throw new Error('当前 Harness 没有插件管理器，也找不到 dsh 命令行，无法在线更新。请先把 Harness 升级到最新版');
        }
      }
      if (last.code !== 0) throw new Error(failureLine(last.output).slice(0, 300));
      const installed = JSON.parse(await readFile(join(profileDir, 'node_modules', PACKAGE_NAME, 'package.json'), 'utf8')).version;
      if (installed !== version) throw new Error(`安装结束后安装的仍是 ${installed}`);
      this.checked = null;
      // Under HMR the Host has already swapped this plugin for the new version, and this copy is no longer the one
      // running; otherwise the process keeps the old module until Harness restarts. Either way the version on disk is
      // what the next check reads.
      this.current = this.readCurrent();
      this.state = { state: 'succeeded', target: version, message: '', restart: last.restart === true };
    } catch (error) {
      this.state = { state: 'failed', target: version, message: String(error?.message || error).slice(0, 400) };
    }
    return this.snapshot();
  }
}
