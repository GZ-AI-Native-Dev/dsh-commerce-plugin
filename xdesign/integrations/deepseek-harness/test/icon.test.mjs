import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

test('the declared icon is shipped and is a square SVG', async () => {
  assert.equal(manifest.icon, 'icon.svg');
  assert.ok(manifest.files.includes('icon.svg'), 'the icon ships');
  const svg = await readFile(new URL('../icon.svg', import.meta.url), 'utf8');
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 128 128">/);
  assert.ok(!/<script|<foreignObject|onload=/i.test(svg), 'the icon must be a static image');
});
