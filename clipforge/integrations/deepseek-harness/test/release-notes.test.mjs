import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digest } from '../native-runtime.mjs';
import { changeLines, downloadRows, releaseNotes } from '../release-notes.mjs';

const manifest = {
  version: '9.9.9',
  checksums: 'dsh-clipforge-commerce_9.9.9_sha256_checksums.txt',
  targets: {
    'linux-arm64': { platform: 'linux', arch: 'arm64', archive: { name: 'dsh-clipforge-commerce_9.9.9_linux_arm64.tar.gz', sha256: digest('linux-arm64') } },
    'win32-x64': { platform: 'win32', arch: 'x64', archive: { name: 'dsh-clipforge-commerce_9.9.9_windows_amd64.tar.gz', sha256: digest('windows') } },
    'darwin-arm64': { platform: 'darwin', arch: 'arm64', archive: { name: 'dsh-clipforge-commerce_9.9.9_darwin_arm64.tar.gz', sha256: digest('mac-arm') } },
  },
};
const repository = 'GZ-AI-Native-Dev/dsh-clipforge-commerce';
const pullRepository = 'GZ-AI-Native-Dev/dsh-plugin';
const tag = 'v9.9.9';

test('the download table names every system and links its own archive, in file-name order', () => {
  assert.deepEqual(downloadRows(manifest, { repository, tag }), [
    '| macOS | Apple 芯片（arm64） | [`dsh-clipforge-commerce_9.9.9_darwin_arm64.tar.gz`](https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce/releases/download/v9.9.9/dsh-clipforge-commerce_9.9.9_darwin_arm64.tar.gz) |',
    '| Linux | arm64 | [`dsh-clipforge-commerce_9.9.9_linux_arm64.tar.gz`](https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce/releases/download/v9.9.9/dsh-clipforge-commerce_9.9.9_linux_arm64.tar.gz) |',
    '| Windows | x64 | [`dsh-clipforge-commerce_9.9.9_windows_amd64.tar.gz`](https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce/releases/download/v9.9.9/dsh-clipforge-commerce_9.9.9_windows_amd64.tar.gz) |',
  ]);
});

test('a version names the pull requests that carried it, one bullet each, in the release convention', () => {
  assert.deepEqual(changeLines({ pullRepository, changes: ['ignored'], pullRequests: [
    { number: 12, title: '安装：仓库地址安装也带上全部组件', author: 'GSgysjvx' },
    { number: 13, title: '发布：按系统列出组件', author: 'GSgysjvx' },
  ] }), [
    '* [PR] 安装：仓库地址安装也带上全部组件 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-plugin/pull/12',
    '* [PR] 发布：按系统列出组件 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-plugin/pull/13',
  ]);
  assert.deepEqual(changeLines({ pullRepository, changes: ['第一处改动。'] }), ['* 第一处改动。']);
});

test('the notes open with the What\'s Changed list, then the downloads, then how to install', () => {
  const notes = releaseNotes({ repository, pullRepository, tag, changes: ['第一处改动。'], pullRequests: [
    { number: 12, title: '安装：仓库地址安装也带上全部组件', author: 'GSgysjvx' },
  ], manifest, previous: 'v9.9.8' });
  const lines = notes.split('\n');
  assert.equal(lines[0], "## What's Changed");
  assert.deepEqual(lines.slice(1, 3), [
    '* [PR] 安装：仓库地址安装也带上全部组件 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-plugin/pull/12',
    '',
  ]);
  assert.ok(notes.includes('## 组件下载'));
  assert.ok(notes.includes('| 系统 | 架构 | 文件 |'));
  assert.ok(notes.includes('https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce/releases/download/v9.9.9/dsh-clipforge-commerce_9.9.9_sha256_checksums.txt'));
  assert.ok(notes.includes('`https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce`'));
  assert.ok(notes.trimEnd().endsWith('**完整改动**：https://github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce/compare/v9.9.8...v9.9.9'));
});