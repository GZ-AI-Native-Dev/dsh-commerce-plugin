import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { checkReplicaEvidence, compareReplicaEvidence } from '../skills/ui-component-library/scripts/ui-replica-evidence.mjs';

const script = fileURLToPath(new URL('../skills/ui-component-library/scripts/ui-replica-evidence.mjs', import.meta.url));
const run = promisify(execFile);
const works = [
  { id: 'component', url: 'https://reference.test/widget', scope: 'component' },
  { id: 'page', url: 'https://reference.test/', scope: 'site' },
];
const phases = ['start', 'intermediate', 'end'];
const none = () => ({ observed: true, note: 'Inspected the scoped content; no interactive state was present.' });

function fixture() {
  return works.flatMap((work) => [1440, 375].map((width) => {
    const capture = {
      workId: work.id,
      url: work.url,
      viewport: { width, height: width === 1440 ? 900 : 812 },
      screenshot: `${work.id}-${width}.png`,
      measurements: { hero: { x: 24, y: 48, width: width - 48, height: 210, fontSize: 18 } },
    };
    if (work.id === 'component' && width === 1440) capture.interactions = [{
      name: 'card-hover', trigger: { type: 'hover', target: 'card' },
      durationMs: 200, delayMs: 20, easing: 'ease-out', reducedMotion: 'reduced',
      samples: Object.fromEntries(phases.map((phase, i) => [phase, {
        atMs: [0, 120, 250][i], measurements: { card: { translateY: [0, -7, -10][i], opacity: [0.7, 0.9, 1][i] } },
      }])),
    }];
    else capture.noInteraction = none();
    return capture;
  }));
}

const check = (evidence) => checkReplicaEvidence({ works, evidence });
const compare = (evidence, implementation) => compareReplicaEvidence({ works, evidence, implementation });
const codes = (result) => result.findings.map(({ code }) => code);

function motion(captures) {
  return captures.find(({ workId, viewport }) => workId === 'component' && viewport.width === 1440).interactions[0];
}

test('validates two responsive captures per work; URL canonicalization preserves route identity', () => {
  const data = fixture();
  data[2].url = 'https://REFERENCE.test:443';
  const result = check(data);
  assert.equal(result.ok, true);
  assert.equal(result.captureCount, 4);
  assert.equal(result.checks.filter(({ code }) => code === 'capture-verified').length, 4);
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result, check(data));
  assert.equal(checkReplicaEvidence().ok, false);
  assert.ok(codes(checkReplicaEvidence({ works: [works[0], works[0]], evidence: [] })).includes('duplicate-work'));
});

test('rejects screenshot-only, missing viewport, foreign work/route, duplicate and non-finite evidence', () => {
  const screenshotOnly = [{ workId: 'component', url: works[0].url, viewport: { width: 1440, height: 900 }, screenshot: 'render.png' }];
  assert.equal(check(screenshotOnly).ok, false);
  assert.ok(codes(check(screenshotOnly)).includes('invalid-static-measurements'));
  assert.ok(codes(check(screenshotOnly)).includes('interaction-observation-required'));
  assert.ok(codes(check(screenshotOnly)).includes('missing-capture'));
  const data = fixture();
  data[0].url = 'https://reference.test/other-route?token=do-not-echo';
  data[1].measurements.hero.x = Number.NaN;
  data[2].screenshot = 'data:image/png;base64,abc';
  data.push({ ...data[3], workId: 'unknown' }, { ...data[3] });
  const result = check(data);
  assert.equal(result.captureCount, 0);
  assert.ok(!JSON.stringify(result).includes('do-not-echo'));
  for (const code of ['foreign-url', 'foreign-work', 'duplicate-capture', 'screenshot-required', 'invalid-static-measurements']) {
    assert.ok(codes(result).includes(code), code);
  }
  assert.equal(compare(fixture(), screenshotOnly).status, 'unverified');
  assert.equal(compare(fixture(), data).status, 'unverified');
});

test('requires explicit non-interaction or a complete, timed, changing measurement series', () => {
  const problems = [
    [(data) => { data[0].noInteraction = none(); }, 'interaction-observation-required'],
    [(data) => { data[1].noInteraction.note = ''; }, 'interaction-observation-required'],
    [(data) => { motion(data).trigger = { type: 'scroll', target: 'viewport' }; }, 'invalid-trigger'],
    [(data) => { motion(data).delayMs = undefined; }, 'invalid-motion-timing'],
    [(data) => { motion(data).easing = 'cubic-bezier(8,0,0,1)'; }, 'invalid-motion-timing'],
    [(data) => { motion(data).reducedMotion = 'not-applicable'; }, 'reduced-motion-required'],
    [(data) => { motion(data).samples.intermediate.atMs = 20; }, 'invalid-sample-times'],
    [(data) => { motion(data).samples.end.atMs = 199; }, 'invalid-sample-times'],
    [(data) => { delete motion(data).samples.intermediate; }, 'invalid-sample-measurements'],
    [(data) => { delete motion(data).samples.end.measurements.card.opacity; }, 'invalid-sample-measurements'],
    [(data) => { for (const key of ['intermediate', 'end']) motion(data).samples[key].measurements = motion(data).samples.start.measurements; }, 'no-measured-interaction-change'],
  ];
  for (const [mutate, expected] of problems) {
    const data = fixture();
    mutate(data);
    const result = check(data);
    assert.equal(result.ok, false, expected);
    assert.ok(codes(result).includes(expected), expected);
  }
  const instant = fixture();
  Object.assign(motion(instant), { durationMs: 0, delayMs: 0, easing: 'none', reducedMotion: 'not-applicable' });
  assert.equal(check(instant).ok, true);
});

test('compares semantic keys, tolerant geometry, timing and equivalent CSS easing without pixel parity', () => {
  const expected = fixture();
  const actual = fixture();
  actual[0].screenshot = 'entirely-different-asset.png';
  actual[0].measurements.hero.x += 4;
  actual[0].measurements.hero.fontSize += 1;
  const interaction = motion(actual);
  interaction.easing = 'Cubic-bezier(0, 0, .58, 1)';
  interaction.durationMs += 30;
  interaction.samples.start.measurements.card.opacity += 0.05;
  interaction.samples.intermediate.atMs += 10;
  interaction.samples.end.atMs += 40; // Both are settled states; end need not share a timestamp.
  actual.reverse();
  const result = compare(expected, actual);
  assert.equal(result.status, 'pass');
  assert.equal(result.comparedCaptureCount, 4);
  assert.match(result.limitations, /pixel parity/);
  assert.ok(result.checks.some(({ checkpoint, metric, viewportWidth, tolerance }) =>
    checkpoint === 'start' && metric === 'opacity' && viewportWidth === 1440 && tolerance === 0.05));
});

test('reports drift in static, intermediate and end geometry plus timing, easing and reduced motion', () => {
  const expected = fixture();
  const actual = fixture();
  actual[3].measurements.hero.width -= 9;
  expected[3].appearance = { hero: { fontWeight: '600', boxShadow: 'none' } };
  actual[3].appearance = { hero: { fontWeight: '400' } };
  const interaction = motion(actual);
  interaction.durationMs = 245;
  interaction.delayMs = -20;
  interaction.easing = 'ease-in';
  interaction.reducedMotion = 'unchanged';
  interaction.samples.intermediate.measurements.card.translateY -= 8;
  interaction.samples.end.measurements.card.opacity -= 0.2;
  const result = compare(expected, actual);
  assert.equal(result.status, 'fail');
  const failed = result.findings.filter(({ status }) => status === 'fail');
  for (const [metric, checkpoint] of [
    ['width', 'static'], ['fontWeight', 'appearance'], ['translateY', 'intermediate'], ['opacity', 'end'], ['durationMs'], ['delayMs'], ['easing'], ['reduced-motion'],
  ]) assert.ok(failed.some((entry) => entry.metric === metric && entry.checkpoint === checkpoint), metric);
  assert.ok(failed.some(({ workId, viewportWidth, metric }) => workId === 'page' && viewportWidth === 375 && metric === 'width'));
});

test('different heights, missing checkpoints, metrics or misaligned times are unverified, not measured drift', () => {
  const expected = fixture();
  const actual = fixture();
  actual[3].viewport.height += 20;
  delete actual[0].measurements.hero.fontSize;
  motion(actual).samples.intermediate.atMs = 180;
  motion(actual).samples.intermediate.measurements.card.translateY = 5;
  const result = compare(expected, actual);
  assert.equal(result.status, 'unverified');
  for (const code of ['viewport-height-mismatch', 'missing-metric', 'sample-time-mismatch']) assert.ok(codes(result).includes(code));
  assert.ok(!result.checks.some(({ checkpoint, metric }) => checkpoint === 'intermediate' && metric === 'translateY'));
  motion(actual).name = 'some-other-hover';
  assert.ok(codes(compare(expected, actual)).includes('missing-interaction'));
});

test('matches interaction names regardless of order, flags trigger/absence mismatch and notes additional probes', () => {
  const expected = fixture();
  const actual = fixture();
  const focus = { ...motion(actual), name: 'card-focus', trigger: { type: 'focus', target: 'card' } };
  expected[0].interactions.push(structuredClone(focus));
  actual[0].interactions.unshift(focus);
  assert.equal(compare(expected, actual).status, 'pass');
  actual[0].interactions.push({ ...focus, name: 'additional-focus' });
  assert.ok(codes(compare(expected, actual)).includes('extra-interaction'));
  focus.trigger.target = 'other-card';
  assert.ok(codes(compare(expected, actual)).includes('trigger-target-comparison'));
  delete actual[0].interactions;
  actual[0].noInteraction = none();
  const absence = compare(expected, actual);
  assert.equal(absence.status, 'fail');
  assert.ok(codes(absence).includes('interaction-presence-comparison'));
});

async function temporary(t) {
  const dir = await mkdtemp(join(tmpdir(), 'ui-replica-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function invokeCapture(parent, manifest, output = 'out') {
  const file = join(parent, 'manifest.json');
  await writeFile(file, JSON.stringify(manifest));
  return run(process.execPath, [script, 'capture', '--authorized-local-preview', '--manifest', file, '--out', join(parent, output)], { timeout: 30000 });
}

test('capture CLI requires explicit authorization and rejects public URLs and non-read-only probes', async (t) => {
  const dir = await temporary(t);
  await assert.rejects(run(process.execPath, [script, 'capture']), /--authorized-local-preview/);
  for (const previewUrl of ['https://outside.test/', 'http://127.0.0.1.evil.test:3000/', 'http://127.0.0.1:3000/?token=secret']) {
    await assert.rejects(invokeCapture(dir, { work: works[0], previewUrl }), (error) => {
      assert.match(error.stderr, /literal HTTP loopback/);
      assert.doesNotMatch(error.stderr, /outside\.test|secret/);
      return true;
    });
  }
  await assert.rejects(invokeCapture(dir, {
    work: works[0], previewUrl: 'http://127.0.0.1:3000/', targets: { card: '#card' },
    viewports: [{ width: 375, height: 812, noInteraction: none() }, { width: 1440, height: 900, interactions: [
      { name: 'unsafe', trigger: { type: 'click', target: 'card' }, measure: 'card', intermediateMs: 100, endMs: 200 },
    ] }],
  }), /Invalid probe/);
  assert.equal(existsSync(join(dir, 'out')), false);
});

async function serve(t, listener) {
  const server = createServer(listener);
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

const pw = await import('playwright').catch(() => null);
const installedChromium = pw && existsSync(process.env.XDESIGN_REPLICA_CHROMIUM_EXECUTABLE || pw.chromium.executablePath());

test('real capture CLI measures local hover, focus and scroll and does not follow off-origin traffic', { skip: !installedChromium }, async (t) => {
  const dir = await temporary(t);
  const external = [];
  const offOrigin = await serve(t, (req, res) => { external.push(req.url); res.end('not allowed'); });
  const requests = [];
  const origin = await serve(t, (req, res) => {
    requests.push([req.method, req.url, req.headers.cookie]);
    if (req.url === '/redirected-image' || req.url === '/redirected-page') {
      res.writeHead(302, { location: `${offOrigin}/redirect-target` }).end();
    } else if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'set-cookie': 'session=synthetic; Path=/' }).end(`<!doctype html>
        <style>
          body { min-height: 1800px; padding: 20px; }
          #card { display: block; width: 220px; height: 150px; opacity: .6; transition: opacity 400ms ease-out; }
          #card:hover { opacity: 1; }
          #focus { outline: none; }
          #focus:focus { outline: 4px solid navy; }
          @media (prefers-reduced-motion: reduce) { #card { transition: none; } }
        </style>
        <article id="card">Synthetic card</article><button id="focus">Focus target</button>
        <input value="masked test string"><img src="${offOrigin}/outside.png"><img src="/redirected-image">
        <script>fetch('/blocked-write', {method: 'POST', body: 'do-not-leak'}).catch(() => {});</script>`);
    } else res.writeHead(404).end();
  });
  const manifest = {
    work: works[0], previewUrl: `${origin}/`, targets: { card: '#card', focus: '#focus' },
    viewports: [
      { width: 1440, height: 900, interactions: [
        { name: 'card-hover', trigger: { type: 'hover', target: 'card' }, measure: 'card', intermediateMs: 200, endMs: 575 },
        { name: 'focus-ring', trigger: { type: 'focus', target: 'focus' }, measure: 'focus', intermediateMs: 80, endMs: 160 },
      ] },
      { width: 375, height: 812, interactions: [
        { name: 'scroll', trigger: { type: 'scroll', target: 'viewport', deltaY: 200 }, measure: 'viewport', intermediateMs: 80, endMs: 160 },
      ] },
    ],
  };
  const { stdout, stderr } = await invokeCapture(dir, manifest);
  assert.match(stdout, /Captured 2 viewports/);
  assert.doesNotMatch(stdout + stderr, /masked test string|do-not-leak|127\.0\.0\.1/);
  const path = join(dir, 'out', 'evidence.json');
  const json = await readFile(path, 'utf8');
  assert.doesNotMatch(json, /masked test string|do-not-leak|127\.0\.0\.1/);
  const evidence = JSON.parse(json);
  assert.equal(checkReplicaEvidence({ works: [works[0]], evidence }).ok, true);
  const [hover, focus] = evidence[0].interactions;
  assert.equal(hover.durationMs, 400);
  assert.equal(hover.reducedMotion, 'reduced');
  assert.ok(hover.samples.intermediate.measurements.card.opacity > 0.6 && hover.samples.intermediate.measurements.card.opacity < 1);
  assert.equal(focus.samples.end.measurements.focus.outlineWidth, 4);
  assert.equal(evidence[1].interactions[0].samples.end.measurements.viewport.scrollY, 200);
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  for (const { screenshot, viewport } of evidence) {
    const png = await readFile(join(dir, 'out', screenshot));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), viewport.width);
    assert.equal(png.readUInt32BE(20), viewport.height);
  }
  assert.ok(requests.some(([, url]) => url === '/redirected-image'));
  assert.ok(requests.every(([method, url, cookie]) => method === 'GET' && url !== '/blocked-write' && !cookie));
  await assert.rejects(invokeCapture(dir, { ...manifest, previewUrl: `${origin}/redirected-page` }, 'rejected'), /Capture failed/);
  assert.equal(existsSync(join(dir, 'rejected')), false);
  assert.deepEqual(external, []);
});
