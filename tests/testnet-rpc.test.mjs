import test from "node:test";
import assert from "node:assert/strict";
import {TOPIC,orderInput,verifyFinalizedReceipt,rpcClient} from "../src/testnet-rpc.js";
const h=c=>"0x"+c.repeat(64),a=c=>"0x"+c.repeat(40),word=x=>x.toString(16).padStart(64,"0"),aw=x=>x.slice(2).padStart(64,"0");
const order={chain_id:84532,offer_id:"11111111-1111-1111-1111-111111111111",market:a("1"),buyer:a("2"),mock_issuer:a("3"),instrument_id:h("4"),terms_hash:h("5"),order_id:h("6"),units:"7",unit_price:"10000000"};
const tx=h("7"),block=h("8");
function fixture(){
 const log={address:order.market,topics:[TOPIC,order.instrument_id,"0x"+aw(order.buyer),order.order_id],data:order.terms_hash+word(70000000n)+word(7n)+aw(order.mock_issuer),transactionHash:tx,blockHash:block,blockNumber:"0x10",logIndex:"0x0",removed:false};
 const receipt={transactionHash:tx,status:"0x1",blockHash:block,blockNumber:"0x10",logs:[log]};
 const finalized={number:"0x20",hash:h("9")},canonical={number:"0x10",hash:block};
 const rpc=async(method,params)=>({eth_chainId:"0x14a34",eth_getTransactionReceipt:receipt,eth_getBlockByNumber:params?.[0]==="finalized"?finalized:canonical}[method]);
 return {log,receipt,finalized,canonical,rpc};
}
test("only canonical finalized matching Base Sepolia log produces testnet receipt",async()=>{
 const f=fixture(),r=await verifyFinalizedReceipt(f.rpc,order,tx);assert.equal(r.mock_amount,"70000000");assert.equal(r.units,"7");assert.equal(r.block_number,16);assert.equal(r.real_payment,false);
 for(const change of [f=>f.finalized.number="0xf",f=>f.canonical.hash=h("a"),f=>f.receipt.status="0x0",f=>f.log.address=a("a"),f=>f.log.removed=true,f=>f.log.topics[2]="0x"+aw(a("a")),f=>f.log.data=order.terms_hash+word(1n)+word(7n)+aw(order.mock_issuer),f=>f.receipt.logs.push({...f.log})]){
  const bad=fixture();change(bad);await assert.rejects(verifyFinalizedReceipt(bad.rpc,order,tx));
 }
 await assert.rejects(verifyFinalizedReceipt(async()=> "0x1",order,tx));
});
test("order registration validates canonical fields and configured contract",()=>{
 const {chain_id,market,...x}=order;assert.equal(orderInput(x,market).units,"7");
 assert.throws(()=>orderInput({...x,units:"0"},market));assert.throws(()=>orderInput({...x,mock_issuer:x.buyer},market));assert.throws(()=>orderInput({...x,market},market));assert.throws(()=>orderInput(x,"http://example.com"));
});
test("RPC transport rejects bad protocol, wrong IDs and redirects",async()=>{
 let requested;const rpc=rpcClient("https://rpc.example.test",async(url,init)=>{requested=init;const x=JSON.parse(init.body);return {ok:true,json:async()=>({jsonrpc:"2.0",id:x.id,result:"0x14a34"})};});
 assert.equal(await rpc("eth_chainId"),"0x14a34");assert.equal(requested.redirect,"error");
 assert.throws(()=>rpcClient("http://rpc.example.test"));
 const bad=rpcClient("https://rpc.example.test",async()=>({ok:true,json:async()=>({jsonrpc:"2.0",id:99,result:"0x1"})}));await assert.rejects(bad("eth_chainId"));
});
