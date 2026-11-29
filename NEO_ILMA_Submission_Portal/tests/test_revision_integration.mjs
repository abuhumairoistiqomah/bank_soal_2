/** NEO ILMA V3.7.2: integration tests with an in-memory Google Sheets stub. */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTAL_CODE = fs.readFileSync(path.join(ROOT, 'apps_script', 'Code.gs'), 'utf8');
const READER_CODE = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'Code_reader_v3_7_1.gs'), 'utf8');

const MASTER_HEADERS = ['ID','Grade','Subject','Chapter','Topic','Task_Name','Type','Link','Uploader','Academic_Year','Semester'];
const SUB_HEADERS = ['SubmissionID','Timestamp','Uploader','Grade','Subject','Chapter','Topic','Task_Name','Type','Link','Status','Reviewer','ReviewNote','MasterID','Source','Original_File_Name','Drive_File_ID','Drive_Folder_ID','Mime_Type','File_Size','Academic_Year','Semester'];
const LOG_HEADERS = ['Timestamp','Action','SubmissionID','Uploader','Details'];

class FakeRange {
  constructor(sheet, row, col, rowCount=1, colCount=1) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.rowCount = rowCount;
    this.colCount = colCount;
  }
  getValues() {
    return Array.from({length:this.rowCount}, (_, r)=>
      Array.from({length:this.colCount}, (_, c)=> this.sheet.rows[this.row+r-1]?.[this.col+c-1] ?? '' )
    );
  }
  setValues(rows) {
    assert.equal(rows.length, this.rowCount);
    for (const row of rows) assert.equal(row.length, this.colCount);
    if (this.sheet.name==='NEO_ILMA_REVISION' && this.row===2 && this.col===1 && this.colCount===2 && this.sheet.failRevisionWrite) {
      throw new Error('simulated revision write failure');
    }
    rows.forEach((values, r)=>values.forEach((value,c)=>this.sheet.set(this.row+r,this.col+c,value)));
    return this;
  }
  setValue(value) { return this.setValues([[value]]); }
}
class FakeSheet {
  constructor(name, rows=[]) {
    this.name=name;
    this.rows=rows.map(r=>[...r]);
    this.failAppend=false;
    this.failRevisionWrite=false;
  }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return Math.max(0,...this.rows.map(row=>row.length)); }
  getDataRange() { return new FakeRange(this,1,1,Math.max(1,this.getLastRow()),Math.max(1,this.getLastColumn())); }
  getRange(row,col,rowCount=1,colCount=1) { return new FakeRange(this,row,col,rowCount,colCount); }
  set(row,col,value) { while(this.rows.length<row) this.rows.push([]); const target=this.rows[row-1]; while(target.length<col) target.push(''); target[col-1]=value; }
  appendRow(row) { if(this.failAppend) throw new Error('simulated MASTER append failure'); this.rows.push([...row]); return this; }
  setFrozenRows() {return this;}
}
class FakeSpreadsheet {
  constructor(){this.map=new Map();}
  getSheetByName(name){return this.map.get(name)??null;}
  insertSheet(name){const sheet=new FakeSheet(name);this.map.set(name,sheet);return sheet;}
  getSheets(){return [...this.map.values()];}
  add(name,rows=[]){const sh=new FakeSheet(name,rows);this.map.set(name,sh);return sh;}
}
function rowFromSubmission(id,status='PENDING',linkSuffix='1',override={}) {
  const data={
    SubmissionID:id,Timestamp:'2026-11-29 10:00:00',Uploader:'TEST TEACHER',Grade:'2 Inter',
    Subject:'MATH',Chapter:'Fractions',Topic:'Halves',Task_Name:'Test Material',
    Type:'Worksheets PDF',Link:`https://example.com/file/${linkSuffix}`,Status:status,
    Reviewer:'',ReviewNote:'',MasterID:'',Academic_Year:'2026-2027',Semester:'1', ...override
  };
  return SUB_HEADERS.map(key=>data[key]??'');
}
function makeWorld(submissions=[], options={}) {
  const spreadsheet = new FakeSpreadsheet();
  const master=spreadsheet.add('Sheet1',[MASTER_HEADERS,[
    'Q-000381','2 Inter','MATH','Old','Old','Old Task','Worksheets PDF',
    'https://example.com/existing','TEST TEACHER','2025-2026','2'
  ]]);
  const stage=spreadsheet.add('SUBMISSIONS',[SUB_HEADERS,...submissions]);
  const logs=spreadsheet.add('SUBMISSION_LOG',[LOG_HEADERS]);
  if(options.withTracker){
    spreadsheet.add('NEO_ILMA_REVISION',[
      ['Revision','Updated_At','Complete_Coverage'],
      ['r_previous','2026-11-29T00:00:00.000Z',false]
    ]);
  }
  let flushes=0, tokenSequence=0, lockCount=0, releaseCount=0;
  const apps={
    SpreadsheetApp:{
      openById:()=>spreadsheet,
      getActiveSpreadsheet:()=>spreadsheet,
      flush:()=>{flushes++;},
    },
    LockService:{getScriptLock:()=>({waitLock(){lockCount++;},releaseLock(){releaseCount++;}})},
    Utilities:{
      formatDate:()=> '20261129_100000_123',
      getUuid:()=>`uuid-test-${String(++tokenSequence).padStart(6,'0')}`,
    },
    Logger:{ log(){} },
    Session:{getScriptTimeZone:()=> 'Asia/Jakarta'},
    console,
  };
  const context=vm.createContext(apps);
  vm.runInContext(PORTAL_CODE,context,{filename:'Code.gs'});
  context.CONFIG.ADMIN_PIN='test-only';
  return {spreadsheet,master,stage,logs,context, get flushes(){return flushes;},get lockCount(){return lockCount;},get releaseCount(){return releaseCount;}};
}
function rowObject(sheet,index){
 const h=sheet.rows[0]; return Object.fromEntries(h.map((k,i)=>[k,sheet.rows[index][i]]));
}
function readWithV371(spreadsheet){
  const context=vm.createContext({
    SpreadsheetApp:{getActiveSpreadsheet:()=>spreadsheet,openById:()=>spreadsheet},
    ContentService:{},
  });
  vm.runInContext(READER_CODE,context,{filename:'Code_reader_v3_7_1.gs'});
  return JSON.parse(JSON.stringify(context.getNeoIlmaRevisionStatus_()));
}

let passed=0;
function check(name, fn){
 try {fn(); passed++; console.log('PASS',name);}catch(error){console.error('FAIL',name,error);process.exitCode=1;}
}

check('PENDING never creates tracker before approval',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION'),null);
 assert.equal(w.master.getLastRow(),2);
});
check('APPROVE writes MASTER before publishing revision',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 const result=w.context.approveSubmission('S-1','test-only');
 assert.equal(result.success,true);
 assert.equal(result.masterId,'Q-000382');
 assert.equal(result.revision.updated,true);
 assert.equal(w.master.getLastRow(),3);
 assert.equal(rowObject(w.stage,1).Status,'APPROVED');
 assert.equal(rowObject(w.stage,1).MasterID,'Q-000382');
 const tracker=w.spreadsheet.getSheetByName('NEO_ILMA_REVISION');
 assert.ok(tracker);
 assert.deepEqual(tracker.rows[0],['Revision','Updated_At','Complete_Coverage']);
 assert.match(tracker.rows[1][0],/^r[\w:-]+$/);
 assert.match(tracker.rows[1][1],/^\d{4}-\d{2}-\d{2}T/);
 assert.equal(tracker.rows[1][2],false);
 assert.ok(w.flushes>=2);
 assert.equal(w.lockCount,1);assert.equal(w.releaseCount,1);
 const reader=readWithV371(w.spreadsheet);
 assert.equal(reader.ready,false);
 assert.equal(reader.reason,'coverage_incomplete');
});
check('Repeated approval refuses to write another MASTER row / revision',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 w.context.approveSubmission('S-1','test-only');
 const previous=w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').rows[1][0];
 assert.throws(()=>w.context.approveSubmission('S-1','test-only'),/sudah diproses/);
 assert.equal(w.master.getLastRow(),3);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').rows[1][0],previous);
});
check('REJECTED path changes staging only, never revision',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 const result=w.context.rejectSubmission('S-1','No thanks','test-only');
 assert.equal(rowObject(w.stage,1).Status,'REJECTED');
 assert.equal(w.master.getLastRow(),2);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION'),null);
});
check('Invalid Semester rejects before MASTER append / revision',()=>{
 const w=makeWorld([rowFromSubmission('S-1','PENDING','1',{Semester:'3'})]);
 assert.throws(()=>w.context.approveSubmission('S-1','test-only'),/Semester/);
 assert.equal(w.master.getLastRow(),2);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION'),null);
});
check('Failed MASTER append must not update existing revision',()=>{
 const w=makeWorld([rowFromSubmission('S-1')],{withTracker:true});
 w.master.failAppend=true;
 assert.throws(()=>w.context.approveSubmission('S-1','test-only'),/simulated MASTER append/);
 const t=w.spreadsheet.getSheetByName('NEO_ILMA_REVISION');
 assert.equal(t.rows[1][0],'r_previous');
 assert.equal(rowObject(w.stage,1).Status,'PENDING');
});
check('Failed revision publish warns but still records APPROVED, never invites retry',()=>{
 const w=makeWorld([rowFromSubmission('S-1')],{withTracker:true});
 w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').failRevisionWrite=true;
 const result=w.context.approveSubmission('S-1','test-only');
 assert.equal(result.success,true);
 assert.equal(result.revision.updated,false);
 assert.match(result.revision.warning,/MASTER berhasil ditulis/);
 assert.equal(rowObject(w.stage,1).Status,'APPROVED');
 assert.equal(w.master.getLastRow(),3);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').rows[1][2],false);
});
check('Approve-all stamps each approved row, skips invalid/duplicates, no retry',()=>{
 const w=makeWorld([
   rowFromSubmission('S-1','PENDING','1'),
   rowFromSubmission('S-2','PENDING','2'),
   rowFromSubmission('S-3','PENDING','3',{Semester:'3'}),
   rowFromSubmission('S-4','PENDING','1'),
   rowFromSubmission('S-5','REJECTED','5'),
 ]);
 const result=w.context.approveAllPending('test-only');
 assert.equal(result.success,true);
 assert.equal(result.approved,2);
 assert.equal(result.skipped,2);
 assert.equal(result.revisionWarnings.length,0);
 assert.equal(w.master.getLastRow(),4);
 assert.equal(rowObject(w.stage,1).Status,'APPROVED');
 assert.equal(rowObject(w.stage,2).Status,'APPROVED');
 assert.equal(rowObject(w.stage,3).Status,'PENDING');
 assert.equal(rowObject(w.stage,4).Status,'PENDING');
 assert.equal(rowObject(w.stage,5).Status,'REJECTED');
 const t=w.spreadsheet.getSheetByName('NEO_ILMA_REVISION');
 assert.equal(t.rows[1][2],false);
 assert.match(t.rows[1][0],/000002$/);
 assert.ok(w.flushes>=4);
 assert.equal(readWithV371(w.spreadsheet).ready,false);
});
check('Approve-all with zero valid rows does not bump tracker',()=>{
 const w=makeWorld([rowFromSubmission('S-1','REJECTED','1')],{withTracker:true});
 const result=w.context.approveAllPending('test-only');
 assert.equal(result.approved,0);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').rows[1][0],'r_previous');
});
check('Inspector is read-only and reports incomplete coverage',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 assert.equal(w.context.inspectNeoIlmaPortalRevisionTracker().exists,false);
 w.context.approveSubmission('S-1','test-only');
 const status=JSON.parse(JSON.stringify(w.context.inspectNeoIlmaPortalRevisionTracker()));
 assert.equal(status.exists,true);
 assert.equal(status.ready,false);
 assert.equal(status.reason,'coverage_incomplete');
});
check('Approval does not create revision when upload only staged',()=>{
 const w=makeWorld([rowFromSubmission('S-1')]);
 assert.equal(w.stage.getLastRow(),2);
 assert.equal(w.spreadsheet.getSheetByName('NEO_ILMA_REVISION'),null);
});
check('Revision failure in bulk returns warning for committed row',()=>{
 const w=makeWorld([rowFromSubmission('S-1')],{withTracker:true});
 w.spreadsheet.getSheetByName('NEO_ILMA_REVISION').failRevisionWrite=true;
 const result=w.context.approveAllPending('test-only');
 assert.equal(result.approved,1);
 assert.equal(result.revisionWarnings.length,1);
 assert.equal(rowObject(w.stage,1).Status,'APPROVED');
});
console.log(`\nV3.7.2: ${passed} tests passed${process.exitCode?' (FAILURES)':''}`);
if (process.exitCode) process.exit(process.exitCode);
