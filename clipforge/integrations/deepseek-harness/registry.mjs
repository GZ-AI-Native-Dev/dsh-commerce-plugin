// Builds the static npm registry and the Harness plugin index from the archives a release left in dist/.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE_NAME = 'dsh-clipforge-commerce';
export const DEFAULT_BASE = 'https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/plugins';
const MANIFEST_FIELDS = ['description', 'license', 'engines', 'dependencies', 'peerDependencies', 'peerDependenciesMeta', 'dsh'];

export function parseVersion(value) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(value ?? '').trim());
  return m ? { core: [+m[1], +m[2], +m[3]], pre: m[4] === undefined ? [] : m[4].split('.') } : null;
}

// A release outranks any prerelease of the same core; numeric identifiers compare numerically.
export function compareVersions(a, b) {
  const pa = parseVersion(a), pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) if (pa.core[i] !== pb.core[i]) return pa.core[i] - pb.core[i];
  if (pa.pre.length === 0 || pb.pre.length === 0) return pb.pre.length - pa.pre.length;
  for (let i = 0; i < Math.max(pa.pre.length, pb.pre.length); i++) {
    const x = pa.pre[i], y = pb.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

async function digest(file) {
  const sha1 = createHash('sha1'), sha512 = createHash('sha512');
  for await (const chunk of createReadStream(file)) { sha1.update(chunk); sha512.update(chunk); }
  return { shasum: sha1.digest('hex'), integrity: `sha512-${sha512.digest('base64')}` };
}

// One released archive: its manifest is read from inside the tarball, never from the working tree.
export async function readRelease(file) {
  const name = basename(file);
  // The file prefix is presentation, not identity: packages built before the rename carry
  // dsh-clipforge-commerce-, newer ones dsh-commerce-plugin-. The manifest inside the archive
  // is the authority, and it has always carried PACKAGE_NAME.
  const m = /^(?:dsh-commerce-plugin|dsh-clipforge-commerce)-(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)-universal\.tgz$/.exec(name);
  if (!m) return null;
  const manifest = JSON.parse(execFileSync('tar', ['-xzOf', file, 'package/package.json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));
  if (manifest.name !== PACKAGE_NAME) throw new Error(`${name}: expected ${PACKAGE_NAME}, found ${manifest.name}`);
  if (manifest.version !== m[1]) throw new Error(`${name}: manifest version ${manifest.version} differs from the file name`);
  if (manifest.dsh?.bundle === undefined) throw new Error(`${name}: declares no dsh.bundle`);
  return { file, version: manifest.version, manifest, publishedAt: new Date((await stat(file)).mtimeMs).toISOString(), digest: await digest(file) };
}

// A release that still declares `dependencies` cannot be listed: pnpm ignores bundledDependencies and
// asks the registry for each dependency when it reads the tarball, and a registry holding only this
// plugin answers 404.
export function installableFromRegistry(manifest) {
  return Object.keys(manifest.dependencies ?? {}).length === 0;
}

export function buildPackument(releases, base) {
  const sorted = [...releases].sort((a, b) => compareVersions(a.version, b.version));
  const versions = {}, time = {};
  for (const r of sorted) {
    if (!installableFromRegistry(r.manifest)) continue;
    versions[r.version] = {
      _id: `${PACKAGE_NAME}@${r.version}`, name: PACKAGE_NAME, version: r.version,
      ...Object.fromEntries(MANIFEST_FIELDS.filter(k => r.manifest[k] !== undefined).map(k => [k, r.manifest[k]])),
      dist: { tarball: `${base}/${basename(r.file)}`, shasum: r.digest.shasum, integrity: r.digest.integrity },
    };
    time[r.version] = r.publishedAt;
  }
  const dates = Object.values(time).sort();
  return { _id: PACKAGE_NAME, name: PACKAGE_NAME, 'dist-tags': { latest: sorted.at(-1).version }, time: { created: dates[0], modified: dates.at(-1), ...time }, versions };
}

export function buildIndex(releases, base, extra = {}) {
  const sorted = [...releases].sort((a, b) => compareVersions(a.version, b.version));
  const newest = sorted.at(-1).manifest;
  return {
    format: 1,
    title: { zh: 'ClipForge 插件', en: 'ClipForge plugins' },
    plugins: [{
      name: PACKAGE_NAME, ...extra,
      title: { zh: '电商广告', en: 'Commerce ads' },
      description: newest.description, author: newest.author,
      ...(newest.homepage ? { homepage: newest.homepage } : {}),
      ...(newest.repository?.url ? { repository: { url: newest.repository.url.replace(/^git\+/, '') } } : {}),
      versions: sorted.map(r => ({ version: r.version, publishTimestamp: Math.floor(Date.parse(r.publishedAt) / 1000), source: { type: 'npm', registry: `${base}/registry` } })),
    }],
  };
}

export async function buildRegistry({ dist, out, base = DEFAULT_BASE, write = true }) {
  const releases = [], skipped = [];
  for (const name of (await readdir(dist)).sort()) {
    if (!name.endsWith('-universal.tgz')) continue;
    const release = await readRelease(join(dist, name));
    if (!release) continue;
    (installableFromRegistry(release.manifest) ? releases : skipped).push(release);
  }
  if (!releases.length) throw new Error(`no ${PACKAGE_NAME} archive that installs from a registry found in ${dist}`);
  const files = new Map([
    ['registry/' + PACKAGE_NAME, JSON.stringify(buildPackument(releases, base))],
    ['index.json', JSON.stringify(buildIndex(releases, base))],
  ]);
  if (write) for (const [path, text] of files) { await mkdir(dirname(join(out, path)), { recursive: true }); await writeFile(join(out, path), text); }
  return { releases, skipped, files };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (flag, fallback) => { const i = process.argv.indexOf(flag); return i === -1 ? fallback : process.argv[i + 1]; };
  const dist = resolve(arg('--dist', join(dirname(fileURLToPath(import.meta.url)), '../../../dist')));
  const out = arg('--out', join(dist, 'registry-site'));
  const { releases, skipped, files } = await buildRegistry({ dist, out, base: arg('--base', DEFAULT_BASE) });
  for (const path of files.keys()) console.log(join(out, path));
  for (const release of skipped) console.warn(`skipped ${release.version}: its manifest still declares dependencies`);
  console.log(`${releases.length} version(s), latest ${releases.at(-1).version}`);
}
