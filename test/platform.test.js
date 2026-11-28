import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import worker from "../src/worker.js";
function env(){const sqlite=new DatabaseSync(":memory:");for(const p of readdirSync(new URL("../migrations/",import.meta.url)).filter(p=>/^\d+_.*\.sql$/.test(p)).sort())sqlite.exec(readFileSync(new URL("../migrations/"+p,import.meta.url),"utf8"));const db={prepare(sql){let args=[];const st={bind(...a){args=a;return st;},async first(){return sqlite.prepare(sql).get(...args)||null;},async all(){return {results:sqlite.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}};}};return st;},async batch(stmts){sqlite.exec("BEGIN");try{const r=[];for(const s of stmts)r.push(await s.run());sqlite.exec("COMMIT");return r;}catch(e){sqlite.exec("ROLLBACK");throw e;}}};return {DB:db,ADMIN_TOKEN:"test-admin"};}
async function req(e,p,{data,token,cookie,origin="https://rb.test"}={}){const r=await worker.fetch(new Request("https://rb.test"+p,{method:data===undefined?"GET":"POST",headers:{origin,...(token?{authorization:"Bearer "+token}:{}),...(cookie?{cookie}:{}),...(data===undefined?{}:{"content-type":"application/json"})},...(data===undefined?{}:{body:JSON.stringify(data)})}),e);return {status:r.status,body:await r.json(),cookie:r.headers.get("set-cookie")?.split(";")[0]};}
test("persistent sandbox: state, session isolation, replay, portfolio",async()=>{const e=env();const q=await req(e,"/api/sandbox/quotes",{data:{amount:"100.01"}});assert.equal(q.status,201);assert.equal(q.body.amount_minor,10001);const p="/api/sandbox/quotes/"+q.body.id;assert.equal((await req(e,p+"/simulate",{data:{},cookie:q.cookie})).status,409);assert.equal((await req(e,p+"/acknowledge",{data:{acknowledged:true}})).status,404);assert.equal((await req(e,p+"/acknowledge",{data:{acknowledged:true},cookie:q.cookie})).status,200);const a=await req(e,p+"/simulate",{data:{},cookie:q.cookie});assert.equal(a.body.real_payment,false);assert.equal(a.body.legal_rights,false);assert.equal((await req(e,p+"/simulate",{data:{},cookie:q.cookie})).body.receipt,a.body.receipt);assert.equal((await req(e,"/api/sandbox/portfolio",{cookie:q.cookie})).body.positions.length,1);assert.equal((await req(e,"/api/sandbox/portfolio")).body.positions.length,0);});
test("issuer tenant isolation, draft review, preview and reporting",async()=>{const e=env();const a=await req(e,"/api/admin/issuers",{token:"test-admin",data:{legal_name:"Example issuer A"}});const b=await req(e,"/api/admin/issuers",{token:"test-admin",data:{legal_name:"Example issuer B"}});assert.equal(a.status,201);assert.equal(b.status,201);const draft={name:"Example growth",sector:"Services",country:"Canada",instrument:"Proposed equity",description:"Example expansion of an operating business",target_minor:10000000,min_minor:10000};const o=await req(e,"/api/issuer/offers",{token:a.body.access_key,data:draft});assert.equal(o.status,201);const id=o.body.id;assert.equal((await req(e,"/api/issuer/offers",{token:b.body.access_key})).body.offers.length,0);assert.equal((await req(e,"/api/issuer/offers/"+id+"/submit",{token:b.body.access_key,data:{evidence:[]}})).status,404);assert.equal((await req(e,"/api/offers/"+id)).status,404);assert.equal((await req(e,"/api/admin/offers/"+id+"/preview",{token:"test-admin",data:{confirm_public_preview:true,evidence:[]}})).status,409);assert.equal((await req(e,"/api/issuer/offers/"+id+"/submit",{token:a.body.access_key,data:{evidence:[{label:"Identity",level:"document-reviewed",detail:"Cannot self verify"}]}})).status,400);assert.equal((await req(e,"/api/issuer/offers/"+id+"/submit",{token:a.body.access_key,data:{evidence:[]}})).status,200);assert.equal((await req(e,"/api/admin/offers/"+id+"/preview",{token:"test-admin",data:{confirm_public_preview:true,evidence:[]}})).body.live_investing,false);assert.equal((await req(e,"/api/offers/"+id)).body.state,"public_preview");assert.equal((await req(e,"/api/offers")).body.offers.length,1);const r=await req(e,"/api/issuer/offers/"+id+"/report",{token:a.body.access_key,data:{period:"2026-11",revenue_minor:100000,expenses_minor:60000,note:"Example"}});assert.equal(r.status,201);assert.equal(r.body.status,"issuer_reported");assert.equal((await req(e,"/api/issuer/reports",{token:b.body.access_key})).body.reports.length,0);});
test("intake is stored, admin private, origin enforced",async()=>{const e=env(),data={kind:"investor",name:"Sample User",email:"sample@example.com",country:"Canada",consent:true};assert.equal((await req(e,"/api/intake",{data,origin:"https://evil.test"})).status,403);assert.equal((await req(e,"/api/intake",{data})).status,201);assert.equal((await req(e,"/api/admin/intake")).status,401);assert.equal((await req(e,"/api/admin/intake",{token:"test-admin"})).body.items.length,1);});

test("testnet config never claims live investing",async()=>{const e=env();const a=await req(e,"/api/testnet/config");assert.equal(a.body.chain_id,84532);assert.equal(a.body.market_address,null);assert.equal(a.body.real_investing,false);e.TESTNET_MARKET_ADDRESS="invalid";assert.equal((await req(e,"/api/testnet/config")).body.market_address,null);e.TESTNET_MARKET_ADDRESS="0x1234567890123456789012345678901234567890";assert.equal((await req(e,"/api/testnet/config")).body.market_address,e.TESTNET_MARKET_ADDRESS);});

test("investor care persists scoped cases and rejects PII, cross-origin, unauthorized and stale transitions",async()=>{const e=env();const path="/api/care/cases";assert.equal((await req(e,path,{data:{category:"onboarding",acknowledged:true,email:"test@example.invalid"}})).status,400);assert.equal((await req(e,path,{data:{category:"onboarding",acknowledged:true},origin:"https://wrong.test"})).status,403);const q=await req(e,path,{data:{category:"subscription",acknowledged:true}});assert.equal(q.status,201);assert.equal(q.body.state,"received");assert.equal((await req(e,path)).body.cases.length,0);assert.equal((await req(e,path,{cookie:q.cookie})).body.cases.length,1);assert.equal((await req(e,"/api/admin/care/cases")).status,401);const admin="/api/admin/care/cases/"+q.body.id;assert.equal((await req(e,admin,{token:"test-admin",data:{state:"resolved",version:1,assigned_role:"engineering",next_action:"check"}})).status,409);const up=await req(e,admin,{token:"test-admin",data:{state:"assigned",version:1,assigned_role:"finance_operations",next_action:"Check simulated settlement reference"}});assert.equal(up.status,200);assert.equal(up.body.version,2);assert.equal((await req(e,admin,{token:"test-admin",data:{state:"investigating",version:1,assigned_role:"finance_operations",next_action:"check"}})).status,409);const second=await req(e,admin,{token:"test-admin",data:{state:"investigating",version:2,assigned_role:"finance_operations",next_action:"Check preview receipt"}});assert.equal(second.status,200);const visible=await req(e,path,{cookie:q.cookie});assert.equal(visible.body.cases[0].state,"investigating");assert.equal(visible.body.cases[0].assigned_role,"finance_operations");const events=await e.DB.prepare("SELECT * FROM support_events WHERE case_id=?").bind(q.body.id).all();assert.equal(events.results.length,3);});

test("Business Passport: versioned scoped drafts, no issuer self-review, public projection only",async()=>{
 const e=env();const token="test-admin",a=await req(e,"/api/admin/issuers",{token,data:{legal_name:"Example issuer"}});
 const b=await req(e,"/api/admin/issuers",{token,data:{legal_name:"Separate issuer"}});
 const key=a.body.access_key;
 const o=await req(e,"/api/issuer/offers",{token:key,data:{name:"Example growth",sector:"Services",country:"Canada",instrument:"Proposed equity",description:"Example expansion of an operating business",target_minor:10000000,min_minor:10000}});
 assert.equal(o.status,201);const id=o.body.id,p="/api/issuer/offers/"+id+"/passport",ap="/api/admin/offers/"+id+"/passport",pub="/api/offers/"+id+"/passport";
 const item={key:"identity",level:"issuer_reported",summary:"Example issuer statement",source:"Issuer application (example)",as_of:"2026-01-01"};
 assert.equal((await req(e,p,{token:b.body.access_key,data:{items:[item]}})).status,404);
 assert.equal((await req(e,p,{token:key,data:{items:[{...item,level:"document_reviewed"}]}})).status,400);
 assert.equal((await req(e,p,{token:key,data:{items:[item,item]}})).status,400);
 assert.equal((await req(e,p,{token:key,data:{items:[{...item,as_of:"2026-02-30"}]}})).status,400);
 assert.equal((await req(e,p,{token:key,data:{items:[item]}})).body.revision,1);
 assert.equal((await req(e,pub)).status,404);
 assert.equal((await req(e,ap,{token,data:{items:[item],confirm_public_preview:true}})).status,409);
 assert.equal((await req(e,"/api/issuer/offers/"+id+"/submit",{token:key,data:{evidence:[]}})).status,200);
 assert.equal((await req(e,"/api/admin/offers/"+id+"/preview",{token,data:{confirm_public_preview:true,evidence:[]}})).status,200);
 const empty=await req(e,pub);assert.equal(empty.status,200);assert.equal(empty.body.revision,null);assert.equal(empty.body.items.length,10);assert.ok(empty.body.items.every(x=>x.level==="not_available"));
 assert.equal((await req(e,ap,{data:{items:[item],confirm_public_preview:true}})).status,401);
 assert.equal((await req(e,ap,{token,data:{items:[{...item,level:"audited"}],confirm_public_preview:true}})).status,400);
 const published=await req(e,ap,{token,data:{items:[{...item,level:"document_reviewed"}],confirm_public_preview:true}});assert.equal(published.status,201);assert.equal(published.body.revision,2);
 const view=await req(e,pub);assert.equal(view.body.revision,2);assert.equal(view.body.live_investing,false);assert.equal(view.body.items.find(x=>x.key==="identity").level,"document_reviewed");
 assert.equal((await req(e,p,{token:key,data:{items:[{...item,summary:"Unpublished edit"}]}})).body.revision,3);
 assert.equal((await req(e,pub)).body.revision,2);
 const history=await req(e,ap,{token});assert.equal(history.body.revisions.length,3);
 const demo=await req(e,"/api/sandbox/passport");assert.equal(demo.body.mode,"sandbox");assert.ok(demo.body.items.every(x=>x.level==="not_available"));
});

 test("market feedback: structured, anonymous, persisted, private admin readback",async()=>{const e=env(),data={audience:"investor",relevance:"Highly relevant — explore further",priority:"Legal rights and evidence"};assert.equal((await req(e,"/api/health")).body.feedback_ready,true);assert.equal((await req(e,"/api/feedback",{data,origin:"https://wrong.test"})).status,403);assert.equal((await req(e,"/api/feedback",{data:{...data,email:"test@example.invalid"}})).status,400);assert.equal((await req(e,"/api/feedback",{data:{...data,relevance:"arbitrary"}})).status,400);const a=await req(e,"/api/feedback",{data});assert.equal(a.status,201);assert.equal(a.body.status,"received");assert.equal((await req(e,"/api/admin/feedback")).status,401);const q=await req(e,"/api/admin/feedback",{token:"test-admin"});assert.equal(q.body.items.length,1);assert.equal(q.body.items[0].id,a.body.id);assert.equal(q.body.items[0].audience,"investor");});

test("public business evidence and exact matching are shared across agent transports",async()=>{
 const e=env(),token="test-admin",a=await req(e,"/api/admin/issuers",{token,data:{legal_name:"Fixture issuer"}});
 const draft={name:"Fixture expansion",sector:"Services",country:"Canada",instrument:"Proposed equity",description:"Fixture business expansion only",target_minor:1000000,min_minor:10000};
 const o=await req(e,"/api/issuer/offers",{token:a.body.access_key,data:draft}),id=o.body.id;
 assert.equal(o.status,201);
 const call=async(operation,args,transport)=>{
  const body=transport==="mcp"?{jsonrpc:"2.0",id:1,method:"tools/call",params:{name:operation,arguments:args}}:transport==="a2a"?{jsonrpc:"2.0",id:1,method:"message/send",params:{message:{kind:"message",role:"user",messageId:"fixture",parts:[{kind:"data",data:{operation,arguments:args}}]}}}:{operation,arguments:args};
  const response=await worker.fetch(new Request("https://rb.test/api/"+transport,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify(body)}),e);
  const x=await response.json();return transport==="mcp"?x.result?.structuredContent||x.error:transport==="a2a"?x.result?.parts[0].data||x.error:x;
 };
 assert.ok((await call("get_business_passport",{offer_id:id},"agent")).error);
 await req(e,"/api/issuer/offers/"+id+"/submit",{token:a.body.access_key,data:{evidence:[]}});
 await req(e,"/api/admin/offers/"+id+"/preview",{token,data:{confirm_public_preview:true,evidence:[]}});
 const item={key:"identity",level:"document_reviewed",summary:"Fixture",source:"Fixture document",as_of:"2026-01-01"};
 assert.equal((await req(e,"/api/admin/offers/"+id+"/passport",{token,data:{items:[item],confirm_public_preview:true}})).status,201);
 for(const transport of ["agent","mcp","a2a"]){
  const passport=await call("get_business_passport",{offer_id:id},transport);assert.equal(passport.offer_id,id);
  const coverage=await call("get_evidence_coverage",{offer_id:id},transport);assert.deepEqual(coverage.document_reviewed,["identity"]);assert.equal(coverage.missing.length,9);assert.equal(coverage.live_investing,false);
  const results=await call("filter_business_previews",{currency:"CAD",amount:"200",country:"Canada"},transport);assert.equal(results.matches.length,1);assert.equal(results.matches[0].offer_id,id);
  const none=await call("filter_business_previews",{currency:"USD",amount:"200",country:"Canada"},transport);assert.equal(none.matches.length,0);
 }
});

test("private deal rooms enforce membership, scoped identity, replay, parent ownership and closure",async()=>{
 const e=env(),admin="test-admin",A="a".repeat(40),B="b".repeat(40),C="c".repeat(40);
 const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,"0")).join("");
 e.REALBRIDGE_AGENT_PRINCIPALS_JSON=JSON.stringify(await Promise.all([[A,"issuer-agent",["deal:participate"]],[B,"investor-agent",["deal:participate"]],[C,"other-agent",["sandbox:write"]]].map(async ([token,id,scopes])=>({id,scopes,token_sha256:await hash(token),expires_at:"2099-01-01T00:00:00Z"}))));
 const issuer=await req(e,"/api/admin/issuers",{token:admin,data:{legal_name:"Fixture issuer"}});
 const draft={name:"Fixture growth",sector:"Services",country:"Canada",instrument:"Proposed equity",description:"Fixture operating business only",target_minor:1000000,min_minor:10000};
 const o=await req(e,"/api/issuer/offers",{token:issuer.body.access_key,data:draft});assert.equal(o.status,201);
 const base="/api/admin/deal-rooms";
 assert.equal((await req(e,base,{token:admin,data:{offer_id:o.body.id}})).status,404);
 await req(e,"/api/issuer/offers/"+o.body.id+"/submit",{token:issuer.body.access_key,data:{evidence:[]}});
 await req(e,"/api/admin/offers/"+o.body.id+"/preview",{token:admin,data:{confirm_public_preview:true,evidence:[]}});
 const room=await req(e,base,{token:admin,data:{offer_id:o.body.id}});assert.equal(room.status,201);
 const rid=room.body.id,entries="/api/deal-rooms/"+rid+"/entries",members=base+"/"+rid+"/members";
 assert.equal((await req(e,entries,{token:A})).status,404);
 assert.equal((await req(e,entries,{token:C})).status,401);
 for(const [principal_id,role] of [["issuer-agent","issuer"],["investor-agent","investor"]])assert.equal((await req(e,members,{token:admin,data:{principal_id,role,revoke:false}})).status,200);
 assert.equal((await req(e,"/api/deal-rooms",{token:A})).body.rooms.length,1);
 const q={request_id:"question_req_123456",kind:"question",body:"What evidence is available?"};
 const first=await req(e,entries,{token:B,data:q});assert.equal(first.status,201);
 assert.equal((await req(e,entries,{token:B,data:q})).body.id,first.body.id);
 assert.equal((await req(e,entries,{token:B,data:{...q,body:"changed"}})).status,409);
 const a=await req(e,entries,{token:A,data:{request_id:"response_req_123456",kind:"response",body:"Fixture document reference",parent_id:first.body.id}});assert.equal(a.status,201);
 const p=await req(e,entries,{token:A,data:{request_id:"proposal_req_123456",kind:"proposal",body:"Nonbinding fixture terms"}});assert.equal(p.status,201);assert.equal(p.body.binding,false);
 const withdraw={request_id:"withdraw_req_123456",kind:"withdrawal",body:"Withdraw fixture terms",parent_id:p.body.id};
 assert.equal((await req(e,entries,{token:B,data:withdraw})).status,409);
 assert.equal((await req(e,entries,{token:A,data:withdraw})).status,201);
 assert.equal((await req(e,entries,{token:B})).body.entries.length,4);
 const agent=await req(e,"/api/agent",{token:A,data:{operation:"get_deal_entries",arguments:{room_id:rid}}});assert.equal(agent.body.entries.length,4);
 const replay=await req(e,"/api/agent",{token:B,data:{operation:"append_deal_entry",arguments:{room_id:rid,...q}}});assert.equal(replay.body.id,first.body.id);
 const denied=await req(e,"/api/agent",{token:C,data:{operation:"get_deal_entries",arguments:{room_id:rid}}});assert.ok(denied.body.error);

 await req(e,members,{token:admin,data:{principal_id:"investor-agent",role:"investor",revoke:true}});
 assert.equal((await req(e,entries,{token:B})).status,404);
 await req(e,base+"/"+rid+"/close",{token:admin,data:{}});
 assert.equal((await req(e,entries,{token:A,data:{...q,request_id:"another_req_123456"}})).status,409);
 assert.equal((await req(e,entries,{token:A})).status,200);
});

test("Cloudflare professional inquiries share existing intake, preserve audience and consent, and deny unauthorized access",async()=>{const e=env(),data={audience:"funding",name:"Synthetic Inquiry",email:"SYNTHETIC@example.invalid",company:"",country:"",message:"Fixture only",source:"funding",consent:true};assert.equal((await req(e,"/api/p0-inquiry")).body.ready,true);assert.equal((await req(e,"/api/p0-inquiry",{data,origin:"https://wrong.test"})).status,403);assert.equal((await req(e,"/api/p0-inquiry",{data:{...data,consent:false}})).status,400);assert.equal((await req(e,"/api/p0-inquiry",{data:{...data,website:"bot"}})).status,400);const a=await req(e,"/api/p0-inquiry",{data});assert.equal(a.status,201);assert.equal(a.body.status,"received");assert.equal((await req(e,"/api/admin/intake")).status,401);const rows=(await req(e,"/api/admin/intake",{token:"test-admin"})).body.items;assert.equal(rows.length,1);assert.equal(rows[0].id,a.body.id);assert.equal(rows[0].kind,"partner");assert.equal(rows[0].audience,"funding");assert.equal(rows[0].source,"funding");assert.equal(rows[0].email,"synthetic@example.invalid");assert.equal(rows[0].consent_version,"p0-inquiry-v1");});
