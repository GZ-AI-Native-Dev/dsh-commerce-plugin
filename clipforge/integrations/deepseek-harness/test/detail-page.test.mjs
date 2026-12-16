import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { showcaseFile, detailFile } from '../index.mjs';

const root = new URL('..', import.meta.url);
const read = async path => (await readFile(new URL(path, root))).toString();
const size = async path => (await stat(new URL(path, root))).size;

test('each language names a detail document whose banner ships beside it', async () => {
  const manifest = JSON.parse(await read('package.json'));
  assert.ok(manifest.exports['./locale/*.json']);
  assert.ok(manifest.files.includes('docs'));
  const languages = ['zh', 'zh-tw', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'it', 'ar', 'hi', 'th', 'vi', 'id', 'tr'];
  for (const language of languages) {
    const locale = JSON.parse(await read(`locale/${language}.json`));
    assert.ok(locale.meta.title && locale.meta.description);
    assert.equal(locale.meta.detail, `docs/detail.${language}.md`);
    const document = await read(locale.meta.detail);
    assert.ok(Buffer.byteLength(document) < 1024 * 1024);
    for (const [, destination] of document.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      assert.equal(destination, `banner.${language}.jpg`);
      assert.ok((await size(join('docs', destination))) < 5 * 1024 * 1024);
    }
    assert.ok(document.includes('registry'));
    assert.ok(!document.includes('github.com/GZ-AI-Native-Dev/dsh-clipforge-commerce'));
  }
});

test('the detail route serves localized meta, markdown and banner with English fallback', async () => {
  const german = await detailFile('de');
  assert.equal(german.language, 'de');
  assert.equal(german.title, 'Handelsanzeigen');
  assert.match(german.description, /Produktlink/);
  assert.match(german.markdown, /## Installieren/);
  assert.equal(german.banner.type, 'image/jpeg');
  assert.equal(Buffer.from(german.banner.bytes, 'base64').subarray(0, 2).toString('hex'), 'ffd8');
  const traditional = await detailFile('zh-TW');
  assert.equal(traditional.language, 'zh-TW');
  assert.match(traditional.title, /電商廣告/);
  assert.match(traditional.markdown, /banner\.zh-tw\.jpg/);
  const fallback = await detailFile('../../package.json');
  assert.equal(fallback.language, 'en');
  assert.equal(fallback.title, 'Commerce Ads');
});

test('every clip the showcase names is packed, and other files stay unreachable', async () => {
  const client = await read('client.js');
  const groups = client.slice(client.indexOf('const SHOWCASE_GROUPS'), client.indexOf('const showcaseStyles'));
  const names = [...groups.matchAll(/name: '([a-z0-9-]+)'/g)].map(match => match[1]);
  const packed = (await readdir(new URL('showcase', root))).sort();
  assert.deepEqual([...new Set(names)].flatMap(name => [`${name}.jpg`, `${name}.mp4`]).sort(), packed);
  for (const name of names) {
    const poster = await showcaseFile(`${name}.jpg`);
    assert.equal(poster.type, 'image/jpeg');
    const clip = await showcaseFile(`${name}.mp4`);
    assert.equal(clip.type, 'video/mp4');
    assert.equal(Buffer.from(clip.bytes, 'base64').subarray(4, 8).toString(), 'ftyp');
  }
  for (const name of ['../package.json', 'package.json', 'showcase/lv-original.mp4', 'lv-original.mp4 ', 'lv-original.png', 'lv-original', ''])
    await assert.rejects(showcaseFile(name), /未知的展示文件/);
});

test('the showcase section only renders on its own plugin page', async () => {
  const client = await read('client.js');
  assert.match(client, /plugins\.detail\.section/);
  assert.match(client, /subject\.pkg\?\.name === 'dsh-clipforge-commerce'/);
  assert.match(client, /loadShowcase\(rpc, `\$\{clip\.name\}\.mp4`\)/);
});
