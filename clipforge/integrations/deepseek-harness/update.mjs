// Update channel: a static npm registry read by this plugin, and the update itself run through Harness's own
// `dsh plugin add`, so the profile manifest, lockfile and bundle list are written the way Harness writes them.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, parseVersion, compareVersions } from './registry.mjs';

export const DEFAULT_REGISTRY = `${DEFAULT_BASE}/registry`;
const INSTALL_TIMEOUT_MS = 30 * 60 * 1000;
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
export function installLocation(moduleUrl = import.meta.url) {
  const file = moduleUrl.startsWith('file:') ? fileURLToPath(moduleUrl) : String(moduleUrl);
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

export const defaultRunner = (command, args, options) => new Promise(resolveChild => execFile(command, args, { ...options, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
  (error, stdout, stderr) => resolveChild({ code: Number.isInteger(error?.code) ? error.code : error ? 1 : 0, notFound: error?.code === 'ENOENT', output: `${stdout ?? ''}\n${stderr ?? ''}`.trim().slice(-8000) })));

// pnpm retries on `[WARN] ... error (ERR_X)` lines before it fails for good, and dsh adds a closing
// line of its own: the cause is the last `[ERR_X]` line.
export function failureLine(output) {
  const lines = String(output || '').split('\n');
  return lines.findLast(line => /\bERR_[A-Z0-9_]+\b/.test(line)) || lines.findLast(line => /\berror\b/i.test(line))
    || lines.filter(Boolean).at(-1) || '';
}

export function manualCommand(location, version, registry) {
  return location ? `dsh plugin --profile ${location.profile} add ${PACKAGE_NAME}@${version} --registry ${registry}` : '';
}

export class Updater {
  constructor({ registry = DEFAULT_REGISTRY, moduleUrl = import.meta.url, fetchImpl, runner = defaultRunner, env = process.env, argv1 = process.argv[1], now = Date.now } = {}) {
    this.registry = typeof registry === 'function' ? registry : () => registry;
    this.moduleUrl = moduleUrl;
    this.fetchImpl = fetchImpl;
    this.runner = runner;
    this.env = env;
    this.argv1 = argv1;
    this.now = now;
    this.location = installLocation(moduleUrl);
    this.checked = null;
    this.state = { state: 'idle' };
    this.operation = null;
    this.readCurrent = () => readFile(join(dirname(moduleUrl.startsWith('file:') ? fileURLToPath(moduleUrl) : moduleUrl), 'package.json'), 'utf8').then(text => JSON.parse(text).version, () => null);
    this.current = this.readCurrent();
  }

  snapshot(extra = {}) {
    const { state, target, message } = this.state;
    return {
      state, target: target || null, message: message || '', current: this.checked?.current ?? null,
      latest: this.checked?.latest ?? null, hasUpdate: this.checked?.hasUpdate ?? false, publishedAt: this.checked?.publishedAt ?? null,
      profile: this.location?.profile ?? null,
      ...(message && target ? { manualCommand: manualCommand(this.location, target, this.registry()) } : {}),
      ...extra,
    };
  }

  // A fresh look at the registry, at most once every `maxAgeMs` so each page mount does not refetch.
  async check({ signal, maxAgeMs = 10 * 60 * 1000 } = {}) {
    const registry = normalizeRegistry(this.registry());
    if (!this.checked || this.checked.registry !== registry || this.now() - this.checked.at > maxAgeMs) {
      const status = updateStatus(await readPackument(registry, { fetchImpl: this.fetchImpl, signal }), await this.current);
      this.checked = { ...status, registry, at: this.now() };
    }
    return this.snapshot();
  }

  async status() {
    return this.operation ? this.snapshot() : this.snapshot({ current: this.checked?.current ?? await this.current });
  }

  // Starts the install and returns at once: the browser polls `status`, as the download runs for minutes.
  async install(version, { isBusy = () => false } = {}) {
    if (!parseVersion(version)) throw new Error('版本号格式不正确');
    if (this.operation) return this.snapshot();
    if (!this.location) throw new Error('当前副本不在 Harness 的 profile 目录中，无法在线更新');
    if (this.location.profile === 'desktop') throw new Error('桌面应用的 profile 由应用自己管理，请在应用的插件页中更新');
    if (await isBusy()) throw new Error('有任务正在生成，等任务结束后再更新插件');
    const registry = normalizeRegistry(this.registry());
    if (!(await readPackument(registry, { fetchImpl: this.fetchImpl })).versions?.[version]) throw new Error(`插件源上没有 ${version} 这个版本`);
    this.state = { state: 'installing', target: version };
    this.operation = this.run(version, registry).finally(() => { this.operation = null; });
    return this.snapshot();
  }

  async run(version, registry) {
    const { profileDir } = this.location;
    const args = ['plugin', '--profile', this.location.profile, 'add', `${PACKAGE_NAME}@${version}`, '--registry', registry];
    try {
      let last;
      for (const candidate of launcherCandidates(this.argv1, this.env)) {
        last = await this.runner(candidate.command, [...candidate.args, ...args], { cwd: profileDir, env: this.env, shell: candidate.shell, timeout: INSTALL_TIMEOUT_MS });
        if (!last.notFound) break;
      }
      if (last?.notFound) throw new Error('没有找到 Harness 命令行与 pnpm，无法自动安装');
      if (last.code !== 0) throw new Error(failureLine(last.output).slice(0, 300));
      const installed = JSON.parse(await readFile(join(profileDir, 'node_modules', PACKAGE_NAME, 'package.json'), 'utf8')).version;
      if (installed !== version) throw new Error(`pnpm 结束后安装的仍是 ${installed}`);
      this.checked = null;
      // The process keeps running the old module until Harness restarts; the installed version is read from disk.
      this.current = this.readCurrent();
      this.state = { state: 'succeeded', target: version, message: '' };
    } catch (error) {
      this.state = { state: 'failed', target: version, message: String(error?.message || error).slice(0, 400) };
    }
    return this.snapshot();
  }
}
