import { prepareUniversalBackend } from './universal-runtime.mjs';
import { mediaPaths, mediaAvailable, preflightBackend } from './runtime.mjs';
// Self-contained backend launcher.
//
// The ClipForge backend (a Next.js standalone server.js with its traced node_modules,
// .next assets and drizzle migrations) ships inside this plugin under ./backend. When the
// configured ClipForge base URL is unreachable, ensureBackend() boots that bundled server on
// a free localhost port with a writable data dir, waits until it answers, and returns a config
// whose baseUrl points at the live process. Nothing is installed system-wide; the data dir
// defaults to ~/.dsh/clipforge-backend/data so uploads/outputs/sqlite never touch the read-only
// package directory.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const pluginRoot = dirname(fileURLToPath(import.meta.url));
const bundledBackend = join(pluginRoot, 'backend');
let activeBackend;

export function bundledBackendDir() {
  return existsSync(join(bundledBackend, 'server.js')) ? bundledBackend : null;
}

export function ffmpegAvailable() { return mediaAvailable(mediaPaths(activeBackend || bundledBackend).ffmpeg); }
export function ffprobeAvailable() { return mediaAvailable(mediaPaths(activeBackend || bundledBackend).ffprobe); }

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

export async function isReachable(baseUrl, timeoutMs = 1500) {
  try {
    const res = await fetch(`${baseUrl}/api/project`, { redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
    return res.ok;
  } catch {
    return false;
  }
}

// Launch the bundled server.js and wait until it answers /api/project.
export async function launchBundledBackend({ port, hostname = '127.0.0.1', dataDir, timeoutMs = 60_000 } = {}) {
  const source = bundledBackendDir();
  if (!source) throw new Error('No bundled ClipForge backend found inside the plugin (backend/server.js missing)');
  const dir = await prepareUniversalBackend(source);
  preflightBackend(dir);
  activeBackend = dir;
  const media = mediaPaths(dir);
  const chosenPort = port ?? (await freePort());
  const resolvedDataDir = dataDir ?? join(homedir(), '.dsh', 'clipforge-backend', 'data');
  mkdirSync(resolvedDataDir, { recursive: true, mode: 0o700 });
  const child = spawn(process.execPath, [join(dir, 'server.js')], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      FFMPEG_PATH: media.ffmpeg,
      FFPROBE_PATH: media.ffprobe,
      PORT: String(chosenPort),
      HOSTNAME: hostname,
      APP_DATA_DIR: resolvedDataDir,
      NODE_ENV: 'production',
    },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  let log = '';
  let spawnError;
  child.on('error', error => { spawnError = error; });
  child.stdout?.on('data', d => { log += d; });
  child.stderr?.on('data', d => { log += d; });
  // Unref so a short-lived CLI (doctor/status) can exit while the backend keeps serving;
  // a long-running dsh session still owns it and close() reaps it below.
  child.unref?.();
  launched.push(child);
  const baseUrl = `http://${hostname}:${chosenPort}`;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (spawnError) throw new Error(`Bundled backend could not start: ${spawnError.message}`);
    if (child.exitCode !== null) { child.kill?.('SIGTERM'); throw new Error(`Bundled backend exited (code ${child.exitCode}): ${log.slice(-500)}`); }
    if (await isReachable(baseUrl)) return { baseUrl, pid: child.pid, child, dataDir: resolvedDataDir };
    if (Date.now() > deadline) { child.kill('SIGTERM'); throw new Error(`Bundled backend did not become reachable in ${timeoutMs}ms: ${log.slice(-500)}`); }
    await new Promise(r => setTimeout(r, 250));
  }
}

const cache = new Map();
const launched = []; // spawned backend children, reaped on shutdown
export function shutdownBundledBackends() {
  for (const child of launched) { try { child.kill('SIGTERM'); } catch { /* already gone */ } }
  launched.length = 0;
  cache.clear();
}
// Idempotent: a reachable configured backend is used as-is; otherwise the bundled one is booted
// once and the live base URL is cached so concurrent calls share a single process.
export async function ensureBackend(config) {
  const key = config.baseUrl;
  if (cache.has(key)) return { ...config, ...await cache.get(key) };
  const pending = (async () => {
    if (await isReachable(config.baseUrl)) return { baseUrl: config.baseUrl, backend: 'existing' };
    const launched = await launchBundledBackend({ dataDir: join(homedir(), '.dsh', 'clipforge-backend', 'data') });
    return { baseUrl: launched.baseUrl, backend: 'bundled', backendPid: launched.pid, backendDataDir: launched.dataDir };
  })();
  cache.set(key, pending);
  try { return { ...config, ...await pending }; } catch (e) { cache.delete(key); throw e; }
}
