import test from "node:test";import assert from "node:assert/strict";import {validateIntake,previewQuote,demoTransition} from "../src/core.js";
const input={kind:"issuer",name:"Sample Owner",email:"owner@example.com",country:"Canada",consent:true};
test("valid intake and consent version",()=>assert.equal(validateIntake(input).consent_version,"preview-v1"));
test("reject no consent and invalid role",()=>{assert.throws(()=>validateIntake({...input,consent:false}));assert.throws(()=>validateIntake({...input,kind:"admin"}));});
test("reject oversized and invalid email",()=>{assert.throws(()=>validateIntake({...input,detail:"x".repeat(2001)}));assert.throws(()=>validateIntake({...input,email:"no"}));});
test("integer money, precision, bounds",()=>{assert.equal(previewQuote("100.01").amount_minor,10001);for(const x of ["99","100.001","250001","1e3","-100"])assert.throws(()=>previewQuote(x));});
test("simulation transitions cannot represent real allocation",()=>{const q={...previewQuote("100",0),state:"quoted"};const a=demoTransition(q,"acknowledge",1);const r=demoTransition(a,"simulate",2);assert.equal(r.legal_rights,false);assert.equal(r.real_payment,false);assert.match(r.receipt,/^SIM-/);assert.throws(()=>demoTransition(q,"simulate",1));assert.throws(()=>demoTransition(a,"simulate",300001));});
test("reject live mode and expired quote",()=>{assert.throws(()=>demoTransition({mode:"live",state:"quoted"},"acknowledge"));assert.throws(()=>demoTransition({...previewQuote("100",0),state:"quoted"},"acknowledge",300000));});
