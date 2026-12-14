import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildNative } from './build-native.mjs';

// 发布到 npm：插件市场只把 npm 的 dist-tags.latest 当作「最新版本」显示
// （probe-npm 读取仓库 package.json 的 name，再用 registry 的 latest 填 version）。
// 与 universal 安装包的区别：不带 native-assets（平台二进制运行时按需下载并校验），
// 依赖交给 npm 安装，所以包体只有代码本身。
// 用法：node npm-publish.mjs [--dry-run]
const root = dirname(fileURLToPath(import.meta.url));
const sourceRoot = resolve(root, '../..');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const dryRun = process.argv.includes('--dry-run');
if (pkg.files.includes('native-assets')) throw new Error('package.json files 不应包含 native-assets：npm 包不带平台二进制，运行时按需下载');
if (!pkg.repository?.url?.includes('dsh-commerce-plugin')) throw new Error('package.json 缺少指向本仓库的 repository，市场无法把 npm 包与仓库对应');

// native-manifest.json 决定运行时按哪个版本号、哪个校验值下载平台二进制。
// 源码树里的副本是上一次就地构建的产物，版本号会落后；发布前按当前版本重新生成。
const stage = await mkdtemp(join(tmpdir(), 'clipforge-npm-manifest-'));
try {
  await writeFile(join(stage, 'package.json'), JSON.stringify({ version: pkg.version }));
  await buildNative(stage, sourceRoot);
  const manifest = JSON.parse(await readFile(join(stage, 'native-manifest.json'), 'utf8'));
  await writeFile(join(root, 'native-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`native manifest ${manifest.version} · ${Object.keys(manifest.targets).length} targets`);
} finally {
  await rm(stage, { recursive: true, force: true });
}

// engine.mjs 是打包时由 esbuild 生成的运行时代码，发布前必须与源码同步。
execFileSync(join(sourceRoot, 'node_modules/.bin/esbuild'), [
  join(root, 'native-engine.mjs'), '--bundle', '--platform=node', '--format=esm', '--target=node22',
  '--external:./native-runtime.mjs', '--external:./runtime-options.mjs', '--external:./rsi/lessons.mjs', '--external:playwright',
  `--outfile=${join(root, 'engine.mjs')}`,
], { stdio: 'inherit' });

const args = ['publish', '--access', 'public', '--ignore-scripts', ...(dryRun ? ['--dry-run'] : [])];
console.log(`${dryRun ? 'dry-run ' : ''}npm ${pkg.name}@${pkg.version}`);
execFileSync('npm', args, { cwd: root, stdio: 'inherit' });