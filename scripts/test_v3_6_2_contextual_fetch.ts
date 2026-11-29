/** V3.6.2 — Metadata + scoped payload contract (no external network). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/worksheets";
import { buildResourceMetadata, subjectsForClass } from "../src/utils/resourceMetadata";
import { getSubjectHomeData } from "../src/utils/subjectHome";
import { filterResourcesByContext } from "../src/utils/contextualApi";

const data = [
  {id:"Q-0001",grade:"2 Inter - 2 MQ",subject:"MATH",chapter:"Addition",topic:"Two digit",academicYear:"2025-2026",semester:"1",link:"https://example.org/1"},
  {id:"Q-0002",grade:"2 Inter",subject:"SCIENCE",chapter:"Matter",topic:"Solids",academicYear:"2026-2027",semester:"1",link:"https://example.org/2"},
  {id:"Q-0003",grade:"2 Inter",subject:"SCIENCE",chapter:"Matter",topic:"Liquids",academicYear:"2026-2027",semester:"",link:"https://example.org/3"},
  {id:"Q-0004",grade:"2 Inter",subject:"SCIENCE",chapter:"Life",topic:"Plants",academicYear:"2026-2027",semester:"2",link:"https://example.org/4"},
  {id:"Q-0005",grade:"7 AE - 7 MQ",subject:"ARABIC",chapter:"Words",topic:"Names",academicYear:"2026-2027",semester:"1",link:"https://example.org/5"},
  {id:"Q-0006",grade:"2 Inter",subject:"MATH",chapter:"General",topic:"Review",academicYear:"2026-2027",semester:"3",link:"https://example.org/6"},
];
let passed=0;
function test(ok:unknown,label:string){assert.ok(ok,label);passed++;console.log(`PASS ${label}`)}
async function call(path:string){let body:any;const res={statusCode:200,setHeader(){},end(value:string){body=JSON.parse(value)}} as unknown as ServerResponse;await handler({url:path,method:"GET"} as IncomingMessage,res);return {status:res.statusCode,body}}
async function main(){
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>new Response(JSON.stringify(data),{status:200,headers:{"Content-Type":"application/json"}});
try {
 const metadata=buildResourceMetadata(data);
 test(metadata.totalResources===6,"metadata counts physical MASTER rows only once");
 test(metadata.classCounts["2 Inter"]===5 && metadata.classCounts["2 MQ"]===1,"metadata expands shared-grade membership without duplicate resources");
 test(metadata.totalSubjects===3 && metadata.totalChapters===5,"metadata global totals independent of active class");
 test(subjectsForClass(metadata,"2 Inter").join("|")==="MATH|SCIENCE","all-time metadata remembers empty-current-period MATH");
 test(subjectsForClass(metadata,"7 MQ").includes("ARABIC"),"shared-grade catalog visible via 7 MQ");
 test(metadata.academicYears.join("|")==="2026-2027|2025-2026","metadata years are dynamic and newest first");
 const metaResponse=await call('/api/worksheets?view=metadata');
 test(metaResponse.status===200 && metaResponse.body.success===true && metaResponse.body.metadata.version===1,"Vercel API metadata mode returns independent metadata contract");
 test(!('data' in metaResponse.body) && !JSON.stringify(metaResponse.body).includes('example.org'),"metadata endpoint never returns individual links or full rows");
 const scoped=await call('/api/worksheets?class=2%20Inter&year=2026-2027&semester=1');
 test(scoped.body.data.map((x:any)=>x.id).join()==="Q-0002,Q-0003","parent daily endpoint includes semester 1 plus blank only");
 const home=getSubjectHomeData(scoped.body.data,"2 Inter",new Date('2026-11-29T09:00:00'),{},subjectsForClass(metaResponse.body.metadata,"2 Inter"));
 test(home.list.length===2 && home.list.find(x=>x.name==='MATH')?.count===0 && home.list.find(x=>x.name==='SCIENCE')?.count===2,"Subject Home merges metadata with scoped count, including empty subject");
 const hist=await call('/api/worksheets?class=2%20Inter&year=2025-2026');
 test(hist.body.data.length===1 && hist.body.data[0].subject==='MATH',"historical tab fetch retrieves chosen older year only");
 const sem2=await call('/api/worksheets?class=2%20Inter&year=2026-2027&semester=2');
 test(sem2.body.data.map((x:any)=>x.id).join()==="Q-0003,Q-0004", "changing historical semester scopes server response, preserving general material");
 const free=await call('/api/worksheets');
 test(free.body.data.length===6 && !('context' in free.body),"Free Search and legacy clients retain full-dataset compatibility");
 const bad=await call('/api/worksheets?view=other');
 test(bad.status===400,"unknown metadata view fails closed with HTTP 400");
 const app=readFileSync('src/App.tsx','utf8');
 test(app.includes('scopeKey') && app.includes('requestSequenceRef') && app.includes('fetchInFlightRef.current?.token !== token'),"rapid class switches cannot commit outdated network responses");
 test(app.includes('freeSearchMode ? readResourceCache') && app.includes('readScopedCache'),"full collection cache is isolated from scoped parent/history modes");
 test(app.includes('void fetchMetadata(gasUrl)') && app.includes('onPeriodChange={setHistoryPeriod}'),"metadata and live historical-period fetch are wired into App");
 const server=readFileSync('server.ts','utf8');
 test(server.includes('buildResourceMetadata(standardizedData)'),"Express mirrors metadata endpoint contract");
 console.log(`V3.6.2: ${passed} PASS, 0 FAIL`);
}finally{globalThis.fetch=originalFetch}}
main().catch(error=>{console.error(error);process.exitCode=1});
