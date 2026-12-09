// Publishes one built version to GitHub and to the plugin source.
// The default branch of the repository becomes the install tree of this version, so that adding the repository
// address installs the newest version. The release v<version> carries the universal package and the native assets
// that such an install downloads by digest; the same assets go to the plugin source, which is tried first.
import { cp, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, compareVersions } from './registry.mjs';
import { GITHUB_RELEASES } from './native-runtime.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const repository = new URL(GITHUB_RELEASES).pathname.split('/').slice(1, 3).join('/');
const OSS = 'oss://ecjoy-media-us-20260921/plugins';
const OSS_ENDPOINT = '--endpoint=oss-us-west-1.aliyuncs.com';
const KEEP = 3;
const RUNTIME_DEPENDENCIES = ['@deepseek-ai/schemastery', 'pinyin-pro', 'playwright', 'undici', 'yaml'];
const run = (command, args, options = {}) => options.capture ? execFileSync(command, args, { stdio: 'pipe', encoding: 'utf8', cwd: options.cwd }).trim() : execFileSync(command, args, { stdio: 'inherit', cwd: options.cwd });
const gh = (args, options) => run('gh', args, options);
const ossutil = (args, options) => run('ossutil64', [OSS_ENDPOINT, ...args], options);
const repositoryAddress = `https://github.com/${repository}`;
const versionOf = tag => /^v(\d+\.\d+\.\d+)$/.exec(tag)?.[1];

// What a package needs at run time: its required dependencies, and the optional ones it can run without when the
// platform leaves them out.
async function runtimeDependencies(directory) {
  const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  return Object.entries({ ...manifest.optionalDependencies, ...manifest.dependencies })
    .map(([name, spec]) => ({ name, optional: manifest.optionalDependencies?.[name] === spec }));
}

// The runtime dependencies sit packed in the tree, beside the plugin, as they do in the archive: an installation
// then asks no package registry. Harness stages some installs against an address that is not npm's, where every
// registry download answers 404.
async function copyRuntimeDependencies(payload, tree, meta) {
  const modules = join(payload, 'node_modules');
  const packed = new Set(RUNTIME_DEPENDENCIES);
  for (const name of RUNTIME_DEPENDENCIES) {
    const closure = [name];
    for (let index = 0; index < closure.length; index++) {
      const directory = join(modules, closure[index]);
      if (!await stat(directory).catch(() => undefined)) throw new Error(`${closure[index]} is not packed beside the plugin`);
      for (const dependency of await runtimeDependencies(directory)) {
        if (closure.includes(dependency.name)) continue;
        const present = await stat(join(modules, dependency.name)).catch(() => undefined);
        if (!present && dependency.optional) continue;
        if (!present) throw new Error(`${closure[index]} needs ${dependency.name}, which is not packed`);
        closure.push(dependency.name);
      }
    }
    for (const dependency of closure) packed.add(dependency);
  }
  meta.bundledDependencies = [...packed].sort();
  for (const name of packed) {
    const target = join(tree, 'node_modules', name);
    await mkdir(dirname(target), { recursive: true });
    await cp(join(modules, name), target, { recursive: true, dereference: true });
  }
}

async function publishTree(payload, stage, version, treeOnly) {
  const tree = join(stage, 'tree');
  const excluded = new Set(['node_modules', 'native-assets'].map(name => join(payload, name)));
  await cp(payload, tree, { recursive: true, filter: path => !excluded.has(path) });
  const meta = JSON.parse(await readFile(join(tree, 'package.json'), 'utf8'));
  meta.files = meta.files.filter(path => path !== 'native-assets');
  await copyRuntimeDependencies(payload, tree, meta);
  meta.files = meta.files.filter(path => path !== 'native-assets');
  if (Object.keys(meta.scripts ?? {}).some(name => /^(pre|post)?install$|^prepare$/.test(name))) throw new Error('The manifest runs a script on install');
  await writeFileJson(join(tree, 'package.json'), meta);
  const pluginReadme = await readFile(join(tree, 'README.md'), 'utf8');
  await writeFileText(join(tree, 'README.md'), [
    '# 电商广告（ClipForge）· DeepSeek Harness 插件', '',
    '在 DeepSeek Harness 里，给一个商品链接或几张商品图，直接生成带货短视频。', '',
    '## 安装', '',
    `1. 打开 Harness 的「插件」页，点「添加插件」。`,
    `2. 输入本仓库地址并确认：${repositoryAddress}`, '',
    '仓库的默认分支始终是最新版本，输入仓库地址安装的就是最新版。安装包不附带 FFmpeg 和图片处理组件，第一次使用时插件会自动下载并校验。', '',
    `也可以安装指定版本：在「添加插件」里输入该版本安装包的下载地址，地址见 [Releases](${GITHUB_RELEASES})。`, '',
    '## 插件说明', '', pluginReadme,
  ].join('\n'));
  await writeFileText(join(tree, '.gitattributes'), '* -text\n');
  await writeFileText(join(tree, '.gitignore'), '/native-assets/\n');
  if (treeOnly !== undefined) {
    await rm(treeOnly, { recursive: true, force: true });
    await mkdir(dirname(treeOnly), { recursive: true });
    await rename(tree, treeOnly);
    console.log(`安装文件已生成在 ${treeOnly}`);
    return;
  }
  const clone = join(stage, 'repo');
  run('git', ['clone', '--quiet', '--depth', '1', `${repositoryAddress}.git`, clone]);
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: clone, encoding: 'utf8' }).split('\0').filter(Boolean);
  if (tracked.length) run('git', ['rm', '-r', '-q', '--', ...tracked], { cwd: clone });
  await cp(tree, clone, { recursive: true });
  const git = (...args) => run('git', args, typeof args.at(-1) === 'object' ? { ...args.pop(), cwd: clone } : { cwd: clone });
  git('add', '-A');
  if (git('status', '--porcelain', { capture: true }) !== '') git('commit', '--quiet', '-m', `发布 ${version}`, '-m', '由发布脚本生成的安装文件。');
  git('push', '--quiet', 'origin', 'HEAD');
  console.log(`${repositoryAddress} 默认分支已更新为 ${version}（${run('git', ['rev-parse', '--short', 'HEAD'], { cwd: clone, capture: true })}）`);
}

async function publishRelease(payload, archive, version) {
  const assets = [archive, `${archive}.sha256`];
  const manifest = JSON.parse(await readFile(join(payload, 'native-manifest.json'), 'utf8'));
  const digests = new Set(Object.values(manifest.targets).flatMap(target => target.files.map(file => file.sha256)));
  for (const sha256 of digests) {
    const file = join(payload, 'native-assets', `${sha256}.gz`);
    await stat(file);
    assets.push(file);
  }
  const tag = `v${version}`;
  const existing = gh(['release', 'list', '--repo', repository, '--json', 'tagName', '--jq', '.[].tagName', '--limit', '100'], { capture: true }).split('\n');
  const notes = `- 安装包：\`${basename(archive)}\`（校验值在同名 \`.sha256\` 文件里）\n- 其余文件是 FFmpeg 和图片处理组件，由从仓库地址安装的插件按校验值自动下载，不需要手动下载。`;
  if (existing.includes(tag)) gh(['release', 'upload', '--repo', repository, tag, '--clobber', ...assets]);
  else gh(['release', 'create', '--repo', repository, tag, '--title', tag, '--notes', notes, ...assets]);
  console.log(`Release ${tag} 已上传 ${assets.length} 个文件`);
  const prefix = `${OSS}/native/${version}/`;
  ossutil(['cp', '-r', '-f', join(payload, 'native-assets') + '/', prefix]);
  const uploaded = ossutil(['ls', prefix.replace(/\/$/, '') + '/', '-s'], { capture: true }).split('\n').filter(line => line.startsWith('oss://'));
  if (uploaded.length !== digests.size) throw new Error(`OSS 上 ${prefix} 有 ${uploaded.length} 个文件，应为 ${digests.size}`);
  console.log(`OSS ${prefix} 已上传 ${uploaded.length} 个组件`);
}

async function prune() {
  const tags = gh(['release', 'list', '--repo', repository, '--json', 'tagName', '--limit', '100', '--jq', '.[].tagName'], { capture: true }).split('\n').filter(tag => versionOf(tag));
  const kept = tags.sort((a, b) => compareVersions(versionOf(b), versionOf(a))).slice(0, KEEP);
  for (const tag of tags.filter(tag => !kept.includes(tag))) {
    gh(['release', 'delete', '--repo', repository, tag, '--yes']);
    run('git', ['push', '--quiet', `${repositoryAddress}.git`, `:refs/tags/${tag}`]);
    console.log(`已删除 ${tag} 的 Release`);
  }
  for (const directory of ossutil(['ls', `${OSS}/native/`, '-d', '-s'], { capture: true }).split('\n')) {
    const version = /native\/(\d+\.\d+\.\d+)\/$/.exec(directory)?.[1];
    if (version && !kept.some(tag => versionOf(tag) === version)) {
      for (const object of ossutil(['ls', directory, '-s'], { capture: true }).split('\n').filter(line => line.startsWith('oss://'))) ossutil(['rm', '-f', object]);
      console.log(`已删除 OSS ${directory}`);
    }
  }
}

const writeFileText = (path, text) => writeFile(path, text.endsWith('\n') ? text : text + '\n');
const writeFileJson = (path, value) => writeFileText(path, JSON.stringify(value, null, 2));

const source = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const arguments_ = process.argv.slice(2);
const treeOnlyFlag = arguments_.indexOf('--tree-only');
if (treeOnlyFlag !== -1 && arguments_[treeOnlyFlag + 1] === undefined) throw new Error('--tree-only needs a directory');
const dist = resolve(arguments_[0] === undefined || arguments_[0] === '--tree-only' ? '/root/video-make/dist' : arguments_[0]);
const treeOnly = treeOnlyFlag === -1 ? undefined : resolve(arguments_[treeOnlyFlag + 1]);
const archive = join(dist, `${PACKAGE_NAME}-${source.version}-universal.tgz`);
await stat(archive);
await stat(`${archive}.sha256`);
const stage = await mkdtemp(join('/tmp', 'clipforge-publish-github-'));
try {
  execFileSync('tar', ['-xzf', archive, '-C', stage]);
  const payload = join(stage, 'package');
  const published = JSON.parse(await readFile(join(payload, 'package.json'), 'utf8'));
  if (published.version !== source.version) throw new Error(`${basename(archive)} is version ${published.version}, the source is ${source.version}`);
  await publishTree(payload, stage, source.version, treeOnly);
  if (treeOnly === undefined) {
    await publishRelease(payload, archive, source.version);
    await prune();
  }
} finally {
  await rm(stage, { recursive: true, force: true });
}
