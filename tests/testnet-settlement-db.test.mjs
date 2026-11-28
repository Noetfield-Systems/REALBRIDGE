import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {testnetSettlement} from "../src/testnet-settlement.js";
import {TOPIC} from "../src/testnet-rpc.js";
const h=c=>"0x"+c.repeat(64),a=c=>"0x"+c.repeat(40),word=x=>x.toString(16).padStart(64,"0"),aw=x=>x.slice(2).padStart(64,"0");
test("register, verify, persist, replay and isolate mock settlement",async()=>{
 const sqlite=new DatabaseSync(":memory:");
 try{
 sqlite.exec("CREATE TABLE offers(id TEXT PRIMARY KEY,state TEXT NOT NULL);");
 sqlite.exec(readFileSync(new URL("../migrations/0008_testnet_settlement.sql",import.meta.url),"utf8"));
 const offer="11111111-1111-1111-1111-111111111111";
 sqlite.prepare("INSERT INTO offers VALUES(?,?)").run(offer,"public_preview");
 const DB={prepare(sql){const s=sqlite.prepare(sql);let args=[];const w={bind(...v){args=v;return w;},async first(){return s.get(...args)||null;},async all(){return {results:s.all(...args)};},async run(){return s.run(...args);}};return w;}};
 const market=a("1"),buyer=a("2"),issuer=a("3"),tx=h("7"),block=h("8");
 const input={offer_id:offer,buyer,mock_issuer:issuer,instrument_id:h("4"),terms_hash:h("5"),order_id:h("6"),units:"7",unit_price:"10000000"};
 const log={address:market,topics:[TOPIC,input.instrument_id,"0x"+aw(buyer),input.order_id],data:input.terms_hash+word(70000000n)+word(7n)+aw(issuer),transactionHash:tx,blockHash:block,blockNumber:"0x10",logIndex:"0x0",removed:false};
 const rpcFactory=()=>async(method,params)=>({eth_chainId:"0x14a34",eth_getTransactionReceipt:{transactionHash:tx,status:"0x1",blockHash:block,blockNumber:"0x10",logs:[log]},eth_getBlockByNumber:params?.[0]==="finalized"?{number:"0x20",hash:h("9")}:{number:"0x10",hash:block}}[method]);
 const env={DB,ADMIN_TOKEN:"fixture-admin",TESTNET_INSTRUMENT_ADDRESS:market,BASE_SEPOLIA_RPC_URL:"https://rpc.example.test"};
 const base="/api/admin/testnet-settlement";
 const call=async(path,method="GET",payload,authorized=true)=>{const r=await testnetSettlement(new Request("https://test.invalid"+path,{method,headers:authorized?{authorization:"Bearer fixture-admin"}:{},...(payload?{body:JSON.stringify(payload)}:{})}),env,path,method,{rpcFactory});return {status:r.status,body:await r.json()};};
 assert.equal((await call(base,"GET",undefined,false)).status,401);
 const first=await call(base+"/orders","POST",input);assert.equal(first.status,201);
 const path=base+"/orders/"+first.body.order.id;
 assert.equal((await call(base+"/orders","POST",input)).body.replayed,true);
 assert.equal((await call(base+"/orders","POST",{...input,units:"8"})).status,409);
 const registered=await call(path);assert.equal(registered.body.settlement,null);
 assert.equal((await call(path,"POST",{tx_hash:h("a")})).status,422);
 const settled=await call(path,"POST",{tx_hash:tx});assert.equal(settled.status,200);assert.equal(settled.body.settlement.units,"7");assert.equal(settled.body.real_payment,false);
 assert.equal((await call(path,"POST",{tx_hash:tx})).body.replayed,true);
 assert.equal((await call(path,"POST",{tx_hash:h("a")})).status,409);
 assert.equal((await call(path)).body.settlement.tx_hash,tx);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM lab_settlements").get().n,1);
 assert.equal((await call(base)).body.orders.length,1);
 }finally{sqlite.close();}
});
