// Run after `pnpm build`. This plugin runs under Node, not Electron.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const standalone = join(root, '.next/standalone');
const target = join(root, 'integrations/deepseek-harness/backend');
if (!existsSync(join(standalone, 'server.js'))) throw new Error('Run pnpm build first');
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
// Explicit allowlist: never bundle workspace files, local credentials or user data.
for (const name of ['server.js', 'package.json', 'node_modules', '.next']) {
  cpSync(join(standalone, name), join(target, name), { recursive: true });
}
for (const name of ['public', 'drizzle', '.next/static']) {
  cpSync(join(root, name), join(target, name), { recursive: true });
}
console.log('Bundled Node backend at integrations/deepseek-harness/backend');
