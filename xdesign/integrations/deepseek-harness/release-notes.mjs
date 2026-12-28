// The release page follows the usual release convention: a What's Changed list of the pull requests that made the
// version, then the one universal package to download. The package carries the plugin code and a manifest of the
// platform components; the current system's FFmpeg/libvips archive is downloaded and checksum-verified on first use.
import { DEFAULT_BASE, PACKAGE_NAME } from './registry.mjs';

const megabytes = bytes => `${Math.round(bytes / 1000000)} MB`;

// A version names the pull request that carried it; without one, the version record from the README stands in.
export function changeLines({ pullRepository, changes, pullRequests = [] }) {
  if (pullRequests.length) return pullRequests.map(pull => `* [PR] ${pull.title} by @${pull.author} in https://github.com/${pullRepository}/pull/${pull.number}`);
  return changes.map(change => `* ${change}`);
}

export function releaseNotes({ pullRepository, releaseRepository = pullRepository, tag, changes, pullRequests, archive, previous }) {
  const download = `https://github.com/${releaseRepository}/releases/download/${tag}`;
  return [
    '## What\'s Changed', ...changeLines({ pullRepository, changes, pullRequests }), '',
    '## 下载', '',
    '一个安装包通用，内含插件代码与平台组件清单；FFmpeg 和图片处理组件在首次使用时按当前系统下载并校验（约 47–66 MB，之后复用缓存），macOS（Intel / Apple 芯片）、Windows x64、Linux（x64 / arm64）均无需手动安装。', '',
    `- [\`${archive.name}\`](${download}/${archive.name})（${megabytes(archive.bytes)}）`,
    `- 校验值：[\`${archive.name}.sha256\`](${download}/${archive.name}.sha256)`, '',
    '## 安装 / 更新', '',
    `在 Harness 的「插件」页点「添加插件」，输入安装包地址 \`https://github.com/${releaseRepository}/releases/latest/download/dsh-commerce-plugin-universal.tgz\` 或上面的下载链接并确认，装到的是最新版本；也可以直接用命令行从插件源安装：`, '',
    '```sh',
    `dsh plugin --profile web add ${PACKAGE_NAME}@latest --registry ${DEFAULT_BASE}/registry`,
    '```', '',
    '已经装过旧版本的，在插件详情页的「版本」一栏点「更新」即可，不需要重新输入地址。', '',

    previous ? `**完整改动**：https://github.com/${releaseRepository}/compare/${previous}...${tag}` : '',
    '',
  ].join('\n');
}