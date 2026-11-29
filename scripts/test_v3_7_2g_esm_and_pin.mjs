/**
 * V3.7.2g: emulate Vercel's transpiled Node.js ESM runtime rather than only
 * checking syntax. A missing '.js' specifier would reproduce ERR_MODULE_NOT_FOUND.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-ilma-esm-'));
const originalReaderUrl = process.env.APPS_SCRIPT_URL;
// Also exercise SHAREABLE builds, whose production reader URL is intentionally blank.
process.env.APPS_SCRIPT_URL = 'https://script.google.com/macros/s/TEST_READER/exec';
let count=0;
const test = async (name, fn) => { await fn(); count++; console.log('PASS',name); };
const read = rel => fs.readFileSync(path.join(root,rel),'utf8');
const emit = (rel) => {
  const input = path.join(root,rel);
  const dest = path.join(tmp,rel.replace(/\.ts$/i,'.js'));
  if (fs.existsSync(dest)) return;
  const source=fs.readFileSync(input,'utf8');
  const out=ts.transpileModule(source, {
    fileName:rel, compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}
  }).outputText;
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,out);
  for (const match of out.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g)) {
    const spec = match[1];
    assert.match(spec,/\.js$/,`Native Node ESM import in ${rel} lacks .js: ${spec}`);
    const target=path.resolve(path.dirname(input),spec.replace(/\.js$/,'.ts'));
    assert.ok(target.startsWith(root+path.sep),`Import escapes project: ${spec}`);
    assert.ok(fs.existsSync(target),`Missing referenced TS: ${spec} in ${rel}`);
    emit(path.relative(root,target));
  }
};
fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
try {
  await test('All Vercel endpoint imports and transitive dependencies resolve to files',()=>{
    emit('api/worksheets.ts'); emit('api/submission-access.ts'); emit('api/health.ts');
    for (const rel of ['api/worksheets.js','api/submission-access.js','src/utils/resourceMetadata.js','src/utils/resourceFilters.js','src/utils/classConfig.js','src/utils/smartContext.js','src/utils/classTargets.js','src/utils/submissionPortal.server.js'])
      assert.ok(fs.existsSync(path.join(tmp,rel)),`ESM dependency missing: ${rel}`);
  });
  const { default: resourceHandler }=await import(pathToFileURL(path.join(tmp,'api/worksheets.js')).href);
  const { default: pinHandler }=await import(pathToFileURL(path.join(tmp,'api/submission-access.js')).href);
  const { default: healthHandler }=await import(pathToFileURL(path.join(tmp,'api/health.js')).href);
  const run = async (handler,{method='GET',url='/',body}={}) => {
    let payload='';const headers={};
    const res={ statusCode:0, setHeader(k,v){headers[k.toLowerCase()]=v;}, end(v){payload=v;} };
    await handler({method,url,body},res);
    return {status:res.statusCode,json:JSON.parse(payload),headers};
  };
  const originalFetch=globalThis.fetch;
  const originalPIN=process.env.SUBMISSION_ACCESS_PIN;
  const originalURL=process.env.SUBMISSION_PORTAL_URL;
  try {
    await test('Vercel health endpoint returns v3.7.2g marker', async()=>{
      const v=await run(healthHandler); assert.equal(v.status,200);assert.equal(v.json.version,'3.7.2g');
    });
    globalThis.fetch=async()=>new Response(JSON.stringify([{
      ID:'Q-002297',Grade:'5 Inter - 5 MQ',Subject:'Math',Chapter:'Multiplication',
      Task_Name:'Worksheet',Type:'Worksheet',Link:'https://example.com/worksheet',
      Academic_Year:'2026-2027',Semester:'1'
    }]),{status:200});
    await test('ESM worksheet metadata handler executes without module-not-found',async()=>{
      const r=await run(resourceHandler,{url:'/api/worksheets?view=metadata'});
      assert.equal(r.status,200);assert.equal(r.json.success,true);assert.equal(r.json.metadata.totalResources,1);
      assert.ok(r.json.metadata.subjectsByClass['5 MQ'].includes('Math'));
    });
    await test('ESM contextual worksheet fetch preserves shared-grade matching',async()=>{
      const r=await run(resourceHandler,{url:'/api/worksheets?class=5%20MQ&year=2026-2027&semester=1'});
      assert.equal(r.status,200);assert.equal(r.json.data.length,1);
      assert.equal(r.json.data[0].id,'Q-002297');
    });
    await test('Bad resource query is rejected without crashing import',async()=>{
      const r=await run(resourceHandler,{url:'/api/worksheets?semester=3'});
      assert.equal(r.status,400);assert.equal(r.json.success,false);
    });
    globalThis.fetch=async()=>{throw new Error('Simulated upstream unavailable');};
    await test('Upstream outage returns structured JSON, not startup HTTP 500',async()=>{
      const r=await run(resourceHandler,{url:'/api/worksheets?view=metadata'});
      assert.equal(r.status,200);assert.equal(r.json.source,'upstream-error');
      assert.equal(r.json.success,false);
    });
    process.env.SUBMISSION_ACCESS_PIN='654321';
    process.env.SUBMISSION_PORTAL_URL='https://script.google.com/macros/s/TESTSCRIPTID/exec';
    await test('PIN endpoint rejects unauthorized PIN (401)',async()=>{
      const r=await run(pinHandler,{method:'POST',body:{pin:'111111'}});
      assert.equal(r.status,401); assert.equal(r.json.success,false);assert.equal(r.headers['cache-control'],'no-store');
    });
    await test('PIN endpoint returns private GAS address only after success',async()=>{
      const r=await run(pinHandler,{method:'POST',body:{pin:'654321'}});
      assert.equal(r.status,200); assert.equal(r.json.success,true);
      assert.equal(r.json.url,process.env.SUBMISSION_PORTAL_URL);
    });
    await test('PIN endpoint refuses wrong method',async()=>{
      const r=await run(pinHandler,{method:'GET'});
      assert.equal(r.status,405);
    });
    await test('PIN endpoint rejects unsafe GAS URLs',async()=>{
      process.env.SUBMISSION_PORTAL_URL='https://attacker.example.com/exec';
      const r=await run(pinHandler,{method:'POST',body:{pin:'654321'}});
      assert.equal(r.status,500);assert.equal(r.json.success,false);
    });
    await test('Initial-page PIN is present, verified by server, and redirects in new tab only after success',()=>{
      const modal=read('src/components/SubmissionPortalDialog.tsx');
      assert.match(modal,/type="password"/);
      assert.match(modal,/fetch\("\/api\/submission-access"/);
      assert.match(modal,/readSubmissionAccessResponse/);
      assert.match(modal,/href=\{verifiedUrl\}/);
      assert.match(modal,/target="_blank"/);
      assert.doesNotMatch(modal,/getTeacherPortalUrl/);
      assert.doesNotMatch(modal,/787898/);
      assert.match(read('src/App.tsx'),/<SubmissionPortalDialog/);
      assert.match(read('src/App.tsx'),/submission\\\/\?\$/);
      assert.ok(!fs.existsSync(path.join(root,'src/utils/teacherPortalLink.ts')));
    });
  } finally {
    globalThis.fetch=originalFetch;
    if(originalPIN===undefined) delete process.env.SUBMISSION_ACCESS_PIN;
    else process.env.SUBMISSION_ACCESS_PIN=originalPIN;
    if(originalURL===undefined) delete process.env.SUBMISSION_PORTAL_URL;
    else process.env.SUBMISSION_PORTAL_URL=originalURL;
  }
  console.log(`\nV3.7.2g ESM & PIN: ${count}/${count} PASS`);
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
  if (originalReaderUrl === undefined) delete process.env.APPS_SCRIPT_URL;
  else process.env.APPS_SCRIPT_URL = originalReaderUrl;
}
