import {compareMockSettlement,uint} from "./economic-reconciliation.js";
export const TOPIC="0x9d9699e97a3a030b4a4976f93203012dff44159edf32f7df11e9214d4ceb35b9";
const hash=/^0x[0-9a-f]{64}$/i,addr=/^0x[0-9a-f]{40}$/i;
export const validHash=v=>typeof v==="string"&&hash.test(v)&&!/^0x0+$/i.test(v);
export const validAddress=v=>typeof v==="string"&&addr.test(v)&&!/^0x0+$/i.test(v);
const eq=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.toLowerCase()===b.toLowerCase();
function quantity(v){if(typeof v!=="string"||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v))throw Error("Invalid RPC quantity");const n=BigInt(v);if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error("RPC quantity out of range");return Number(n);}
function topicAddress(v){if(!/^0x0{24}[0-9a-f]{40}$/i.test(v))throw Error("Invalid address word");return "0x"+v.slice(-40).toLowerCase();}
export function rpcClient(url,fetcher=fetch){
 const u=new URL(url);if(u.protocol!=="https:"||u.username||u.password||u.hash)throw Error("Invalid configured RPC");
 let id=0;return async(method,params=[])=>{
  const n=++id,r=await fetcher(u.href,{method:"POST",redirect:"error",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:n,method,params}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("RPC unavailable");
  const data=await r.json();if(data?.jsonrpc!=="2.0"||data.id!==n||data.error||!Object.hasOwn(data,"result"))throw Error("RPC response invalid");return data.result;
 };
}
export async function verifyFinalizedReceipt(rpc,expected,txHash){
 if(expected.chain_id!==84532||!validHash(txHash)||!validAddress(expected.market))throw Error("Base Sepolia only");
 if(quantity(await rpc("eth_chainId"))!==84532)throw Error("Wrong RPC chain");
 const receipt=await rpc("eth_getTransactionReceipt",[txHash]);
 if(!receipt||!eq(receipt.transactionHash,txHash)||receipt.status!=="0x1"||!validHash(receipt.blockHash)||!Array.isArray(receipt.logs))throw Error("Successful receipt unavailable");
 const blockNumber=quantity(receipt.blockNumber);
 const finalized=await rpc("eth_getBlockByNumber",["finalized",false]);
 if(!finalized||!validHash(finalized.hash)||quantity(finalized.number)<blockNumber)throw Error("Receipt not finalized");
 const canonical=await rpc("eth_getBlockByNumber",[receipt.blockNumber,false]);
 if(!canonical||quantity(canonical.number)!==blockNumber||!eq(canonical.hash,receipt.blockHash))throw Error("Canonical block mismatch");
 const candidates=receipt.logs.filter(l=>eq(l.address,expected.market)&&Array.isArray(l.topics)&&l.topics.length===4&&eq(l.topics[0],TOPIC)&&eq(l.topics[1],expected.instrument_id)&&eq(l.topics[3],expected.order_id));
 if(candidates.length!==1)throw Error("Unique settlement log required");
 const log=candidates[0];if(log.removed===true||!eq(log.transactionHash,txHash)||!eq(log.blockHash,receipt.blockHash)||quantity(log.blockNumber)!==blockNumber||!/^0x[0-9a-f]{256}$/i.test(log.data))throw Error("Invalid log evidence");
 const word=i=>"0x"+log.data.slice(2+i*64,2+(i+1)*64);
 const event={chain_id:84532,market:log.address,instrument_id:log.topics[1],buyer:topicAddress(log.topics[2]),order_id:log.topics[3],terms_hash:word(0),mock_amount:BigInt(word(1)).toString(),units:BigInt(word(2)).toString(),mock_issuer:topicAddress(word(3)),tx_hash:txHash,log_index:quantity(log.logIndex),receipt_status:"success",removed:false,confirmations:quantity(finalized.number)-blockNumber+1};
 const check=compareMockSettlement(expected,event,{minimumConfirmations:1});
 if(check.status!=="fields_match")throw Error("Receipt fields mismatch: "+check.mismatches.join(","));
 return {tx_hash:txHash.toLowerCase(),log_index:event.log_index,block_hash:receipt.blockHash.toLowerCase(),block_number:blockNumber,mock_amount:event.mock_amount,units:event.units,mode:"testnet",verification:"configured_rpc_finalized",real_payment:false,legal_rights:false};
}
export function orderInput(x,market){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).some(k=>!["offer_id","instrument_id","terms_hash","order_id","buyer","mock_issuer","units","unit_price"].includes(k))||typeof x.offer_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x.offer_id)||!validAddress(market)||!["instrument_id","terms_hash","order_id"].every(k=>validHash(x[k]))||!["buyer","mock_issuer"].every(k=>validAddress(x[k]))||eq(x.buyer,x.mock_issuer))throw Error("Invalid order");
 const units=uint(x.units,{positive:true}),price=uint(x.unit_price,{positive:true});
 if(units>=(1n<<128n)||price>=(1n<<128n))throw Error("Instrument quantity out of range");
 return {offer_id:x.offer_id.toLowerCase(),market:market.toLowerCase(),instrument_id:x.instrument_id.toLowerCase(),terms_hash:x.terms_hash.toLowerCase(),order_id:x.order_id.toLowerCase(),buyer:x.buyer.toLowerCase(),mock_issuer:x.mock_issuer.toLowerCase(),units:units.toString(),unit_price:price.toString()};
}
