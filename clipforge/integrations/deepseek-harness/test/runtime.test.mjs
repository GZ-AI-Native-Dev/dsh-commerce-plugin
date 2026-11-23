import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertPeX64, assertRuntime, mediaAvailable } from '../runtime.mjs';
test('rejects ELF, wrong PE signature, ARM binaries and mismatched Node ABI before startup', () => {
  assert.throws(() => assertPeX64(Buffer.from('\x7fELF')), /Windows PE/);
  const pe = Buffer.alloc(160); pe.write('MZ'); pe.writeUInt32LE(64, 0x3c); pe.write('PE\0\0', 64); pe.writeUInt16LE(0x8664, 68); pe.writeUInt16LE(0x20b, 88);
  assertPeX64(pe);
  pe.writeUInt16LE(0xaa64, 68); assert.throws(() => assertPeX64(pe), /header/);
  assert.throws(() => assertRuntime({ platform: 'win32', arch: 'x64', nodeAbi: '137', nodeMajor: 24 }, { platform: 'win32', arch: 'x64', nodeAbi: '127' }), /matching platform/);
  assert.equal(mediaAvailable('/does-not-exist'), false);
});
