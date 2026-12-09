// One archive per platform, named `<package>_<version>_<os>_<arch>.tar.gz` the way release pages name their downloads,
// and one text file that lists the archives with their digests.
import { gzipSync } from 'node:zlib';
import { PACKAGE_NAME } from './registry.mjs';

const OS = { win32: 'windows', darwin: 'darwin', linux: 'linux' };
const ARCH = { x64: 'amd64', arm64: 'arm64' };
export const archiveName = (version, platform, arch) => `${PACKAGE_NAME}_${version}_${OS[platform]}_${ARCH[arch]}.tar.gz`;
export const checksumsName = version => `${PACKAGE_NAME}_${version}_sha256_checksums.txt`;
export const checksumsText = archives => archives.map(({ name, sha256 }) => `${sha256}  ${name}\n`).join('');
export const packArchive = files => gzipSync(packTar(files));

const BLOCK = 512;
const field = (buffer, start, end) => buffer.toString('utf8', start, end).replace(/\0[\s\S]*$/, '');

// A plain ustar archive of regular files. System tar reads it, and so does readTar below.
export function packTar(files) {
  const blocks = [];
  for (const [path, bytes] of files) {
    if (Buffer.byteLength(path) > 100) throw new Error(`Archive path is too long: ${path}`);
    const header = Buffer.alloc(BLOCK);
    header.write(path, 0, 'utf8');
    header.write('0000644\0', 100);
    header.write('0000000\0', 108);
    header.write('0000000\0', 116);
    header.write(`${bytes.length.toString(8).padStart(11, '0')}\0`, 124);
    header.write('00000000000\0', 136);
    header.write('        ', 148);
    header.write('0', 156);
    header.write('ustar\0', 257);
    header.write('00', 263);
    const sum = header.reduce((total, byte) => total + byte, 0);
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
    blocks.push(header, bytes, Buffer.alloc((BLOCK - bytes.length % BLOCK) % BLOCK));
  }
  blocks.push(Buffer.alloc(BLOCK * 2));
  return Buffer.concat(blocks);
}

// The files of a tar stream, by path. It throws on a header it cannot read instead of returning a partial runtime.
export function readTar(bytes) {
  const files = new Map();
  for (let offset = 0; offset + BLOCK <= bytes.length && bytes[offset] !== 0;) {
    const size = Number.parseInt(field(bytes, offset + 124, offset + 136).trim(), 8);
    if (!Number.isInteger(size) || size < 0 || offset + BLOCK + size > bytes.length) throw new Error(`Tar header at ${offset} is not valid`);
    const prefix = field(bytes, offset + 345, offset + 500);
    const name = field(bytes, offset, offset + 100);
    files.set(prefix ? `${prefix}/${name}` : name, bytes.subarray(offset + BLOCK, offset + BLOCK + size));
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  if (!files.size) throw new Error('The archive holds no files');
  return files;
}
