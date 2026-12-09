// The release page follows the usual release convention: a What's Changed list of the pull requests that made the
// version, then one download row per system. Every component archive is a release asset named
// `<package>_<version>_<os>_<arch>.tar.gz`, beside one text file that lists their digests.
import { DEFAULT_BASE, PACKAGE_NAME } from './registry.mjs';

const SYSTEM = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };
const architecture = (platform, arch) => platform === 'darwin'
  ? (arch === 'arm64' ? 'Apple 芯片（arm64）' : 'Intel 芯片（x64）')
  : arch;

// One row per archive, sorted the way the release page lists them: by file name, so a system stays together.
export function downloadRows(manifest, { repository, tag }) {
  return Object.values(manifest.targets)
    .map(target => ({ ...target, name: target.archive.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(target => `| ${SYSTEM[target.platform]} | ${architecture(target.platform, target.arch)} | [\`${target.name}\`](https://github.com/${repository}/releases/download/${tag}/${target.name}) |`);
}

// A version names the pull request that carried it; without one, the version record from the README stands in.
export function changeLines({ pullRepository, changes, pullRequests = [] }) {
  if (pullRequests.length) return pullRequests.map(pull => `* [PR] ${pull.title} by @${pull.author} in https://github.com/${pullRepository}/pull/${pull.number}`);
  return changes.map(change => `* ${change}`);
}

export function releaseNotes({ repository, pullRepository, tag, changes, pullRequests, manifest, previous }) {
  const checksums = manifest.checksums;
  return [
    '## What\'s Changed', ...changeLines({ pullRepository, changes, pullRequests }), '',
    '## 组件下载', '',
    'FFmpeg 和图片处理组件按系统分开打包，文件名写明版本、系统和架构。从仓库地址安装和从插件源安装的插件，安装文件里都已带上全部系统的组件，第一次使用不需要下载；发布页这几份同样的文件可以直接下载。', '',
    '| 系统 | 架构 | 文件 |', '| --- | --- | --- |', ...downloadRows(manifest, { repository, tag }), '',
    `校验值：[\`${checksums}\`](https://github.com/${repository}/releases/download/${tag}/${checksums})`, '',
    '## 安装 / 更新', '',
    '在 Harness 的「插件」页点「添加插件」，输入仓库地址并确认，装到的是最新版本：', '',
    `\`https://github.com/${repository}\``, '',
    '用命令行按包名从插件源安装或更新：', '',
    '```sh',
    `dsh plugin --profile web add ${PACKAGE_NAME}@latest --registry ${DEFAULT_BASE}/registry`,
    '```', '',
    previous ? `**完整改动**：https://github.com/${repository}/compare/${previous}...${tag}` : '',
    '',
  ].join('\n');
}