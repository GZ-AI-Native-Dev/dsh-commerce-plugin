import { cp, mkdir, mkdtemp, readFile, writeFile, rename, rm, chmod } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export function selectRuntime(manifest, current = { platform: process.platform, arch: process.arch, abi: process.versions.modules,
  glibc: process.platform !== 'linux' || process.report.getReport().header.glibcVersionRuntime }) {
  if (current.platform === 'linux' && !current.glibc) throw new Error('This universal package requires glibc Linux (not Alpine/musl).');
  if (current.platform === 'linux' && typeof current.glibc === 'string') {
    const [major, minor] = current.glibc.split('.').map(Number);
    if (major < 2 || (major === 2 && minor < 29)) throw new Error('Bundled SQLite requires glibc 2.29 or newer.');
  }
  const key = `${current.platform}-${current.arch}-abi${current.abi}`;
  const target = manifest.targets[key];
  if (!target) throw new Error(`Unsupported runtime ${key}. Supported: ${Object.keys(manifest.targets).join(', ')}. Use Node 22 or 24 matching your CPU architecture.`);
  return { key, ...target };
}
export function assertNativeBinary(bytes, platform, arch, name = 'binary') {
  let cpu;
  if (platform === 'win32') {
    const offset = bytes.length >= 64 ? bytes.readUInt32LE(60) : bytes.length;
    if (bytes.toString('ascii', 0, 2) === 'MZ' && offset + 26 <= bytes.length && bytes.toString('ascii', offset, offset + 4) === 'PE\0\0' && bytes.readUInt16LE(offset + 24) === 0x20b) cpu = ({ 0x8664: 'x64', 0xaa64: 'arm64' })[bytes.readUInt16LE(offset + 4)];
  } else if (platform === 'linux') {
    if (bytes.length >= 20 && bytes.subarray(0, 4).equals(Buffer.from([127,69,76,70])) && bytes[4] === 2 && bytes[5] === 1) cpu = ({62:'x64',183:'arm64'})[bytes.readUInt16LE(18)];
  } else if (platform === 'darwin') {
    if (bytes.length >= 8 && bytes.readUInt32LE(0) === 0xfeedfacf) cpu = ({16777223:'x64',16777228:'arm64'})[bytes.readUInt32LE(4)];
  }
  if (cpu !== arch) throw new Error(`${name}: expected ${platform}/${arch} native binary`);
}
function safePath(path) {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.split('/').some(p => !p || p === '..' || p === '.') || /[\\:]/.test(path)) throw new Error('Invalid runtime payload path');
  return path;
}
const preparations = new Map();
export async function prepareUniversalBackend(source, cacheRoot = process.env.CLIPFORGE_RUNTIME_CACHE || join(homedir(), '.dsh', 'clipforge-runtimes')) {
  const root = dirname(source);
  let raw;
  try { raw = await readFile(join(root, 'universal-runtime.json')); } catch (error) { if (error.code === 'ENOENT') return source; throw error; }
  const manifest = JSON.parse(raw); const target = selectRuntime(manifest);
  const destination = join(cacheRoot, `${manifest.version}-${target.key}-${digest(raw).slice(0, 16)}`);
  if (preparations.has(destination)) return preparations.get(destination);
  const operation = (async () => {
    const verify = async () => {
      const marker = JSON.parse(await readFile(join(destination, 'runtime-target.json'), 'utf8'));
      if (marker.manifestHash !== digest(raw)) throw new Error('Runtime cache identity mismatch');
      for (const file of target.files) if (digest(await readFile(join(destination, safePath(file.path)))) !== file.sha256) throw new Error(`Runtime cache checksum mismatch: ${file.path}`);
    };
    try { await verify(); return destination; } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await mkdir(cacheRoot, { recursive: true, mode: 0o700 });
    const stage = await mkdtemp(join(cacheRoot, '.preparing-'));
    try {
      await cp(source, stage, { recursive: true });
      for (const file of target.files) {
        if (!/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Invalid runtime checksum');
        const compressed = await readFile(join(root, 'native-assets', `${file.sha256}.gz`));
        const bytes = gunzipSync(compressed);
        if (digest(bytes) !== file.sha256) throw new Error(`Runtime payload checksum mismatch: ${file.path}`);
        if (file.native) assertNativeBinary(bytes, target.platform, target.arch, file.path);
        const path = join(stage, safePath(file.path)); await mkdir(dirname(path), { recursive: true });
        await writeFile(path, bytes); await chmod(path, file.executable ? 0o755 : 0o644);
      }
      await writeFile(join(stage, 'runtime-target.json'), JSON.stringify({ ...target, manifestHash: digest(raw), nativeFiles: target.files.filter(f => f.native).map(f => f.path) }));
      try { await rename(stage, destination); } catch (error) {
        if (!['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(error.code)) throw error;
        await verify(); // Another process finished the same immutable cache.
      }
      return destination;
    } finally { await rm(stage, { recursive: true, force: true }); }
  })();
  preparations.set(destination, operation);
  try { return await operation; } catch (error) { preparations.delete(destination); throw error; }
}
