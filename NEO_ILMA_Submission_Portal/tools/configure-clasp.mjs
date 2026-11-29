#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptId = (process.argv[2] || '').trim();
if (!scriptId || !/^[A-Za-z0-9_-]{18,200}$/.test(scriptId)) {
  console.error('Usage: node tools/configure-clasp.mjs YOUR_EXISTING_GAS_SCRIPT_ID');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, '.clasp.json');
if (fs.existsSync(dest)) {
  console.error('Already exists: .clasp.json. Remove or edit it manually after backing up.');
  process.exit(1);
}
fs.writeFileSync(dest, JSON.stringify({ scriptId, rootDir: 'apps_script' }, null, 2) + '\n', { mode: 0o600 });
console.log('Configured clasp for this existing Apps Script project.');
console.log('Review the target and current manifest before running clasp push.');
