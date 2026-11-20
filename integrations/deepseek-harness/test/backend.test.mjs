import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createServer as httpServer } from 'node:http';
import {
  bundledBackendDir, ffmpegAvailable, isReachable, ensureBackend, launchBundledBackend,
} from '../backend.mjs';

test('bundled backend is present inside the plugin', async () => {
  const dir = bundledBackendDir();
  assert.ok(dir, 'backend/server.js must ship inside the plugin');
});

test('ffmpegAvailable is a boolean', () => {
  assert.equal(typeof ffmpegAvailable(), 'boolean');
});

test('isReachable is false for a closed port', async () => {
  assert.equal(await isReachable('http://127.0.0.1:1'), false);
});

test('ensureBackend uses a reachable configured backend as-is', async () => {
  const srv = httpServer((req, res) => { if (req.url === '/api/project') res.writeHead(200).end('[]'); else res.writeHead(404).end(); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const cfg = { baseUrl: `http://127.0.0.1:${port}`, jobsDir: '/tmp/x' };
  const live = await ensureBackend(cfg);
  assert.equal(live.backend, 'existing');
  assert.equal(live.baseUrl, cfg.baseUrl);
  srv.close();
});

test('bundled backend launches with isolated data and serves project requests', { timeout: 60_000 }, async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'clipforge-backend-test-'));
  let live;
  try {
    live = await launchBundledBackend({ dataDir, timeoutMs: 30_000 });
    assert.ok(live.pid);
    assert.equal(await isReachable(live.baseUrl), true);
  } finally {
    if (live?.child) {
      live.child.ref();
      const exited = new Promise(resolve => live.child.once('exit', resolve));
      live.child.kill('SIGTERM');
      await exited;
    }
    await rm(dataDir, { recursive: true, force: true });
  }
});
