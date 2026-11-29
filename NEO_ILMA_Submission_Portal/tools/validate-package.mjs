#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'apps_script');
const files = ['Code.gs', 'Index.html', 'Scripts.html', 'Styles.html', 'appsscript.json'];
let bad = 0;
for (const file of files) {
  const filename = path.join(dir, file);
  if (!fs.existsSync(filename) || !fs.statSync(filename).size) {
    console.error('MISSING/EMPTY:', file); bad++;
  } else console.log('OK:', file);
}
try {
  const m = JSON.parse(fs.readFileSync(path.join(dir,'appsscript.json'),'utf8'));
  if (m.runtimeVersion !== 'V8') throw new Error('runtimeVersion != V8');
  console.log('OK: manifest parses and declares V8');
} catch(e) { console.error('FAIL manifest:',e.message); bad++; }
for (const file of ['Styles','Scripts']) {
  const template = fs.readFileSync(path.join(dir,'Index.html'),'utf8');
  if (!(template.includes('include("' + file + '")') || template.includes("include('" + file + "')"))) {
    console.error('MISSING HTML include:', file); bad++;
  } else console.log('OK include:', file);
}
const gs = fs.readFileSync(path.join(dir,'Code.gs'),'utf8');
if (!gs.includes('function doGet(') || !gs.includes('function unlockSubmissionPortal(') || !gs.includes('requireSubmissionPortalAccess_') || !gs.includes('NEO_ILMA_REVISION')) {
  console.error('Missing expected PIN/revision functions'); bad++;
}
const js = fs.readFileSync(path.join(dir,'Scripts.html'),'utf8');
if (js.includes('`${')) { console.error('Check unexpected literal template syntax'); bad++; }
if (bad) process.exit(1);
console.log('GAS import folder structure PASS');
