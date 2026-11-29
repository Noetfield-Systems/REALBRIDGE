import test from "node:test";import assert from "node:assert/strict";import {validateInquiry} from "../src/p0-inquiry.js";const valid={name:"Synthetic User",email:"SYNTHETIC@example.invalid",audience:"funding",consent:true,source:"funding"};test("valid private inquiry normalizes email and preserves audience",()=>{const x=validateInquiry(valid);assert.equal(x.email,"synthetic@example.invalid");assert.equal(x.audience,"funding");assert.equal(x.consentVersion,"p0-inquiry-v1");});test("reject missing consent, invalid email, unexpected audience, bot honeypot and overlong text",()=>{for(const x of [{consent:false},{email:"bad"},{audience:"bogus"},{website:"bot"},{message:"x".repeat(1201)}])assert.throws(()=>validateInquiry({...valid,...x}));});
import {submissionKey,publicInquiryId,sameInquiry} from "../src/p0-inquiry.js";
import {inquiryAttempt} from "../public/inquiry-attempt.js";
test("public retry UUID is validated and stable, independent of contact data",async()=>{
 const key=crypto.randomUUID();
 assert.equal(submissionKey({submission_id:key.toUpperCase()}),key);
 assert.throws(()=>submissionKey({submission_id:"short"}));
 assert.throws(()=>submissionKey({submission_id:null}));
 assert.equal(submissionKey({}),null);
 assert.equal(await publicInquiryId(key),await publicInquiryId(key));
 assert.notEqual(await publicInquiryId(key),key);
 assert.notEqual(await publicInquiryId(null),await publicInquiryId(null));
});
test("only exact normalized inquiry payload replays; changed consent or audience cannot",()=>{
 const x=validateInquiry(valid),row={...x,consent_version:x.consentVersion};
 assert.equal(sameInquiry(row,x),true);
 for(const patch of [{audience:"issuer"},{email:"other@example.invalid"},{source:"direct"},{consent_version:"old"},{message:"changed"}])
  assert.equal(sameInquiry({...row,...patch},x),false);
 const {message,...d1}=row;assert.equal(sameInquiry({...d1,detail:message},x),true);
});
test("client retries same submission identity after ambiguous network failure",()=>{
 const a=inquiryAttempt(),p={...valid};
 const first=a.prepare(p);
 assert.equal(a.prepare({...p}).submission_id,first.submission_id);
 assert.notEqual(a.prepare({...p,name:"Changed"}).submission_id,first.submission_id);
 a.clear();assert.notEqual(a.prepare(p).submission_id,first.submission_id);
 assert.equal(p.submission_id,undefined);
});
