import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "../src/worker.js";
function fixture(){
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync(new URL("../migrations/0001_initial.sql",import.meta.url),"utf8"));
 db.exec(readFileSync(new URL("../migrations/0008_professional_intake.sql",import.meta.url),"utf8"));
 const env={DB:{
  prepare(sql){return {bind(...args){return {
   async first(){return db.prepare(sql).get(...args)||null;},
   execute(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};}
  };}};},
  async batch(statements){db.exec("BEGIN");try{const out=statements.map(s=>s.execute());db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}
 }};
 const origin="https://realbridge.example";
 const input={audience:"issuer",name:"Synthetic Test",email:"synthetic@example.invalid",company:"Fixture only",country:"Canada",message:"Test only",source:"issuer",consent:true,submission_id:crypto.randomUUID()};
 const submit=(x)=>worker.fetch(new Request(origin+"/api/p0-inquiry",{method:"POST",headers:{"content-type":"application/json",origin,"CF-Connecting-IP":"192.0.2.1"},body:JSON.stringify(x)}),env);
 return {db,input,submit};
}
test("D1 SQL path persists one inquiry and audit, retries exact reference, conflicts on changed payload",async()=>{
 const {db,input,submit}=fixture();
 try{
  const a=await submit(input);assert.equal(a.status,201);const first=await a.json();
  const b=await submit(input);assert.equal(b.status,201);const second=await b.json();
  assert.equal(second.id,first.id);assert.equal(second.replayed,true);
  const c=await submit({...input,company:"Changed"});assert.equal(c.status,409);
  assert.equal(db.prepare("SELECT count(*) n FROM intake").get().n,1);
  assert.equal(db.prepare("SELECT count(*) n FROM audit WHERE action='inquiry.created'").get().n,1);
  assert.equal(db.prepare("SELECT hits FROM intake_limits").get().hits,1);
  const legacy={...input};delete legacy.submission_id;
  assert.equal((await submit(legacy)).status,201);
  assert.equal(db.prepare("SELECT count(*) n FROM intake").get().n,2);
 }finally{db.close();}
});
test("concurrent same-identity requests return the same reference and preserve one database record",async()=>{
 const {db,input,submit}=fixture();
 try{
  const responses=await Promise.all([submit(input),submit(input)]);
  assert.deepEqual(responses.map(r=>r.status),[201,201]);
  const [a,b]=await Promise.all(responses.map(r=>r.json()));assert.equal(a.id,b.id);
  assert.equal(db.prepare("SELECT count(*) n FROM intake").get().n,1);
  assert.equal(db.prepare("SELECT count(*) n FROM audit").get().n,1);
 }finally{db.close();}
});
