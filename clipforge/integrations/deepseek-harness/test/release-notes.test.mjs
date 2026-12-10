import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeLines, releaseNotes } from '../release-notes.mjs';

const pullRepository = 'GZ-AI-Native-Dev/dsh-commerce-plugin';
const installRepository = 'GZ-AI-Native-Dev/dsh-commerce-install';
const tag = 'v9.9.9';
const archive = { name: 'dsh-commerce-plugin-9.9.9-universal.tgz', bytes: 509639150 };

test('a version names the pull requests that carried it, one bullet each, in the release convention', () => {
  assert.deepEqual(changeLines({ pullRepository, changes: ['ignored'], pullRequests: [
    { number: 12, title: '安装：仓库地址安装也带上全部组件', author: 'GSgysjvx' },
    { number: 13, title: '发布：改为一个通用安装包', author: 'GSgysjvx' },
  ] }), [
    '* [PR] 安装：仓库地址安装也带上全部组件 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/pull/12',
    '* [PR] 发布：改为一个通用安装包 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/pull/13',
  ]);
  assert.deepEqual(changeLines({ pullRepository, changes: ['第一处改动。'] }), ['* 第一处改动。']);
});

test('the notes open with the What\'s Changed list, then one universal package to download, then how to install', () => {
  const notes = releaseNotes({ pullRepository, installRepository, tag, changes: ['第一处改动。'], pullRequests: [
    { number: 12, title: '发布：改为一个通用安装包', author: 'GSgysjvx' },
  ], archive, previous: 'v9.9.8' });
  const lines = notes.split('\n');
  assert.equal(lines[0], "## What's Changed");
  assert.deepEqual(lines.slice(1, 3), [
    '* [PR] 发布：改为一个通用安装包 by @GSgysjvx in https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/pull/12',
    '',
  ]);
  assert.ok(notes.includes('## 下载'));
  assert.ok(notes.includes('一个安装包通用'));
  assert.ok(notes.includes('- [`dsh-commerce-plugin-9.9.9-universal.tgz`](https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/download/v9.9.9/dsh-commerce-plugin-9.9.9-universal.tgz)（486 MB）'));
  assert.ok(notes.includes('- 校验值：[`dsh-commerce-plugin-9.9.9-universal.tgz.sha256`](https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/download/v9.9.9/dsh-commerce-plugin-9.9.9-universal.tgz.sha256)'));
  assert.ok(!notes.includes('| 系统 | 架构 | 文件 |'));
  assert.ok(notes.includes('`https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`'));
  assert.ok(notes.includes('dsh plugin --profile web add dsh-clipforge-commerce@latest'));
  assert.ok(!notes.includes('dsh-clipforge-commerce.git'));
  assert.ok(notes.trimEnd().endsWith('**完整改动**：https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/compare/v9.9.8...v9.9.9'));
});