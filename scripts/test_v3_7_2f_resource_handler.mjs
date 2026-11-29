import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let count=0;
async function test(name, fn){ await fn(); ++count; console.log("PASS",name); }
const files = {
  "../src/utils/resourceMetadata.js": { buildResourceMetadata: (rows)=>({version:1,totalResources:rows.length}) },
  "../src/utils/dataRevision.js": { gasRevisionUrl: (u)=>u+"?view=revision",parseDataRevisionStatus: ()=>({kind:"neo-ilma-revision-v1",ready:false}) },
  "../src/utils/contextualApi.js": {parseContextualFilters: ()=>({ok:true,active:false,filters:{}}), filterResourcesByContext: (r)=>r, responseContext: ()=>({})},
};
const p=path.join(root,"api/worksheets.ts");
const js=ts.transpileModule(fs.readFileSync(p,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module = {exports:{}};
new Function("require","module","exports",js)((id)=>files[id]||require(id),module,module.exports);
const handler=module.exports.default;
function request(method="GET",url="/api/worksheets?view=metadata"){
  const res={statusCode:0,headers:{},output:"",setHeader(k,v){this.headers[k.toLowerCase()]=v},end(x){this.output=x}};
  return handler({method,url},res).then(()=>({status:res.statusCode,headers:res.headers,json:JSON.parse(res.output)}));
}
const oldFetch=globalThis.fetch;
try{
  globalThis.fetch=async()=>{throw new Error("Upstream unreachable in test");};
  await test("GAS fetch failure is captured with HTTP 200 JSON, not upstream HTTP 500",async()=>{
    const r=await request();
    assert.equal(r.status,200);
    assert.equal(r.json.success,false);
    assert.equal(r.json.source,"upstream-error");
    assert.equal(r.json.error,"Upstream unreachable in test");
    assert.equal(r.headers["cache-control"],"no-store");
  });
  await test("Invalid method handled without fetching GAS",async()=>{
    const r=await request("POST"); assert.equal(r.status,405);
  });
  globalThis.fetch=async()=>new Response(JSON.stringify([{ID:"Q-1",Grade:"5 Inter",Subject:"Math",Link:"https://example.com"}]),{status:200});
  await test("GAS array yields expected metadata contract",async()=>{
    const r=await request();
    assert.equal(r.status,200);assert.equal(r.json.success,true);assert.equal(r.json.metadata.totalResources,1);
  });
  await test("GAS array yields expected resource rows",async()=>{
    const r=await request("GET","/api/worksheets");
    assert.equal(r.status,200);assert.equal(r.json.success,true);assert.equal(r.json.data[0].grade,"5 Inter");
  });
}finally {globalThis.fetch=oldFetch;}
console.log(`\nV3.7.2f Vercel API: ${count}/${count} PASS`);
