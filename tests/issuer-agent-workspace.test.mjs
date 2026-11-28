import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import worker from "../src/worker.js";
const idA="aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",idB="bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
const A="a".repeat(40),B="b".repeat(40),C="c".repeat(40);
const hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
function database(){
 const db=new DatabaseSync(":memory:");
 for(const p of readdirSync(new URL("../migrations/",import.meta.url)).filter(p=>/^\d+_.*\.sql$/.test(p)).sort())db.exec(readFileSync(new URL("../migrations/"+p,import.meta.url),"utf8"));
 const wrap=(sql,args=[])=>({bind:(...a)=>wrap(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
 return {raw:db,prepare:wrap,async batch(stmts){db.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}};
}
async function call(env,token,operation,args={},transport="http"){
 const body=transport==="mcp"?{jsonrpc:"2.0",id:1,method:"tools/call",params:{name:operation,arguments:args}}:transport==="a2a"?{jsonrpc:"2.0",id:1,method:"message/send",params:{message:{kind:"message",role:"user",messageId:"issuer-test",parts:[{kind:"data",data:{operation,arguments:args}}}]}}:{operation,arguments:args};
 const response=await worker.fetch(new Request("https://rb.test/api/"+(transport==="http"?"agent":transport),{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream",authorization:"Bearer "+token},body:JSON.stringify(body)}),env);
 const x=await response.json();return transport==="mcp"?x.result?.structuredContent||x.error:transport==="a2a"?x.result?.parts?.[0]?.data||x.error:x;
}
test("issuer agents share real domain, replay receipts, reject self-review and isolate tenants",async()=>{
 const db=database();try{
 for(const [id,name] of [[idA,"Example A"],[idB,"Example B"]])db.raw.prepare("INSERT INTO issuers VALUES(?,?,?,'active',?)").run(id,name,id,new Date().toISOString());
 const principals=await Promise.all([[A,"a",idA,["issuer:manage"]],[B,"b",idB,["issuer:manage"]],[C,"c",idA,["sandbox:write"]]].map(async ([token,id,issuer_id,scopes])=>({id,issuer_id,scopes,token_sha256:await hex(token),expires_at:"2099-01-01T00:00:00Z"})));
 const env={DB:db,REALBRIDGE_AGENT_PRINCIPALS_JSON:JSON.stringify(principals)};
 const args={request_id:"draft_request_12345678",name:"Example business",sector:"Services",country:"Canada",instrument:"Proposed equity",description:"Illustrative business financing draft",target_minor:10000000,min_minor:10000};
 assert.ok((await call(env,C,"create_issuer_offer_draft",args)).error);
 const q=await call(env,A,"create_issuer_offer_draft",args,"mcp");assert.equal(q.state,"draft");
 assert.equal((await call(env,A,"create_issuer_offer_draft",args,"a2a")).id,q.id);
 assert.ok((await call(env,A,"create_issuer_offer_draft",{...args,name:"Different business"})).error);
 assert.equal((await call(env,B,"list_issuer_offers")).offers.length,0);
 assert.equal((await call(env,A,"list_issuer_offers")).offers.length,1);
 const passport={offer_id:q.id,request_id:"passport_request_12345",items:[{key:"identity",level:"issuer_reported",summary:"Example statement",source:"Issuer",as_of:"2026-01-01"}]};
 assert.ok((await call(env,B,"save_issuer_passport_draft",passport)).error);
 assert.ok((await call(env,A,"save_issuer_passport_draft",{...passport,items:[{...passport.items[0],level:"document_reviewed"}]})).error);
 const p=await call(env,A,"save_issuer_passport_draft",passport,"a2a");assert.equal(p.revision,1);
 assert.equal((await call(env,A,"save_issuer_passport_draft",passport,"mcp")).id,p.id);
 assert.equal((await call(env,A,"list_issuer_passport_revisions",{offer_id:q.id})).revisions.length,1);
 assert.ok((await call(env,B,"submit_issuer_offer_review",{offer_id:q.id,evidence:[]})).error);
 assert.equal((await call(env,A,"submit_issuer_offer_review",{offer_id:q.id,evidence:[]})).state,"review");
 assert.equal((await call(env,A,"submit_issuer_offer_review",{offer_id:q.id,evidence:[]})).replayed,true);
 const report={offer_id:q.id,period:"2026-10",revenue_minor:100000,expenses_minor:50000,note:"Self-reported example"};
 const r=await call(env,A,"submit_issuer_monthly_report",report,"mcp");assert.equal(r.status,"issuer_reported");
 assert.equal((await call(env,A,"submit_issuer_monthly_report",report)).id,r.id);
 assert.ok((await call(env,A,"submit_issuer_monthly_report",{...report,revenue_minor:200000})).error);
 assert.equal((await call(env,B,"list_issuer_reports")).reports.length,0);
 assert.equal(db.raw.prepare("SELECT count(*) AS n FROM offers WHERE state='public_preview'").get().n,0);
 db.raw.prepare("UPDATE issuers SET state='revoked' WHERE id=?").run(idA);
 assert.ok((await call(env,A,"list_issuer_offers")).error);
 }finally{db.raw.close();}
});
