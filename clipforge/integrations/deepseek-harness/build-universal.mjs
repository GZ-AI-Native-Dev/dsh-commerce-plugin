import { readFile, writeFile, mkdir, rm, mkdtemp, chmod, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { gunzipSync, gzipSync } from 'node:zlib';
import { walkFiles } from './windows-runtime.mjs';
import { assertNativeBinary, digest } from './universal-runtime.mjs';

export async function buildUniversal(payload, cache = join(tmpdir(), 'clipforge-universal-assets')) {
  const lock = JSON.parse(await readFile(new URL('./native-assets-lock.json', import.meta.url), 'utf8'));
  const backend = join(payload, 'backend');
  const version = JSON.parse(await readFile(join(payload, 'package.json'), 'utf8')).version;
  const manifest = { version, buildId: (await readFile(join(backend, '.next/BUILD_ID'), 'utf8')).trim(), targets: {}, sources: lock.assets };
  const sqliteCopies = (await walkFiles(backend)).filter(p => p.endsWith('/better_sqlite3.node'));
  if (sqliteCopies.length < 2) throw new Error('Expected both root and traced SQLite binaries');
  for (const path of sqliteCopies) await rm(join(backend, path));
  for (const name of await readdir(join(backend, 'node_modules/@img'))) {
    if (name.startsWith('sharp-')) await rm(join(backend, 'node_modules/@img', name), { recursive: true, force: true });
  }
  await rm(join(backend, 'media'), { recursive: true, force: true });
  await rm(join(backend, 'runtime-target.json'), { force: true });
  const blobs = join(payload, 'native-assets'); await mkdir(blobs);
  const stored = new Set();
  async function add(files, path, bytes, platform, arch, executable = false) {
    const native = executable || /\.(node|dll|dylib)$|\.so(?:\.|$)/.test(path);
    if (native) assertNativeBinary(bytes, platform, arch, path);
    const sha256 = digest(bytes);
    if (!stored.has(sha256)) { await writeFile(join(blobs, `${sha256}.gz`), gzipSync(bytes, { level: 6 })); stored.add(sha256); }
    files.push({ path, sha256, native, executable });
  }
  for (const target of lock.targets) {
    const [platform, arch] = target.split('-'); const common = []; const sqlite = {};
    for (const asset of lock.assets.filter(a => a.target === target)) {
      const path = join(cache, asset.name);
      await mkdir(cache, { recursive: true });
      try { await readFile(path); } catch (e) { if (e.code !== 'ENOENT') throw e; execFileSync('curl', ['-fsSL', '--retry', '2', asset.url, '-o', path]); }
      const bytes = await readFile(path);
      if (digest(bytes) !== asset.sha256) throw new Error(`Upstream checksum mismatch: ${asset.name}`);
      if (asset.name.startsWith('ffmpeg-') || asset.name.startsWith('ffprobe-')) {
        await add(common, `media/${asset.name.split('-')[0]}${platform === 'win32' ? '.exe' : ''}`, gunzipSync(bytes), platform, arch, true);
      } else if (/\.(LICENSE|README)$/.test(asset.name)) {
        await add(common, `media/FFMPEG-${asset.name.split('.').at(-1)}`, bytes, platform, arch);
      } else {
        const scratch = await mkdtemp(join(tmpdir(), 'clipforge-asset-'));
        try {
          execFileSync('tar', ['--no-same-owner', '-xzf', path, '-C', scratch]);
          if (asset.name.startsWith('better-sqlite3-')) {
            const abi = asset.name.match(/node-v(\d+)-/)[1]; const binary = await readFile(join(scratch, 'build/Release/better_sqlite3.node'));
            if (!binary.includes(Buffer.from(`node_register_module_v${abi}`))) throw new Error(`SQLite ABI mismatch: ${asset.name}`);
            sqlite[abi] = [];
            for (const file of sqliteCopies) await add(sqlite[abi], file, binary, platform, arch);
          } else {
            for (const file of await walkFiles(join(scratch, 'package'))) await add(common, `node_modules/${asset.package}/${file}`, await readFile(join(scratch, 'package', file)), platform, arch);
          }
        } finally { await rm(scratch, { recursive: true, force: true }); }
      }
    }
    for (const abi of lock.nodeAbis) {
      if (!sqlite[abi]) throw new Error(`Missing ${target} ABI ${abi}`);
      manifest.targets[`${target}-abi${abi}`] = { platform, arch, nodeAbi: abi, nodeMajor: abi === '127' ? 22 : 24, files: [...common, ...sqlite[abi]] };
    }
    console.log(`Validated ${target}, Node 22/24`);
  }
  // Shared runtime must contain no residual build-machine native files.
  for (const path of await walkFiles(backend)) if (/\.(node|dll|dylib|exe)$|\.so(?:\.|$)/.test(path)) throw new Error(`Unclassified native dependency: ${path}`);
  const shared = [];
  for (const path of (await walkFiles(backend)).sort()) shared.push([path, digest(await readFile(join(backend, path)))]);
  manifest.sharedFilesHash = digest(Buffer.from(JSON.stringify(shared)));
  await writeFile(join(payload, 'universal-runtime.json'), JSON.stringify(manifest, null, 2) + '\n');
}
