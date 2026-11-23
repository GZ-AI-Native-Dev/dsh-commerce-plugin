// Pinned upstream prebuilds. No compilation or package install on the user's machine.
import { mkdir, readFile, writeFile, cp, rm, readdir, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertPeX64 } from './runtime.mjs';
const assets = [
  ['sqlite.tar.gz', 'https://github.com/WiseLibs/better-sqlite3/releases/download/v12.11.1/better-sqlite3-v12.11.1-node-v137-win32-x64.tar.gz', '4ee5e653174d6ddd301605d351798cdae2613da06c4f37ecdce263021fcf1255'],
  ['ffmpeg.exe.gz', 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-win32-x64.gz', '8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77'],
  ['ffprobe.exe.gz', 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffprobe-win32-x64.gz', 'f309e6223ad89d2fe54bccd420a7709b66fd27540674e92309578ed491a43c8d'],
  ['FFMPEG-LICENSE', 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/win32-x64.LICENSE', '8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903'],
  ['FFMPEG-README', 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/win32-x64.README', 'a636a7183c58006351acbaf35303c0ed85c6e1320fd4e80de453ba6157de6311'],
  ['img-sharp-win32-x64-0.34.5.tgz', 'https://registry.npmjs.org/@img/sharp-win32-x64/-/sharp-win32-x64-0.34.5.tgz', 'e6c77a8f898da7c3fc17bc637e0b7af2bb99e50d61607996967930d97081c388'],
];
export async function walkFiles(root, prefix = '') {
  const paths = [];
  for (const item of await readdir(join(root, prefix), { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isDirectory()) paths.push(...await walkFiles(root, relative));
    else paths.push(relative);
  }
  return paths;
}
export async function prepareWindowsRuntime(backend, cache = join(tmpdir(), 'clipforge-windows-assets')) {
  await mkdir(cache, { recursive: true });
  for (const [name, url, hash] of assets) {
    const path = join(cache, name);
    try { await readFile(path); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      execFileSync('curl', ['-fsSL', '--retry', '2', url, '-o', path]);
    }
    const actual = createHash('sha256').update(await readFile(path)).digest('hex');
    if (actual !== hash) throw new Error(`Checksum mismatch for ${name}; remove the cached asset and retry`);
  }
  const scratch = await mkdtemp(join(tmpdir(), 'clipforge-native-'));
  try {
    execFileSync('tar', ['-xzf', join(cache, 'sqlite.tar.gz'), '-C', scratch]);
    const sqlite = await readFile(join(scratch, 'build/Release/better_sqlite3.node'));
    assertPeX64(sqlite, 'better_sqlite3.node');
    if (!sqlite.includes(Buffer.from('node_register_module_v137'))) throw new Error('SQLite prebuild must export Node ABI 137');
    const sqliteCopies = (await walkFiles(backend)).filter(path => path.endsWith('/better_sqlite3.node'));
    if (!sqliteCopies.length) throw new Error('No bundled SQLite copies to replace');
    for (const path of sqliteCopies) await writeFile(join(backend, path), sqlite);
    // Sharp uses N-API but its .node and libvips DLLs are still OS-specific.
    const img = join(backend, 'node_modules/@img');
    for (const name of await readdir(img)) if (name.startsWith('sharp-')) await rm(join(img, name), { recursive: true, force: true });
    const sharp = join(img, 'sharp-win32-x64'); await mkdir(sharp, { recursive: true });
    execFileSync('tar', ['-xzf', join(cache, 'img-sharp-win32-x64-0.34.5.tgz'), '-C', sharp, '--strip-components=1']);
    const media = join(backend, 'media'); await mkdir(media, { recursive: true });
    for (const name of ['ffmpeg', 'ffprobe']) {
      const binary = gunzipSync(await readFile(join(cache, `${name}.exe.gz`)));
      assertPeX64(binary, name); await writeFile(join(media, `${name}.exe`), binary);
    }
    for (const name of ['FFMPEG-LICENSE', 'FFMPEG-README']) await cp(join(cache, name), join(media, name));
    const nativeFiles = (await walkFiles(backend)).filter(path => /\.(node|dll|exe)$/.test(path));
    for (const path of nativeFiles) assertPeX64(await readFile(join(backend, path)), path);
    const target = { platform: 'win32', arch: 'x64', nodeMajor: 24, nodeAbi: '137', nativeFiles, sources: assets.map(([file, url, sha256]) => ({ file, url, sha256 })) };
    await writeFile(join(backend, 'runtime-target.json'), JSON.stringify(target, null, 2) + '\n');
    return target;
  } finally { await rm(scratch, { recursive: true, force: true }); }
}
