import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(base, 'apps_script', 'Code.gs'), 'utf8');
const ui = fs.readFileSync(path.join(base, 'apps_script', 'Scripts.html'), 'utf8');
const index = fs.readFileSync(path.join(base, 'apps_script', 'Index.html'), 'utf8');
const cache = new Map();
const token = '1af1c8ae-228a-4ae8-a148-26d68bf1389c';
let storageTouches = 0;
const context = {
  CacheService: { getScriptCache() {
    return {
      put(k,v,ttl) { assert(ttl <= 21600); cache.set(k,v); },
      get(k) { return cache.get(k) || null; }
    };
  }},
  PropertiesService: { getScriptProperties() {
    return { getProperty(k) { return k === 'NEO_ILMA_SUBMISSION_PIN' ? '123456' : null; } };
  }},
  Utilities: { getUuid() { return token; } },
  setupPortalSheets() { storageTouches++; },
};
vm.createContext(context);
vm.runInContext(code, context, { filename: 'Code.gs' });
// Stub expensive I/O only; leave guards and public entrypoint bodies intact.
context.setupPortalSheets = () => { storageTouches++; };

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS', name);
}
function denied(fn) { assert.throws(fn, /Sesi akses portal/); }

test('wrong PIN fails without creating a token', () => {
  assert.throws(() => context.unlockSubmissionPortal('000000'), /PIN akses portal tidak sesuai/);
  assert.equal(cache.size, 0);
});
test('valid PIN generates opaque session token', () => {
  const result = context.unlockSubmissionPortal('123456');
  assert.equal(result.success, true);
  assert.equal(result.accessToken, token);
  assert.equal(result.expiresInSeconds, 21600);
  assert.equal(cache.size, 1);
});
test('plain PIN and malformed tokens are rejected', () => {
  denied(() => context.requireSubmissionPortalAccess_('123456'));
  denied(() => context.requireSubmissionPortalAccess_('bad-token'));
});
test('valid session accepted by access guard', () => {
  assert.doesNotThrow(() => context.requireSubmissionPortalAccess_(token));
});
test('public bootstrap is protected before data work', () => {
  const before = storageTouches;
  denied(() => context.getPortalBootstrap());
  assert.equal(storageTouches, before);
});
test('single-file HTML form is rejected before Drive or sheet access', () => {
  const before = storageTouches;
  denied(() => context.submitAdaptiveResource({}));
  assert.equal(storageTouches, before);
});
test('multi-file upload rejected before Drive or sheet access', () => {
  const before = storageTouches;
  denied(() => context.submitMultiFileItem({ fileName: 'x.pdf' }));
  assert.equal(storageTouches, before);
});
test('quick-link submission rejected before writes', () => {
  const before = storageTouches;
  denied(() => context.submitResource({ link: 'https://example.org' }));
  assert.equal(storageTouches, before);
});
test('batch submission rejected before writes', () => {
  const before = storageTouches;
  denied(() => context.submitBatch({ rows: [{}] }));
  assert.equal(storageTouches, before);
});
test('My Submissions is protected', () => {
  const before = storageTouches;
  denied(() => context.getMySubmissions('Guru')); 
  assert.equal(storageTouches, before);
});
test('route preview requires session', () => {
  denied(() => context.getUploadRoutePreview({ grade: '1 Inter' }));
});
test('expired/evicted sessions fail closed', () => {
  cache.clear();
  denied(() => context.requireSubmissionPortalAccess_(token));
});
test('client passes session token through all submission flows', () => {
  assert(index.includes('name="portalAccessToken"'));
  assert(ui.includes('.getPortalBootstrap(STATE.accessToken)'));
  assert(ui.includes('.submitMultiFileItem(Object.assign({},payload,{portalAccessToken:STATE.accessToken}))'));
  assert(ui.includes('portalAccessToken:STATE.accessToken'));
  assert(ui.includes('.getMySubmissions(uploader,STATE.accessToken)'));
  assert(ui.includes('document.getElementById("portalAccessToken").value=STATE.accessToken'));
});
test('portal is hidden until PIN verified', () => {
  assert(index.includes('class="app-shell hidden" id="portalApp"'));
  assert(index.includes('id="portalAccessGate"'));
  assert(ui.includes('.unlockSubmissionPortal(pin)'));
});
test('admin PIN remains separate and approval functions unchanged', () => {
  assert(code.includes('function approveSubmission(submissionId, pin)'));
  assert(code.includes('function approveAllPending(pin)'));
  assert(code.includes('function verifyAdminPin_(pin)'));
});
test('secret PIN never embedded in browser HTML or JS', () => {
  assert(!index.includes('787898'));
  assert(!ui.includes('787898'));
  assert(!ui.includes('${'));
  assert(!ui.includes('`'));
});
console.log(`\nV3.7.2p: ${passed} tests passed`);
