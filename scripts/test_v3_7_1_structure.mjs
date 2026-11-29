import fs from 'node:fs';
import assert from 'node:assert/strict';
let passed = 0;
function read(file) { return fs.readFileSync(file,'utf8'); }
function test(predicate, name) { assert.ok(predicate,name); passed++;console.log(`PASS ${name}`); }
const app=read('src/App.tsx'), cache=read('src/utils/smartCache.ts'), server=read('server.ts'), vercel=read('api/worksheets.ts'), gas=read('Code.gs');
const docs=read('docs/V3_7_1_REVISION_CONTRACT.md');
test(app.includes('hasCrossedHourBoundary') && !app.includes('VITE_NEO_ILMA_REFRESH_MODE'), 'V3.6.3 hourly refresh stays intact; Exam Season polling not reintroduced');
test(cache.includes('isSmartCacheFresh') && cache.includes('MAX_CACHE_ITEMS'), 'V3.6.3 smart cache remains available');
test(!app.includes('gasRevisionUrl') && !app.includes('view=revision'), 'frontend does not poll revision endpoint before writer integration');
test(vercel.includes('view === "revision"') && server.includes('view === "revision"'), 'both API backends expose optional revision view');
test(vercel.includes('parseDataRevisionStatus') && server.includes('parseDataRevisionStatus'), 'both API backends use the identical validation contract');
test(vercel.includes('view === "metadata"') && server.includes('view === "metadata"'), 'metadata route retained');
test(gas.includes('getNeoIlmaRevisionStatus_') && gas.includes('setupNeoIlmaRevisionTracker'), 'GAS has read-only revision endpoint and opt-in manual setup');
test(gas.includes('var worksheets = getWorksheets()'), 'legacy GAS resource response remains a worksheet array');
test(gas.includes('Complete_Coverage') && gas.includes('coverage_incomplete'), 'GAS revision unavailable until coverage flag explicitly set');
test(docs.includes('**not**') || docs.includes('**not**'), 'documentation warns about incomplete revision integration');
test(fs.existsSync('docs/V3_7_1_PRODUCTION_AUDIT.md') && fs.existsSync('docs/V3_7_1_WRITER_HOOK_EXAMPLE.txt'), 'audit and separate writer hook sample are included');
console.log(`V3.7.1 structure: ${passed}/${passed} PASS`);
