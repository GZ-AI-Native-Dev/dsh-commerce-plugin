// Publishes one built version to three places: the install repository, whose default branch is the plugin package a
// user adds as a plugin address; the source repository's release page, which carries the one universal package and
// its checksum; and the plugin source, which serves the update registry. The package carries the plugin code and the
// platform manifest; the per-system archives are uploaded next to it and fetched by the runtime on first use.
import { readFileSync } from 'node:fs';
import { copyFile, cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, PACKAGE_NAME, compareVersions } from './registry.mjs';
import { releaseNotes } from './release-notes.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const OSS = 'oss://spicy-cc-us/plugins';
const OSS_ENDPOINT = '--endpoint=oss-us-west-1.aliyuncs.com';
const KEEP = 3;
const run = (command, args, options = {}) => options.capture ? execFileSync(command, args, { stdio: 'pipe', encoding: 'utf8', cwd: options.cwd }).trim() : execFileSync(command, args, { stdio: 'inherit', cwd: options.cwd });
const gh = (args, options) => run('gh', args, options);
const ossutil = (args, options) => run('ossutil64', [OSS_ENDPOINT, ...args], options);
const versionOf = tag => /^v(\d+\.\d+\.\d+)$/.exec(tag)?.[1];
const source = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
// The source repository carries the release page and the pull requests.
const releaseRepository = `${new URL(source.repository.url.replace(/^git\+/, '')).pathname.slice(1).replace(/\.git$/, '')}`;
const releaseAddress = `https://github.com/${releaseRepository}`;



// The notes list this version's pull requests as a What's Changed list, then the one universal package to download,
// then how to install it. That package carries every system's components, so a single asset serves them all.
async function publishRelease(payload, version, changes, pullRequests, archivePath) {
  const tag = `v${version}`;
  const tags = gh(['release', 'list', '--repo', releaseRepository, '--json', 'tagName', '--jq', '.[].tagName', '--limit', '100'], { capture: true }).split('\n');
  const previous = tags.filter(name => versionOf(name) && compareVersions(version, versionOf(name)) > 0).sort((a, b) => compareVersions(versionOf(b), versionOf(a)))[0];
  const manifest = JSON.parse(await readFile(join(payload, 'native-manifest.json'), 'utf8'));
  // A version-free copy of the universal package: the plugin market's tarball field points at
  // releases/latest/download/dsh-commerce-plugin-universal.tgz, which must keep working
  // across releases (a versioned filename under latest/download rots on the next release).
  const plain = join(dirname(archivePath), 'dsh-commerce-plugin-universal.tgz');
  await copyFile(archivePath, plain);
  await copyFile(`${archivePath}.sha256`, `${plain}.sha256`);
  const assets = [archivePath, `${archivePath}.sha256`, plain, `${plain}.sha256`];
  const notes = releaseNotes({ pullRepository: releaseRepository, releaseRepository, tag, changes, pullRequests,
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
  ossutil(['cp', '-f', archivePath, `${OSS}/`]);
  ossutil(['cp', '-f', `${archivePath}.sha256`, `${OSS}/`]);
  const prefix = `${OSS}/native/${version}/`;
  // 安装包不再内联平台二进制，归档随包一起产出在 dist/native-<version>/，从这里上传。
  const nativeDirectory = join(dirname(archivePath), `native-${version}`);
  const nativeFiles = await readdir(nativeDirectory).catch(() => { throw new Error(`缺少 ${nativeDirectory}：请先用 pack.mjs 重新构建该版本`); });
  const expected = Object.keys(manifest.targets).length + 1;
  if (nativeFiles.length !== expected) throw new Error(`${nativeDirectory} 有 ${nativeFiles.length} 个文件，应为 ${expected}`);
  ossutil(['cp', '-r', '-f', nativeDirectory + '/', prefix]);
  const listing = ossutil(['ls', prefix.replace(/\/$/, '') + '/', '-s'], { capture: true }).split('\n').filter(line => line.startsWith('oss://'));
  if (listing.length !== Object.keys(manifest.targets).length + 1) throw new Error(`OSS 上 ${prefix} 有 ${listing.length} 个文件，应为 ${Object.keys(manifest.targets).length + 1}`);
  console.log(`OSS ${prefix} 已确认 ${listing.length} 个组件，安装包与校验值已上传`);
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

const arguments_ = process.argv.slice(2);
const dist = resolve(arguments_[0] === undefined ? '/root/video-make/dist' : arguments_[0]);
// A version is published from the pull request that carried it: `--pr <number>`, once per pull request.
const pullNumbers = arguments_.flatMap((value, index) => value === '--pr' ? [arguments_[index + 1]] : []);
if (pullNumbers.some(value => !/^\d+$/.test(value ?? ''))) throw new Error('--pr needs a pull request number');
const pullRequests = pullNumbers.map(value => {
  const [title, author] = gh(['api', `repos/${releaseRepository}/pulls/${value}`, '--jq', '[.title, .user.login] | @tsv'], { capture: true }).split('\t');
  return { number: Number(value), title, author };
});
// 566b6d60 起安装包资产名统一 dsh-commerce-plugin-* 前缀（registry 侧同时兼容新旧前缀）。
const archive = join(dist, `dsh-commerce-plugin-${source.version}-universal.tgz`);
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
  await publishRelease(payload, source.version, record.split(/(?<=。)/).filter(Boolean), pullRequests, archive);
  await prune();
} finally {
  await rm(stage, { recursive: true, force: true });
}