import { assertNativeBinary } from './universal-runtime.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export function assertPeX64(buffer, name = 'binary') {
  if (buffer.length < 64 || buffer.toString('ascii', 0, 2) !== 'MZ') throw new Error(`${name}: expected Windows PE x64, not a Linux/macOS binary`);
  const pe = buffer.readUInt32LE(0x3c);
  if (pe + 26 > buffer.length || buffer.toString('ascii', pe, pe + 4) !== 'PE\0\0' || buffer.readUInt16LE(pe + 4) !== 0x8664 || buffer.readUInt16LE(pe + 24) !== 0x20b) throw new Error(`${name}: invalid Windows PE x64 header`);
}
export function assertRuntime(target, current = { platform: process.platform, arch: process.arch, nodeAbi: process.versions.modules }) {
  if (target.platform !== current.platform || target.arch !== current.arch || String(target.nodeAbi) !== String(current.nodeAbi)) {
    throw new Error(`This package requires ${target.platform}/${target.arch}, Node ABI ${target.nodeAbi} (Node ${target.nodeMajor}); current runtime is ${current.platform}/${current.arch}, ABI ${current.nodeAbi}. Install the matching platform package.`);
  }
}
export function mediaPaths(backend, env = process.env) {
  const extension = process.platform === 'win32' ? '.exe' : '';
  const pick = (key, binary) => env[key] || (existsSync(join(backend, 'media', binary + extension)) ? join(backend, 'media', binary + extension) : binary);
  return { ffmpeg: pick('FFMPEG_PATH', 'ffmpeg'), ffprobe: pick('FFPROBE_PATH', 'ffprobe') };
}
export function mediaAvailable(path) {
  try { execFileSync(path, ['-version'], { stdio: 'ignore', windowsHide: true, timeout: 10_000 }); return true; } catch { return false; }
}
export function preflightBackend(backend) {
  const manifest = join(backend, 'runtime-target.json');
  if (existsSync(manifest)) {
    const target = JSON.parse(readFileSync(manifest, 'utf8'));
    assertRuntime(target);
    for (const file of target.nativeFiles) assertNativeBinary(readFileSync(join(backend, file)), target.platform, target.arch, file);
  }
  // Prove SQLite can load before starting Next. A wrong ABI would otherwise
  // leave a listening server returning 500 until the 60-second timeout.
  try {
    execFileSync(process.execPath, ['-e', "const DB=require('better-sqlite3');const db=new DB(':memory:');db.prepare('select 1').get();db.close();require('sharp');"], {
      cwd: backend, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: 'pipe', timeout: 15_000, windowsHide: true,
    });
  } catch {
    throw new Error(`Bundled SQLite/Sharp failed the native dependency check on ${process.platform}/${process.arch}, Node ${process.versions.node} (ABI ${process.versions.modules}). Install the matching platform package.`);
  }
}
