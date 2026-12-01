import { NativeEngine } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/engine.mjs';
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { copyFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = dirname(fileURLToPath(import.meta.url));
const url = process.argv[2];
const c = await resolveStandaloneConfig({overrides:{imageTranslationMode:'off'}});
const engine = new NativeEngine();
try {
  const s = await engine.scrapeBrowser(url, { signal: new AbortController().signal, maxImages: 60, runtime: c.runtime });
  const files = [];
  for (const [i, f] of s.files.entries()) { const name = `listing-${String(i + 1).padStart(2, '0')}.png`; try { copyFileSync(f.tmpPath, join(base, 'inputs/listing', name)); files.push({ name, url: f.url || null, bytes: f.bytes || null }); } catch (e) { files.push({ name, error: String(e.message) }); } }
  writeFileSync(join(base, 'inputs/listing/inventory.json'), JSON.stringify({ url, product: s.extracted, plan: s.plan, files }, null, 2));
  console.log(JSON.stringify({ title: s.extracted.title, description: (s.extracted.description || '').slice(0, 600), priceText: s.extracted.priceText, count: s.files.length }, null, 1));
} finally { await engine.close?.(); }
