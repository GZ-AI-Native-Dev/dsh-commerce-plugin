import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { createServer as httpServer } from 'node:http';
import {
  bundledBackendDir, ffmpegAvailable, isReachable, ensureBackend,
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

test('ensureBackend auto-launches the bundled backend when the configured one is down', { timeout: 90_000 }, async () => {
  const dir = bundledBackendDir();
  if (!dir) { test.skip('no bundled backend in this checkout'); return; }
  const live = await ensureBackend({ baseUrl: 'http://127.0.0.1:1', jobsDir: '/tmp/x' }); // port 1 is closed
  assert.equal(live.backend, 'bundled');
  assert.ok(live.backendPid, 'should expose the launched pid');
  assert.notEqual(live.baseUrl, 'http://127.0.0.1:1');
  assert.equal(await isReachable(live.baseUrl), true, 'launched backend must answer /api/project');
  process.kill(live.backendPid, 'SIGTERM'); // clean up the auto-launched server
});
