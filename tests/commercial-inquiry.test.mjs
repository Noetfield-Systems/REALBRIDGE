import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {authenticateOperator,validateTransition,isReplay,commercialSummary} from "../src/commercial-inquiry.js";
const token="a".repeat(40),sha=createHash("sha256").update(token).digest("hex");
const entry={id:"operations",token_sha256:sha,scopes:["inquiry:manage"],expires_at:"2099-01-01T00:00:00Z"};
test("operator scope is distinct from ordinary agent inquiry scope",()=>{
 const auth=e=>authenticateOperator("Bearer "+token,JSON.stringify([e]));
 assert.equal(auth(entry).id,"operations");
 assert.equal(auth({...entry,scopes:["inquiry:write"]}),null);
 assert.equal(auth({...entry,expires_at:"2000-01-01T00:00:00Z"}),null);
 assert.equal(authenticateOperator("Bearer "+token,"{"),null);
 assert.equal(authenticateOperator("Bearer "+"b".repeat(40),JSON.stringify([entry])),null);
});
const input={inquiry_id:"12345678-1234-1234-1234-123456789012",request_id:"request_1234567890",expected_version:1,from_status:"new",to_status:"contacted",assigned_owner:"operator",next_action:"Follow up on consented inquiry",next_action_at:"2099-01-01T00:00:00Z",evidence_ref:"internal:contact-record"};
test("validate evidence, ownership, date, allowed transitions and unknown fields",()=>{
 const x=validateTransition(input);assert.equal(x.next_action_at,"2099-01-01T00:00:00.000Z");
 for(const patch of [{to_status:"contracted"},{expected_version:0},{assigned_owner:""},{evidence_ref:""},{next_action_at:null},{next_action_at:"tomorrow"},{paid:true},{from_status:"unknown"},{request_id:"short"}])assert.throws(()=>validateTransition({...input,...patch}));
 assert.equal(validateTransition({...input,from_status:"proposal",to_status:"contracted",next_action_at:null}).to_status,"contracted");
});
test("replay only returns identical version and payload",()=>{
 const x=validateTransition(input),row={...x,resulting_version:2};
 assert.equal(isReplay(row,x),true);
 assert.equal(isReplay({...row,evidence_ref:"different"},x),false);
 assert.equal(isReplay({...row,resulting_version:3},x),false);
});

test("commercial summary uses actual counts, preserves unknown statuses and never claims money",()=>{
 const at="2026-11-28T04:00:00.000Z";
 const empty=commercialSummary([],at);assert.equal(empty.total,0);assert.equal(empty.by_status.new,0);
 const s=commercialSummary([{status:"new",total:"4",unassigned:"3",overdue:"1"},{status:"contracted",total:"2",unassigned:"0",overdue:"0"},{status:"legacy",total:"1",unassigned:"1",overdue:"0"}],at);
 assert.equal(s.total,7);assert.equal(s.open,5);assert.equal(s.unassigned_open,4);assert.equal(s.overdue_open,1);assert.equal(s.unknown_status,1);assert.equal(s.real_investing,false);assert.equal(s.as_of,at);
 assert.throws(()=>commercialSummary([{status:"new",total:"1",unassigned:"2",overdue:"0"}],at));
});
