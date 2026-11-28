import test from "node:test";
import assert from "node:assert/strict";
import {compareMockSettlement,allocateProRata,uint} from "../src/economic-reconciliation.js";
const h=c=>"0x"+c.repeat(64),a=c=>"0x"+c.repeat(40);
const expected={chain_id:84532,instrument_id:h("1"),terms_hash:h("2"),order_id:h("3"),market:a("1"),buyer:a("2"),mock_issuer:a("3"),units:"7",unit_price:"10000000"};
const event={...expected,tx_hash:h("4"),log_index:0,mock_amount:"70000000",receipt_status:"success",removed:false,confirmations:12};
test("testnet event comparison never claims independent verification",()=>{
 const r=compareMockSettlement(expected,event);assert.equal(r.status,"fields_match");assert.equal(r.independently_verified,false);assert.equal(r.real_payment,false);
 for(const [k,v] of Object.entries({terms_hash:h("5"),mock_amount:"1",units:"8",buyer:a("4"),chain_id:1,confirmations:2,removed:true,receipt_status:"reverted",log_index:-1}))assert.equal(compareMockSettlement(expected,{...event,[k]:v}).status,"mismatch",k);
 assert.throws(()=>compareMockSettlement({...expected,chain_id:1},event));
 assert.throws(()=>uint("1.2"));assert.throws(()=>uint("01"));assert.throws(()=>uint((1n<<256n).toString()));
});
test("allocation preserves exact minor units, deterministic ties, no duplicate holder",()=>{
 const positions=[{holder_id:"c",units:"1"},{holder_id:"a",units:"1"},{holder_id:"b",units:"1"}];
 const result=allocateProRata({pool_minor:"10",positions});assert.deepEqual(result.allocations.map(x=>[x.holder_id,x.amount_minor]),[["a","4"],["b","3"],["c","3"]]);assert.equal(result.payment_executed,false);
 assert.deepEqual(allocateProRata({pool_minor:"10",positions:[...positions].reverse()}),result);
 const big=allocateProRata({pool_minor:"999999999999999999999999",positions:[{holder_id:"a",units:"99999999999999"},{holder_id:"b",units:"7"}]});assert.equal(big.allocations.reduce((s,x)=>s+BigInt(x.amount_minor),0n),999999999999999999999999n);
 assert.throws(()=>allocateProRata({pool_minor:"1",positions:[positions[0],positions[0]]}));
 assert.throws(()=>allocateProRata({pool_minor:"1",positions:[{holder_id:"x",units:"0"}]}));
});
