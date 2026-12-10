// Publishes one built version: the install tree goes to the repository a user adds as a plugin address, the release
// page and the pull requests live in the source repository, and the universal package (with its checksum) rides on
// that release. The components themselves stay inside the package and on the plugin source.
import { readFileSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, compareVersions } from './registry.mjs';
import { GITHUB_RELEASES } from './native-runtime.mjs';
import { releaseNotes } from './release-notes.mjs';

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
const source = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
// The source repository carries the release page and the pull requests; the install repository is the one a user
// adds as a plugin address.
const pullRepository = new URL(source.repository.url.replace(/^git\+/, '')).pathname.slice(1).replace(/\.git$/, '');
const releaseRepository = pullRepository;
const releaseAddress = `https://github.com/${releaseRepository}`;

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
  // The repository install carries every system's components beside the plugin, so a first use reads them from disk
  // instead of downloading. Only the dependency tree is replaced by the runtime closure copied below.
  const excluded = new Set(['node_modules'].map(name => join(payload, name)));
  await cp(payload, tree, { recursive: true, filter: path => !excluded.has(path) });
  const meta = JSON.parse(await readFile(join(tree, 'package.json'), 'utf8'));
  await copyRuntimeDependencies(payload, tree, meta);
  if (Object.keys(meta.scripts ?? {}).some(name => /^(pre|post)?install$|^prepare$/.test(name))) throw new Error('The manifest runs a script on install');
  await writeFileJson(join(tree, 'package.json'), meta);
  const pluginReadme = await readFile(join(tree, 'README.md'), 'utf8');
  await writeFileText(join(tree, 'README.md'), [
    '# 电商广告（ClipForge）· DeepSeek Harness 插件', '',
    '在 DeepSeek Harness 里，给一个商品链接或几张商品图，直接生成带货短视频。', '',
    '## 安装', '',
    `1. 打开 Harness 的「插件」页，点「添加插件」。`,
    `2. 输入本仓库地址并确认：${repositoryAddress}`, '',
    '仓库的默认分支始终是最新版本，输入仓库地址安装的就是最新版。安装文件里已带 FFmpeg 和图片处理组件（macOS Intel、macOS Apple 芯片、Windows x64、Linux x64、Linux arm64 各一份），第一次使用不需要下载。', '',
    '也可以用命令行按包名从插件源安装或更新：', '',
    '```sh',
    `dsh plugin --profile web add ${PACKAGE_NAME}@latest --registry ${DEFAULT_BASE}/registry`,
    '```', '',
    `也可以安装指定版本：在「添加插件」里输入该版本安装包的下载地址，例如 \`${DEFAULT_BASE}/${PACKAGE_NAME}-${version}-universal.tgz\`。插件源只保留最近三个版本的安装包。`, '',
    '## 插件说明', '', pluginReadme,
  ].join('\n'));
  await writeFileText(join(tree, '.gitattributes'), '* -text\n');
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

// The notes list this version's pull requests as a What's Changed list, then the one universal package to download,
// then how to install it. That package carries every system's components, so a single asset serves them all.
async function publishRelease(payload, version, changes, pullRequests, archivePath) {
  const tag = `v${version}`;
  const tags = gh(['release', 'list', '--repo', releaseRepository, '--json', 'tagName', '--jq', '.[].tagName', '--limit', '100'], { capture: true }).split('\n');
  const previous = tags.filter(name => versionOf(name) && compareVersions(version, versionOf(name)) > 0).sort((a, b) => compareVersions(versionOf(b), versionOf(a)))[0];
  const manifest = JSON.parse(await readFile(join(payload, 'native-manifest.json'), 'utf8'));
  const assets = [archivePath, `${archivePath}.sha256`];
  const notes = releaseNotes({ repository, pullRepository, releaseRepository, tag, changes, pullRequests,
    archive: { name: basename(archivePath), bytes: (await stat(archivePath)).size }, previous });
  if (tags.includes(tag)) {
    gh(['release', 'edit', '--repo', releaseRepository, tag, '--notes', notes]);
    for (const asset of gh(['release', 'view', '--repo', releaseRepository, tag, '--json', 'assets', '--jq', '.assets[].name'], { capture: true }).split('\n').filter(Boolean))
      gh(['release', 'delete-asset', '--repo', releaseRepository, tag, asset, '--yes']);
  } else gh(['release', 'create', '--repo', releaseRepository, tag, '--title', tag, '--notes', notes]);
  gh(['release', 'upload', tag, ...assets, '--repo', releaseRepository]);
  const uploaded = Number(gh(['release', 'view', '--repo', releaseRepository, tag, '--json', 'assets', '--jq', '.assets | length'], { capture: true }));
  if (uploaded !== assets.length) throw new Error(`Release ${tag} carries ${uploaded} files, expected ${assets.length}`);
  console.log(`Release ${tag} 已发布：通用安装包与校验值`);
  const prefix = `${OSS}/native/${version}/`;
  ossutil(['cp', '-r', '-f', join(payload, 'native-assets') + '/', prefix]);
  const listing = ossutil(['ls', prefix.replace(/\/$/, '') + '/', '-s'], { capture: true }).split('\n').filter(line => line.startsWith('oss://'));
  if (listing.length !== assets.length) throw new Error(`OSS 上 ${prefix} 有 ${listing.length} 个文件，应为 ${assets.length}`);
  console.log(`OSS ${prefix} 已确认 ${listing.length} 个组件`);
}

async function prune() {
  const tags = gh(['release', 'list', '--repo', releaseRepository, '--json', 'tagName', '--limit', '100', '--jq', '.[].tagName'], { capture: true }).split('\n').filter(tag => versionOf(tag));
  const kept = tags.sort((a, b) => compareVersions(versionOf(b), versionOf(a))).slice(0, KEEP);
  for (const tag of tags.filter(tag => !kept.includes(tag))) {
    gh(['release', 'delete', '--repo', releaseRepository, tag, '--yes']);
    run('git', ['push', '--quiet', `${releaseAddress}.git`, `:refs/tags/${tag}`]);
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

const arguments_ = process.argv.slice(2);
const treeOnlyFlag = arguments_.indexOf('--tree-only');
if (treeOnlyFlag !== -1 && arguments_[treeOnlyFlag + 1] === undefined) throw new Error('--tree-only needs a directory');
const dist = resolve(arguments_[0] === undefined || arguments_[0] === '--tree-only' ? '/root/video-make/dist' : arguments_[0]);
const treeOnly = treeOnlyFlag === -1 ? undefined : resolve(arguments_[treeOnlyFlag + 1]);
// A version is published from the pull request that carried it: `--pr <number>`, once per pull request.
const pullNumbers = arguments_.flatMap((value, index) => value === '--pr' ? [arguments_[index + 1]] : []);
if (pullNumbers.some(value => !/^\d+$/.test(value ?? ''))) throw new Error('--pr needs a pull request number');
const pullRequests = pullNumbers.map(value => {
  const [title, author] = gh(['api', `repos/${pullRepository}/pulls/${value}`, '--jq', '[.title, .user.login] | @tsv'], { capture: true }).split('\t');
  return { number: Number(value), title, author };
});
const archive = join(dist, `${PACKAGE_NAME}-${source.version}-universal.tgz`);
await stat(archive);
await stat(`${archive}.sha256`);
const stage = await mkdtemp(join('/tmp', 'clipforge-publish-github-'));
try {
  execFileSync('tar', ['-xzf', archive, '-C', stage]);
  const payload = join(stage, 'package');
  const published = JSON.parse(await readFile(join(payload, 'package.json'), 'utf8'));
  if (published.version !== source.version) throw new Error(`${basename(archive)} is version ${published.version}, the source is ${source.version}`);
  const record = (await readFile(join(root, 'README.md'), 'utf8')).match(new RegExp(`^- ${source.version}：(.+)$`, 'm'))?.[1];
  if (!record) throw new Error(`README.md has no record for ${source.version}`);
  await publishTree(payload, stage, source.version, treeOnly);
  if (treeOnly === undefined) {
    await publishRelease(payload, source.version, record.split(/(?<=。)/).filter(Boolean), pullRequests, archive);
    await prune();
  }
} finally {
  await rm(stage, { recursive: true, force: true });
}
