#!/usr/bin/env node
import { mkdir, open, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

// Offline evidence contract. Both sides use the confirmed work URL as their
// identity, not the implementation's hosting URL. Screenshot strings are
// opaque artifact references: this module does not resolve or open them.

export const REPLICA_VIEWPORT_WIDTHS = Object.freeze([1440, 375]);
export const REPLICA_TOLERANCES = Object.freeze({
  layoutPx: 4,
  typographyPx: 1,
  motionPx: 4,
  opacity: 0.05,
  scale: 0.03,
  rotationDeg: 3,
  durationMs: 40,
  delayMs: 30,
  sampleTimeMs: 34,
});

const METRICS = Object.freeze({
  x: 'layoutPx', y: 'layoutPx', width: 'layoutPx', height: 'layoutPx',
  gap: 'layoutPx', radius: 'layoutPx', outlineWidth: 'layoutPx', fontSize: 'typographyPx', lineHeight: 'typographyPx',
  scrollX: 'motionPx', scrollY: 'motionPx', translateX: 'motionPx', translateY: 'motionPx',
  opacity: 'opacity', scaleX: 'scale', scaleY: 'scale', rotationDeg: 'rotationDeg',
});
const BOX = ['x', 'y', 'width', 'height'];
const APPEARANCE = ['display', 'gridTemplateColumns', 'flexDirection', 'fontFamily', 'fontWeight', 'color', 'backgroundColor', 'borderStyle', 'borderColor', 'borderRadius', 'boxShadow'];
const PHASES = ['start', 'intermediate', 'end'];
const SCOPES = ['component', 'site', 'both'];
const REDUCED = ['reduced', 'unchanged', 'not-applicable'];
const BOUNDARY = 'Only the supplied checkpoints are compared. Screenshot existence, pixel parity, unobserved states, and accessibility are not verified.';
const own = (obj, key) => Object.hasOwn(obj, key);
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const name = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(value);
const finite = (value) => Number.isFinite(value) && Math.abs(value) <= 1e7;
const keyFor = (workId, width) => `${workId}:${width}`;

function httpUrl(value) {
  if (!text(value) || !/^https?:\/\//i.test(value) || /\s/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

const EASING_ALIASES = {
  ease: 'cubic-bezier(0.25,0.1,0.25,1)',
  'ease-in': 'cubic-bezier(0.42,0,1,1)',
  'ease-out': 'cubic-bezier(0,0,0.58,1)',
  'ease-in-out': 'cubic-bezier(0.42,0,0.58,1)',
  'step-start': 'steps(1,jump-start)',
  'step-end': 'steps(1,jump-end)',
};
const CSS_NUMBER = /^[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?$/;

function easingKey(value) {
  if (!text(value) || value.length > 300) return null;
  const easing = value.trim().toLowerCase();
  if (own(EASING_ALIASES, easing)) return EASING_ALIASES[easing];
  if (easing === 'linear' || easing === 'none') return easing;
  const match = /^(cubic-bezier|steps|linear)\(([^()]*)\)$/.exec(easing);
  if (!match) return null;
  const [, kind, body] = match;
  const parts = body.split(',').map((part) => part.trim());
  if (kind === 'cubic-bezier' && parts.length === 4 && parts.every((part) => CSS_NUMBER.test(part) && finite(Number(part)))) {
    const numbers = parts.map(Number);
    if ([numbers[0], numbers[2]].every((n) => n >= 0 && n <= 1)) return `cubic-bezier(${numbers.join(',')})`;
  }
  if (kind === 'steps' && parts.length <= 2 && /^\d+$/.test(parts[0]) && Number(parts[0]) > 0) {
    const aliases = new Map([['start', 'jump-start'], ['end', 'jump-end']]);
    const position = aliases.get(parts[1]) ?? parts[1] ?? 'jump-end';
    if (['jump-start', 'jump-end', 'jump-none', 'jump-both'].includes(position) && (position !== 'jump-none' || Number(parts[0]) > 1)) {
      return `steps(${Number(parts[0])},${position})`;
    }
  }
  if (kind === 'linear' && parts.length >= 2 && parts.every((part) => {
    const [output, ...positions] = part.split(/\s+/);
    return CSS_NUMBER.test(output) && finite(Number(output)) && positions.length <= 2 && positions.every((p) =>
      p.endsWith('%') && CSS_NUMBER.test(p.slice(0, -1)) && finite(Number(p.slice(0, -1))));
  })) return `linear(${parts.map((part) => part.replace(/\s+/g, ' ')).join(',')})`;
  return null;
}

function measurementKeys(measurements, needsBox = false) {
  if (!record(measurements) || !Object.keys(measurements).length) return null;
  const keys = [];
  let hasBox = false;
  for (const [target, values] of Object.entries(measurements)) {
    if (!name(target) || !record(values) || !Object.keys(values).length) return null;
    for (const [metric, value] of Object.entries(values)) {
      if (!own(METRICS, metric) || !finite(value)) return null;
      if (metric === 'opacity' && (value < 0 || value > 1)) return null;
      if (['width', 'height', 'gap', 'radius', 'fontSize', 'lineHeight'].includes(metric) && value < 0) return null;
      keys.push(`${target}:${metric}`);
    }
    hasBox ||= BOX.every((metric) => own(values, metric)) && values.width > 0 && values.height > 0;
  }
  return needsBox && !hasBox ? null : keys.sort().join('|');
}

function validTrigger(trigger) {
  return record(trigger) && name(trigger.type) && name(trigger.target)
    && (trigger.type === 'scroll' ? finite(trigger.deltaY) && trigger.deltaY !== 0 : trigger.deltaY === undefined)
    && (trigger.type === 'key' ? text(trigger.key) && trigger.key.length <= 32 : trigger.key === undefined);
}

function inspect(works, captures, side, checks) {
  const workMap = new Map();
  const valid = new Map();
  const seen = new Set();
  const add = (code, message, context = {}, status = 'unverified') => checks.push({ status, code, side, ...context, message });
  if (!Array.isArray(works) || !works.length) {
    add('works-required', 'Provide at least one confirmed work with id, url, and scope.');
    return valid;
  }
  for (const [index, work] of works.entries()) {
    const url = httpUrl(work?.url);
    if (!name(work?.id) || !url || !SCOPES.includes(work?.scope)) {
      add('invalid-work', 'Expected a named work, an HTTP(S) URL without credentials, and component, site, or both scope.', { index });
    } else if (workMap.has(work.id)) {
      add('duplicate-work', 'The confirmed work id must be unique.', { workId: work.id });
    } else {
      workMap.set(work.id, url.href);
    }
  }
  if (captures != null && !Array.isArray(captures)) add('invalid-captures', 'Captures must be an array.');
  for (const [index, capture] of (Array.isArray(captures) ? captures : []).entries()) {
    const workId = capture?.workId;
    if (!workMap.has(workId)) {
      add('foreign-work', 'Capture does not identify a confirmed work.', { index });
      continue;
    }
    const width = capture.viewport?.width;
    if (!REPLICA_VIEWPORT_WIDTHS.includes(width)) {
      add('invalid-viewport-width', 'Use 1440 CSS px desktop or 375 CSS px mobile.', { workId, index });
      continue;
    }
    const where = { workId, viewportWidth: width };
    const key = keyFor(workId, width);
    if (seen.has(key)) {
      valid.delete(key);
      add('duplicate-capture', 'Exactly one capture is allowed per work and viewport width.', where);
      continue;
    }
    seen.add(key);
    const before = checks.length;
    if (httpUrl(capture.url)?.href !== workMap.get(workId)) add('foreign-url', 'Capture URL must match the confirmed work URL.', where);
    if (!Number.isInteger(capture.viewport.height) || capture.viewport.height < 1 || capture.viewport.height > 4096) {
      add('invalid-viewport-height', 'Record the viewport height in CSS pixels (1–4096).', where);
    }
    if (!text(capture.screenshot) || capture.screenshot.length > 2048 || /^(?:data|blob|javascript):/i.test(capture.screenshot.trim())) {
      add('screenshot-required', 'Provide a static screenshot artifact reference, not an inline image.', where);
    }
    if (!measurementKeys(capture.measurements, true)) {
      add('invalid-static-measurements', 'Provide named numeric metrics and at least one non-empty x/y/width/height box.', where);
    }
    if (capture.appearance !== undefined && (!record(capture.appearance) || !Object.entries(capture.appearance).every(([target, styles]) =>
      name(target) && Object.hasOwn(capture.measurements ?? {}, target) && record(styles) && Object.keys(styles).length > 0 &&
      Object.entries(styles).every(([property, value]) => APPEARANCE.includes(property) && text(value) && value.length <= 500)))) {
      add('invalid-appearance', 'Appearance must map measured targets to named computed CSS properties.', where);
    }
    const interactions = capture.interactions === undefined ? [] : capture.interactions;
    const noInteraction = capture.noInteraction;
    const observedNone = record(noInteraction) && noInteraction.observed === true && text(noInteraction.note);
    if (!Array.isArray(interactions) || (interactions.length ? noInteraction !== undefined : !observedNone)) {
      add('interaction-observation-required', 'Provide named interactions or an explicit noInteraction observation, not both.', where);
    } else {
      const names = new Set();
      for (const [interactionIndex, interaction] of interactions.entries()) {
        if (!name(interaction?.name) || names.has(interaction.name)) {
          add('invalid-interaction-name', 'Interaction names must be valid and unique per capture.', { ...where, interactionIndex });
          continue;
        }
        names.add(interaction.name);
        const at = { ...where, interaction: interaction.name };
        if (!validTrigger(interaction.trigger)) add('invalid-trigger', 'Record trigger type and logical target; scroll needs deltaY, key needs key.', at);
        const { durationMs, delayMs, easing, reducedMotion, samples } = interaction;
        const timing = finite(durationMs) && durationMs >= 0 && finite(delayMs);
        const curve = easingKey(easing);
        const activeEnd = timing ? Math.max(0, durationMs + delayMs) : 0;
        if (!timing || !curve || (curve === 'none' && (durationMs > 0 || delayMs !== 0))) {
          add('invalid-motion-timing', 'Record durationMs, signed delayMs, and a CSS easing (none only for zero timing).', at);
        }
        if (!REDUCED.includes(reducedMotion) || (activeEnd > 0 && reducedMotion === 'not-applicable')) {
          add('reduced-motion-required', 'Record reduced or unchanged after checking reduced motion; not-applicable is for untimed states.', at);
        }
        const times = PHASES.map((phase) => samples?.[phase]?.atMs);
        if (!times.every(finite) || times[0] !== 0 || times[1] <= 0 || times[2] <= times[1] || times[2] < activeEnd
          || (durationMs > 0 && activeEnd > 0 && (times[1] <= Math.max(0, delayMs) || times[1] >= activeEnd))) {
          add('invalid-sample-times', 'Need a baseline at 0, a strictly intermediate sample (during active motion, if any), and an end after motion completes.', at);
        }
        const shapes = PHASES.map((phase) => measurementKeys(samples?.[phase]?.measurements));
        if (!shapes[0] || !shapes.every((shape) => shape === shapes[0])) {
          add('invalid-sample-measurements', 'Start, intermediate, and end must measure the same named targets and metrics.', at);
        } else if (!Object.entries(samples.start.measurements).some(([target, values]) => Object.entries(values).some(([metric, value]) =>
          ['intermediate', 'end'].some((phase) => samples[phase].measurements[target][metric] !== value)))) {
          add('no-measured-interaction-change', 'Measure at least one state change for a named interaction, or record an explicit noInteraction observation.', at);
        }
      }
    }
    if (checks.length === before) valid.set(key, { ...capture, interactions });
  }
  for (const { workId, viewport } of valid.values()) {
    add('capture-verified', 'Static layout and explicit interaction evidence are present.', { workId, viewportWidth: viewport.width }, 'pass');
  }
  for (const workId of workMap.keys()) {
    for (const width of REPLICA_VIEWPORT_WIDTHS) {
      if (!seen.has(keyFor(workId, width))) add('missing-capture', 'This confirmed work needs a capture at this width.', { workId, viewportWidth: width });
    }
  }
  return valid;
}

function findings(checks) {
  return checks.filter((check) => check.status !== 'pass');
}

/** Validate reference evidence without browsing or reading screenshot files. */
export function checkReplicaEvidence({ works, evidence } = {}) {
  const checks = [];
  const captures = inspect(works, evidence, 'reference', checks);
  return { ok: !checks.some(({ status }) => status === 'unverified'), checks, findings: findings(checks), captureCount: captures.size, limitations: BOUNDARY };
}

/** Compare only corresponding, structurally valid evidence checkpoints. */
export function compareReplicaEvidence({ works, evidence, implementation } = {}) {
  const checks = [];
  const reference = inspect(works, evidence, 'reference', checks);
  const actual = inspect(works, implementation, 'implementation', checks);
  const add = (status, code, message, where, detail = {}) => checks.push({ status, code, ...where, ...detail, message });
  const exact = (metric, a, b, where) => add(a === b ? 'pass' : 'fail', `${metric}-comparison`,
    a === b ? 'Observed values match.' : 'Observed values differ.', where, { metric, expected: a, actual: b });
  const numeric = (metric, a, b, tolerance, where) => {
    const delta = Math.abs(a - b);
    const pass = delta <= tolerance + Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
    add(pass ? 'pass' : 'fail', 'numeric-comparison', pass ? 'Measured difference is within tolerance.' : 'Measured difference exceeds tolerance.',
      where, { metric, expected: a, actual: b, delta, tolerance });
  };
  const compareMeasurements = (a, b, where, phaseTimes) => {
    for (const [target, values] of Object.entries(a)) {
      for (const [metric, expected] of Object.entries(values)) {
        const context = { ...where, target };
        if (!own(b, target) || !own(b[target], metric)) {
          add('unverified', 'missing-metric', 'Implementation did not measure this reference metric.', context, { metric });
        } else if (!phaseTimes || phaseTimes.comparable) {
          const policy = (where.checkpoint !== 'static' && METRICS[metric] === 'layoutPx') ? 'motionPx' : METRICS[metric];
          numeric(metric, expected, b[target][metric], REPLICA_TOLERANCES[policy], context);
        }
      }
    }
  };
  let comparedCaptureCount = 0;
  for (const [key, a] of reference) {
    const b = actual.get(key);
    if (!b) continue; // inspect already explains why the counterpart is unusable.
    const where = { workId: a.workId, viewportWidth: a.viewport.width };
    if (a.viewport.height !== b.viewport.height) {
      add('unverified', 'viewport-height-mismatch', 'Re-capture at the same viewport height before comparing measurements.', where,
        { expected: a.viewport.height, actual: b.viewport.height });
      continue;
    }
    comparedCaptureCount += 1;
    compareMeasurements(a.measurements, b.measurements, { ...where, checkpoint: 'static' });
    for (const [target, properties] of Object.entries(a.appearance || {})) {
      for (const [property, expected] of Object.entries(properties)) {
        const actual = Object.hasOwn(b.appearance ?? {}, target) ? b.appearance[target][property] : undefined;
        const context = { ...where, target, checkpoint: 'appearance' };
        if (actual === undefined) add('unverified', 'missing-appearance', 'Implementation did not measure this computed style.', context, { metric: property });
        else exact(property, expected, actual, context);
      }
    }
    if (!a.interactions.length || !b.interactions.length) {
      exact('interaction-presence', a.interactions.length > 0, b.interactions.length > 0, where);
      continue;
    }
    const counterpart = new Map(b.interactions.map((interaction) => [interaction.name, interaction]));
    for (const left of a.interactions) {
      const checkpoint = { ...where, interaction: left.name };
      const right = counterpart.get(left.name);
      if (!right) {
        add('unverified', 'missing-interaction', 'Implementation did not sample this named interaction.', checkpoint);
        continue;
      }
      counterpart.delete(left.name);
      for (const field of ['type', 'target', 'deltaY', 'key']) {
        if (left.trigger[field] !== undefined || right.trigger[field] !== undefined) {
          exact(`trigger-${field}`, left.trigger[field] ?? null, right.trigger[field] ?? null, checkpoint);
        }
      }
      if (['type', 'target', 'deltaY', 'key'].some((field) => left.trigger[field] !== right.trigger[field])) continue;
      // Instant state changes versus real animations are significant even within a timing tolerance.
      exact('timed-motion', left.durationMs > 0 || left.delayMs > 0, right.durationMs > 0 || right.delayMs > 0, checkpoint);
      numeric('durationMs', left.durationMs, right.durationMs, REPLICA_TOLERANCES.durationMs, checkpoint);
      numeric('delayMs', left.delayMs, right.delayMs, REPLICA_TOLERANCES.delayMs, checkpoint);
      if (left.durationMs > 0 || right.durationMs > 0) exact('easing', easingKey(left.easing), easingKey(right.easing), checkpoint);
      exact('reduced-motion', left.reducedMotion, right.reducedMotion, checkpoint);
      for (const phase of PHASES) {
        const at = { ...checkpoint, checkpoint: phase };
        const x = left.samples[phase];
        const y = right.samples[phase];
        const comparable = phase !== 'intermediate' || Math.abs(x.atMs - y.atMs) <= REPLICA_TOLERANCES.sampleTimeMs;
        if (!comparable) {
          add('unverified', 'sample-time-mismatch', 'Intermediate states were sampled too far apart in time to compare.', at,
            { expected: x.atMs, actual: y.atMs, tolerance: REPLICA_TOLERANCES.sampleTimeMs });
        }
        compareMeasurements(x.measurements, y.measurements, at, { comparable });
      }
    }
    for (const interaction of counterpart.keys()) {
      add('note', 'extra-interaction', 'Implementation recorded an additional interaction outside the reference comparison.', { ...where, interaction });
    }
  }
  const status = checks.some((check) => check.status === 'fail') ? 'fail'
    : checks.some((check) => check.status === 'unverified') ? 'unverified' : 'pass';
  return { status, checks, findings: findings(checks), comparedCaptureCount, tolerances: REPLICA_TOLERANCES, limitations: BOUNDARY };
}

// Optional standalone CLI. Deliberately narrower than OpenMotion web-clone:
// no discovery, network/DOM logs, external sites, credentials, or installation.
const CAPTURE_USAGE = 'Usage: node ui-replica-evidence.mjs capture --authorized-local-preview --manifest <manifest.json> --out <new-directory>';
const CAPTURE_TIMEOUT = 5000;
const MASK = 'form, input, select, textarea, [contenteditable], [data-private], iframe';
const ASSET_TYPES = new Set(['script', 'stylesheet', 'image', 'font']);
class CaptureError extends Error {}

function need(condition, message) {
  if (!condition) throw new CaptureError(message);
}

async function readCaptureManifest(file) {
  const fd = await open(resolve(file), 'r');
  try {
    const stat = await fd.stat();
    need(stat.isFile() && stat.size <= 32768, 'Use a small, regular JSON manifest file.');
    return JSON.parse(await fd.readFile('utf8'));
  } finally {
    await fd.close();
  }
}

function capturePlan(manifest) {
  const { work, previewUrl, targets, viewports } = manifest ?? {};
  need(name(work?.id) && httpUrl(work.url) && SCOPES.includes(work.scope), 'Manifest needs work { id, url, scope }.');
  const preview = httpUrl(previewUrl);
  need(preview && /^http:\/\/(127\.0\.0\.1|\[::1\]):\d+\//.test(previewUrl) && preview.port
    && !/[?#]/.test(previewUrl) && preview.pathname.startsWith('/'),
  'Preview must use literal HTTP loopback, an explicit non-default port, and a path without query or fragment.');
  need(record(targets) && Object.keys(targets).length >= 1 && Object.keys(targets).length <= 12
    && Object.entries(targets).every(([target, selector]) => name(target) && target !== 'viewport' && text(selector) && selector.length <= 300),
  'Specify 1–12 named CSS selectors in targets (viewport is reserved).');
  const targetExists = (target) => target === 'viewport' || own(targets, target);
  need(Array.isArray(viewports) && viewports.length === 2 && REPLICA_VIEWPORT_WIDTHS.every((width) => viewports.some((v) => v?.width === width)),
    'Manifest requires a 1440px and 375px viewport.');
  for (const view of viewports) {
    need(Number.isInteger(view.height) && view.height >= 200 && view.height <= 1600, 'Preview height must be 200–1600 CSS pixels.');
    if (view.interactions === undefined) {
      need(view.noInteraction?.observed === true && text(view.noInteraction.note) && view.noInteraction.note.length <= 500,
        'Record the scoped noInteraction observation when not sampling any inputs.');
      continue;
    }
    need(view.noInteraction === undefined && Array.isArray(view.interactions) && view.interactions.length >= 1 && view.interactions.length <= 4,
      'Each viewport needs 1–4 explicit probes or a noInteraction observation, not both.');
    const names = new Set();
    for (const probe of view.interactions) {
      need(name(probe?.name) && !names.has(probe.name) && validTrigger(probe.trigger)
        && (['hover', 'focus'].includes(probe.trigger.type) ? probe.trigger.target !== 'viewport' && own(targets, probe.trigger.target)
          : probe.trigger.type === 'scroll' && probe.trigger.target === 'viewport' && Number.isInteger(probe.trigger.deltaY) && Math.abs(probe.trigger.deltaY) <= 800)
        && name(probe.measure) && targetExists(probe.measure)
        && Number.isInteger(probe.intermediateMs) && probe.intermediateMs >= 16
        && Number.isInteger(probe.endMs) && probe.endMs > probe.intermediateMs && probe.endMs <= 1500,
      'Invalid probe: use a unique name, hover/focus on a named target or scroll up to 800px, a measure target, and ordered intermediateMs/endMs within 16–1500ms.');
      names.add(probe.name);
    }
  }
  return { work, preview, targets, viewports };
}

async function withPreview(browser, preview, viewport, reducedMotion, take) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion, acceptDownloads: false, serviceWorkers: 'block' });
  try {
    let allowLoad = true;
    let documentRequested = false;
    let requestCount = 0;
    await context.routeWebSocket('**/*', (socket) => socket.close());
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = httpUrl(request.url());
      const type = request.resourceType();
      const entry = type === 'document' && !documentRequested && url?.href === preview.href;
      if (!allowLoad || url?.origin !== preview.origin || !['GET', 'HEAD'].includes(request.method())
        || (!entry && !ASSET_TYPES.has(type)) || ++requestCount > 100) {
        await route.abort();
        return;
      }
      if (entry) documentRequested = true;
      let response;
      try {
        // route.continue() alone would allow redirects past the origin check.
        response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: CAPTURE_TIMEOUT,
          headers: { accept: request.headers().accept || '*/*', cookie: '' } });
        if (!response.ok()) {
          await route.abort();
          return;
        }
        const headers = response.headers();
        delete headers['set-cookie'];
        if (entry) {
          // Restrict browser APIs that are not ordinary subresource requests.
          const policy = "default-src 'self' data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
          headers['content-security-policy'] = [headers['content-security-policy'], policy].filter(Boolean).join(', ');
        }
        await route.fulfill({ response, headers });
      } catch {
        await route.abort().catch(() => {});
      } finally {
        await response?.dispose();
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(CAPTURE_TIMEOUT);
    const initial = await page.goto(preview.href, { waitUntil: 'load', timeout: CAPTURE_TIMEOUT });
    allowLoad = false; // No network at all during interactions.
    need(initial?.ok() && page.url() === preview.href, 'Preview did not load the exact authorized URL successfully.');
    const result = await take(page);
    need(page.url() === preview.href, 'Preview navigated during capture; only the authorized URL may be sampled.');
    return result;
  } finally {
    await context.close();
  }
}

function targetLocator(page, targets, target) {
  return page.locator(`css=${targets[target]}`);
}

async function observe(page, targets, target) {
  if (target === 'viewport') {
    const values = await page.evaluate(() => ({ scrollX, scrollY }));
    return { values, motion: [] };
  }
  return targetLocator(page, targets, target).evaluate((el, { mask, properties }) => {
    if (el.closest(mask)) return null;
    const { x, y, width, height } = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    const values = { x, y, width, height, opacity: Number(css.opacity) };
    for (const [key, value] of Object.entries({ fontSize: css.fontSize, lineHeight: css.lineHeight, outlineWidth: css.outlineWidth })) {
      if (/^\d+(?:\.\d+)?px$/.test(value)) values[key] = Number.parseFloat(value);
    }
    const motion = el.getAnimations().filter((animation) => animation.effect?.target === el).map((animation) => {
      const { duration, delay, endDelay, iterations, easing } = animation.effect.getTiming();
      let curve = easing;
      if (curve === 'linear') {
        const frames = animation.effect.getKeyframes().slice(0, -1);
        const curves = [...new Set(frames.map((frame) => frame.easing))];
        if (curves.length > 1) return null;
        curve = curves[0] ?? curve;
      }
      return iterations === 1 && endDelay === 0 && animation.playbackRate === 1
        ? { durationMs: duration, delayMs: delay, easing: curve } : null;
    });
    const appearance = Object.fromEntries(properties.map((property) => [property, css[property]]).filter(([, value]) => value && value.length <= 500));
    return { values, motion, appearance };
  }, { mask: MASK, properties: APPEARANCE });
}

async function prepareTrigger(page, targets, trigger) {
  if (trigger.type === 'scroll') {
    return () => page.evaluate((deltaY) => window.scrollBy({ top: deltaY, behavior: 'instant' }), trigger.deltaY);
  }
  const locator = targetLocator(page, targets, trigger.target);
  if (trigger.type === 'focus') {
    return async () => {
      const focused = await locator.evaluate((el, mask) => {
        if (!(el instanceof HTMLElement) || el.closest(mask) || el.form || el === document.activeElement) return false;
        el.focus({ preventScroll: true });
        return document.activeElement === el;
      }, `${MASK}, label, option`);
      need(focused, 'Focus requires an unfocused, focusable non-form target.');
    };
  }
  const point = await locator.evaluate((el, mask) => {
    if (el.closest(mask) || el.matches(':hover')) return null;
    const box = el.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
  }, MASK);
  need(point, 'Hover requires an unobstructed, initially unhovered target in the viewport.');
  return () => page.mouse.move(point.x, point.y);
}

async function takeProbe(page, targets, probe) {
  const sample = async () => {
    const result = await observe(page, targets, probe.measure);
    need(result, 'Probe cannot measure a private or form target.');
    return result;
  };
  const trigger = await prepareTrigger(page, targets, probe.trigger);
  const start = await sample();
  need(!start.motion.length, 'Probe target must start idle: existing animations cannot be attributed to the trigger.');
  const zero = performance.now();
  await trigger();
  const early = await sample();
  const takeAt = async (ms) => {
    await wait(Math.max(0, ms - (performance.now() - zero)));
    const atMs = Math.round(performance.now() - zero);
    return { atMs, ...(await sample()) };
  };
  const mid = await takeAt(probe.intermediateMs);
  const end = await takeAt(probe.endMs);
  const timing = [early, mid].find((result) => result.motion.length)?.motion ?? [];
  need(timing.length <= 1 && (!timing.length || timing[0]),
    'Probe supports only one finite, single-iteration CSS/WAAPI effect on the measure target.');
  need(!end.motion.length, 'Probe end is not settled; increase endMs or use manual evidence.');
  const samples = Object.fromEntries([['start', { ...start, atMs: 0 }], ['intermediate', mid], ['end', end]].map(([phase, frame]) =>
    [phase, { atMs: frame.atMs, measurements: { [probe.measure]: frame.values } }]));
  return { timing: timing[0] || { durationMs: 0, delayMs: 0, easing: 'none' }, samples };
}

async function captureLocalPreview(plan, directory) {
  const { chromium } = await import('playwright').catch(() => {
    throw new CaptureError('Capture requires already-installed Playwright; nothing was installed.');
  });
  const executablePath = process.env.XDESIGN_REPLICA_CHROMIUM_EXECUTABLE || undefined;
  const browser = await chromium.launch({ executablePath, timeout: CAPTURE_TIMEOUT,
    args: ['--no-proxy-server', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'] }).catch(() => {
    throw new CaptureError('Could not launch installed Chromium. No browser was downloaded.');
  });
  const artifacts = new Map();
  const evidence = [];
  try {
    const { work, preview, targets } = plan;
    for (const { width, height, interactions, noInteraction } of plan.viewports) {
      const viewport = { width, height };
      const shot = `${work.id}-${width}.png`;
      const { measurements, appearance } = await withPreview(browser, preview, viewport, 'no-preference', async (page) => {
        const values = [];
        const styles = [];
        for (const target of Object.keys(targets)) {
          const observation = await observe(page, targets, target);
          need(observation, 'Static measurements cannot include private or form targets.');
          values.push([target, observation.values]);
          styles.push([target, observation.appearance]);
        }
        artifacts.set(shot, await page.screenshot({ mask: [page.locator(MASK)], timeout: CAPTURE_TIMEOUT }));
        return { measurements: Object.fromEntries(values), appearance: Object.fromEntries(styles) };
      });
      const output = { workId: work.id, url: work.url, viewport, screenshot: shot, measurements, appearance };
      if (noInteraction) output.noInteraction = { observed: true, note: noInteraction.note };
      else {
        output.interactions = [];
        for (const probe of interactions) {
          const normal = await withPreview(browser, preview, viewport, 'no-preference', (page) => takeProbe(page, targets, probe));
          const reduced = await withPreview(browser, preview, viewport, 'reduce', (page) => takeProbe(page, targets, probe));
          const span = ({ durationMs, delayMs }) => Math.max(0, durationMs + delayMs);
          const reducedMotion = !span(normal.timing) && !span(reduced.timing) ? 'not-applicable'
            : span(reduced.timing) < span(normal.timing) ? 'reduced' : 'unchanged';
          need(span(reduced.timing) <= span(normal.timing), 'Reduced-motion timing increased; use manual evidence to report the behavior.');
          const { type, target, deltaY } = probe.trigger;
          output.interactions.push({ name: probe.name, trigger: type === 'scroll' ? { type, target, deltaY } : { type, target },
            ...normal.timing, reducedMotion, samples: normal.samples });
        }
      }
      evidence.push(output);
    }
    const validation = checkReplicaEvidence({ works: [plan.work], evidence });
    need(validation.ok, `Capture did not satisfy the evidence contract (${[...new Set(validation.findings.map(({ code }) => code))].join(', ')}).`);
  } finally {
    await browser.close();
  }
  const out = resolve(directory);
  await mkdir(out, { mode: 0o700 }); // Require a new directory; do not overwrite artifacts.
  for (const [file, buffer] of artifacts) await writeFile(join(out, file), buffer, { mode: 0o600, flag: 'wx' });
  await writeFile(join(out, 'evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  console.log(`Captured ${evidence.length} viewports. Review local evidence.json and screenshots before sharing.`);
}

async function main(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    console.log(`${CAPTURE_USAGE}\nUse only a trusted, disposable preview with non-sensitive data. Capture stores local screenshots; masking is not a substitute for review.\nSet XDESIGN_REPLICA_CHROMIUM_EXECUTABLE to use a separately installed Chromium.\nManifest: { work: { id, url, scope }, previewUrl, targets: { logicalName: cssSelector }, viewports: [{ width, height, noInteraction: { observed: true, note } } OR { width, height, interactions: [{ name, trigger: { type, target, deltaY? }, measure, intermediateMs, endMs }] }] }.`);
    return;
  }
  need(args.length === 6 && args[0] === 'capture' && args[1] === '--authorized-local-preview' && args[2] === '--manifest'
    && text(args[3]) && args[4] === '--out' && text(args[5]), CAPTURE_USAGE);
  await captureLocalPreview(capturePlan(await readCaptureManifest(args[3])), args[5]);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch((error) => {
    // Do not print selectors, URLs, underlying browser errors, or page payloads.
    console.error(error instanceof CaptureError ? error.message : 'Capture failed. Check the manifest, local preview, installed browser, unique targets, and unused output directory.');
    process.exitCode = 1;
  });
}
