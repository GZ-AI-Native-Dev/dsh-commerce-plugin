// Pack-time closure hygiene for the universal package.
//
// The Harness installs a plugin tarball with a pnpm "generation install" that validates every
// vendored package's dependency declarations against the install closure: a declared optional or
// peer dependency that resolves OUTSIDE the plugin's own tree (for example to the app's bundled
// node_modules) aborts the whole install ("generation peer validation failed: hyperframes: sharp
// resolves outside the generation and installation closure"). Vendoring node_modules means those
// declarations must describe exactly what the payload physically carries — nothing less, and no
// dangling names that pnpm could resolve elsewhere.
//
// Two steps, both at pack time:
//   sanitizeVendoredManifests()  drops optional/peer declarations the payload cannot satisfy,
//                                keeping host-provided singletons (@deepseek-ai/*) that the
//                                Harness hoists on purpose.
//   verifyClosure()              fails the build if any remaining declaration still points at a
//                                package neither in the payload nor a host singleton, so a future
//                                dependency change cannot ship this class of install rejection again.
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// Packages the Harness itself provides and hoists as host singletons (its install log names them).
// Peer declarations for these are legitimate and must survive sanitation.
export const HOST_SINGLETON = /^@deepseek-ai\//;
const FIELDS = ['optionalDependencies', 'peerDependencies'];

const isDir = async path => { try { return (await stat(path)).isDirectory(); } catch { return false; } };

// Every package directory under a node_modules tree: direct children plus one level of scope dirs,
// recursing into each package's own nested node_modules (pnpm keeps any conflicting copies there).
export async function collectPackages(nodeModules, found = new Map()) {
  let entries;
  try { entries = await readdir(nodeModules); } catch { return found; }
  const visit = async dir => {
    const manifest = join(dir, 'package.json');
    try { const raw = await readFile(manifest, 'utf8'); found.set(manifest, { dir, raw }); } catch {}
    await collectPackages(join(dir, 'node_modules'), found);
  };
  for (const entry of entries) {
    if (entry.startsWith('.')) continue;
    const path = join(nodeModules, entry);
    if (!(await isDir(path))) continue;
    if (entry.startsWith('@')) {
      for (const name of await readdir(path)) if (await isDir(join(path, name))) await visit(join(path, name));
    } else await visit(path);
  }
  return found;
}

// Names a package directory provides, for closure membership tests.
export async function payloadNames(nodeModules) {
  const names = new Set();
  const entries = await readdir(nodeModules).catch(() => []);
  for (const entry of entries) {
    if (entry.startsWith('.')) continue;
    if (entry.startsWith('@')) for (const name of await readdir(join(nodeModules, entry)).catch(() => [])) names.add(`${entry}/${name}`);
    else names.add(entry);
  }
  return names;
}

/** Drop optional/peer declarations the payload cannot satisfy; keep host singletons. */
export async function sanitizeVendoredManifests(nodeModules) {
  const names = await payloadNames(nodeModules);
  const removed = [];
  const packages = await collectPackages(nodeModules);
  for (const [manifestPath, { raw }] of packages) {
    let manifest;
    try { manifest = JSON.parse(raw); } catch { continue; }
    let changed = false;
    for (const field of FIELDS) {
      const declared = manifest[field];
      if (!declared || typeof declared !== 'object') continue;
      for (const dep of Object.keys(declared)) {
        if (HOST_SINGLETON.test(dep) || names.has(dep)) continue;
        removed.push(`${manifest.name || manifestPath}: ${field}.${dep}`);
        delete declared[dep];
        changed = true;
      }
      if (changed && Object.keys(declared).length === 0) { delete manifest[field]; }
    }
    if (changed && manifest.peerDependenciesMeta) {
      for (const dep of Object.keys(manifest.peerDependenciesMeta)) if (!manifest.peerDependencies?.[dep]) delete manifest.peerDependenciesMeta[dep];
      if (Object.keys(manifest.peerDependenciesMeta).length === 0) delete manifest.peerDependenciesMeta;
    }
    if (changed) await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  }
  return removed;
}

/** Throw unless every remaining declaration points inside the payload or at a host singleton. */
export async function verifyClosure(nodeModules, rootManifestPath) {
  const names = await payloadNames(nodeModules);
  const problems = [];
  const sources = [[rootManifestPath, await readFile(rootManifestPath, 'utf8').catch(() => null)],
    ...[...((await collectPackages(nodeModules)).entries())].map(([path, { raw }]) => [path, raw])];
  for (const [path, raw] of sources) {
    if (raw === null) continue;
    let manifest;
    try { manifest = JSON.parse(raw); } catch { continue; }
    for (const field of ['dependencies', ...FIELDS]) {
      for (const dep of Object.keys(manifest[field] || {})) {
        if (HOST_SINGLETON.test(dep) || names.has(dep)) continue;
        problems.push(`${manifest.name || path}: ${field}.${dep}`);
      }
    }
  }
  if (problems.length) throw new Error(`Install closure is not self-contained (add the package to the payload or drop the declaration):\n${problems.join('\n')}`);
}