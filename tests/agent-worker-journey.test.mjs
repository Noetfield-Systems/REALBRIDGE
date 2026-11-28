import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "../src/worker.js";
import {sandboxIdentity} from "../src/agent-worker.js";
const hex=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
function database(){
 const db=new DatabaseSync(":memory:");
 for(const p of ["0001_initial.sql","0002_platform.sql","0006_agent_sandbox_lifecycle.sql"])db.exec(readFileSync(new URL("../migrations/"+p,import.meta.url),"utf8"));
 const wrap=(query,args=[])=>({bind:(...v)=>wrap(query,v),first:async()=>db.prepare(query).get(...args)||null,all:async()=>({results:db.prepare(query).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(query).run(...args).changes)}})});
 return {prepare:wrap,close:()=>db.close(),raw:db};
}
const A="a".repeat(40),B="b".repeat(40),R="r".repeat(40);
async function environment(db){return {DB:db,REALBRIDGE_AGENT_PRINCIPALS_JSON:JSON.stringify(await Promise.all([[A,"agent-a",["sandbox:write"]],[B,"agent-b",["sandbox:write"]],[R,"agent-read",["inquiry:write"]]].map(async ([token,id,scopes])=>({id,scopes,token_sha256:await hex(token),expires_at:"2099-01-01T00:00:00Z"}))))};}
const endpoint="https://realbridge.example";
async function call(env,operation,args={},token="",transport="http"){
 const body=transport==="mcp"?{jsonrpc:"2.0",id:1,method:"tools/call",params:{name:operation,arguments:args}}:transport==="a2a"?{jsonrpc:"2.0",id:1,method:"message/send",params:{message:{kind:"message",role:"user",messageId:"test-msg",parts:[{kind:"data",data:{operation,arguments:args}}]}}}:{operation,arguments:args};
 const r=await worker.fetch(new Request(endpoint+"/api/"+(transport==="http"?"agent":transport),{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream",...(token?{authorization:"Bearer "+token}:{})},body:JSON.stringify(body)}),env);
 const x=await r.json();return transport==="mcp"?x.result?.structuredContent||x.error:transport==="a2a"?x.result?.parts[0].data||x.error:x;
}
test("real SQLite sandbox lifecycle across HTTP, MCP and A2A",async()=>{
 const db=database();try{
 const env=await environment(db),args={amount:"125.50",request_id:"quote_request_12345678"};
 assert.ok((await call(env,"create_sandbox_quote",args)).error);
 assert.ok((await call(env,"create_sandbox_quote",args,R)).error);
 const q=await call(env,"create_sandbox_quote",args,A,"mcp");
 assert.equal(q.amount_minor,12550);assert.equal(q.state,"quoted");assert.equal(q.real_payment,false);
 assert.equal((await call(env,"create_sandbox_quote",args,A,"a2a")).id,q.id);
 assert.equal(db.raw.prepare("SELECT count(*) AS n FROM sandbox_quotes").get().n,1);
 assert.ok((await call(env,"create_sandbox_quote",{...args,amount:"200"},A)).error);
 const id={quote_id:q.id};
 assert.ok((await call(env,"get_sandbox_quote",id,B)).error);
 assert.ok((await call(env,"simulate_sandbox_checkout",id,A)).error);
 assert.ok((await call(env,"acknowledge_sandbox_quote",{...id,acknowledged:false},A)).error);
 assert.equal((await call(env,"acknowledge_sandbox_quote",{...id,acknowledged:true},A)).state,"acknowledged");
 const paid=await call(env,"simulate_sandbox_checkout",id,A,"a2a");
 assert.equal(paid.state,"simulated");assert.equal(paid.real_payment,false);assert.equal(paid.legal_rights,false);assert.match(paid.receipt,/^SIM-/);
 assert.equal((await call(env,"simulate_sandbox_checkout",id,A,"mcp")).receipt,paid.receipt);
 assert.equal((await call(env,"get_sandbox_quote",id,A)).receipt,paid.receipt);
 assert.equal((await call(env,"get_sandbox_portfolio",{},A)).positions.length,1);
 assert.equal((await call(env,"get_sandbox_portfolio",{},B)).positions.length,0);
 const other=await call(env,"create_sandbox_quote",args,B);assert.equal(other.state,"quoted");
 assert.ok((await call(env,"cancel_sandbox_quote",{quote_id:other.id},A)).error);
 assert.equal((await call(env,"cancel_sandbox_quote",{quote_id:other.id},B)).state,"cancelled");
 assert.equal((await call(env,"cancel_sandbox_quote",{quote_id:other.id},B)).state,"cancelled");
 assert.ok((await call(env,"acknowledge_sandbox_quote",{quote_id:other.id,acknowledged:true},B)).error);
 assert.ok((await call(env,"cancel_sandbox_quote",id,A)).error);
 assert.notEqual((await sandboxIdentity({id:"agent-a"},args.request_id)).quoteId,(await sandboxIdentity({id:"agent-b"},args.request_id)).quoteId);
 }finally{db.close();}
});
test("worker advertises only authorized native tools",async()=>{
 const db=database();try{const env=await environment(db);
 const list=async token=>{const r=await worker.fetch(new Request(endpoint+"/api/agent",{headers:token?{authorization:"Bearer "+token}:{}}),env);return (await r.json()).tools.map(x=>x.name);};
 assert.ok((await list("")).includes("get_business_preview"));assert.ok(!(await list("")).includes("create_sandbox_quote"));assert.ok((await list(A)).includes("create_sandbox_quote"));assert.ok(!(await list(R)).includes("create_sandbox_quote"));assert.ok(!(await list(A)).includes("submit_professional_inquiry"));
 const card=await worker.fetch(new Request(endpoint+"/.well-known/agent-card.json"),env);assert.equal((await card.json()).url,endpoint+"/api/a2a");
 }finally{db.close();}
});

async function rpc(env,method,params,token=""){
 const r=await worker.fetch(new Request(endpoint+"/api/a2a",{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:JSON.stringify({jsonrpc:"2.0",id:7,method,params})}),env);
 return r.json();
}
const message=(operation,args,taskId)=>({message:{kind:"message",role:"user",messageId:"delegation-test",...(taskId?{taskId,contextId:taskId}:{}),parts:[{kind:"data",data:{operation,arguments:args}}]}});
test("A2A durable delegated sandbox tasks reconcile across transports",async()=>{
 const db=database();try{const env=await environment(db);
 const args={amount:"225.00",request_id:"delegate_request_12345678"};
 const created=(await rpc(env,"message/send",message("delegate_sandbox_checkout",args),A)).result;
 assert.equal(created.kind,"task");assert.equal(created.status.state,"input-required");
 const id=created.id;
 assert.equal((await rpc(env,"tasks/get",{id},B)).error.code,-32001);
 assert.equal((await rpc(env,"tasks/get",{id})).error.code,-32001);
 assert.equal((await rpc(env,"message/send",message("delegate_sandbox_checkout",args),A)).result.id,id);
 assert.equal((await rpc(env,"tasks/get",{id},A)).result.artifacts[0].parts[0].data.amount_minor,22500);
 assert.equal((await rpc(env,"message/send",message("acknowledge_sandbox_quote",{quote_id:id,acknowledged:true},id),A)).result.status.state,"input-required");
 const result=await call(env,"simulate_sandbox_checkout",{quote_id:id},A,"mcp");
 assert.match(result.receipt,/^SIM-/);
 const completed=(await rpc(env,"tasks/get",{id},A)).result;
 assert.equal(completed.status.state,"completed");assert.equal(completed.artifacts[0].parts[0].data.receipt,result.receipt);
 assert.equal((await rpc(env,"tasks/cancel",{id},A)).error.code,-32002);
 const pending=(await rpc(env,"message/send",message("delegate_sandbox_checkout",{...args,request_id:"cancel_request_123456789"}),A)).result;
 assert.equal((await rpc(env,"tasks/cancel",{id:pending.id},A)).result.status.state,"canceled");
 assert.equal((await rpc(env,"tasks/get",{id:pending.id},A)).result.status.state,"canceled");
 assert.ok((await call(env,"simulate_sandbox_checkout",{quote_id:pending.id},A)).error);
 }finally{db.close();}
});
