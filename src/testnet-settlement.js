import {orderInput,validHash,validAddress,rpcClient,verifyFinalizedReceipt} from "./testnet-rpc.js";
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
const error=(message,status=400)=>json({error:message},status);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const flags={mode:"testnet",real_payment:false,legal_rights:false};
async function body(req){const text=await req.text();if(text.length>5000)throw Error("Invalid payload");const x=JSON.parse(text);if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid payload");return x;}
export async function testnetSettlement(req,env,path,method,{rpcFactory=rpcClient}={}){
 const base="/api/admin/testnet-settlement";
 if(path!==base&&!path.startsWith(base+"/"))return null;
 if(!env.ADMIN_TOKEN||req.headers.get("authorization")!=="Bearer "+env.ADMIN_TOKEN)return error("Unauthorized",401);
 if(!env.DB||!validAddress(env.TESTNET_INSTRUMENT_ADDRESS)||!env.BASE_SEPOLIA_RPC_URL)return error("Testnet settlement not configured",503);
 const db=env.DB,market=env.TESTNET_INSTRUMENT_ADDRESS.toLowerCase();
 try{
 if(path===base&&method==="GET"){
  const {results}=await db.prepare("SELECT o.id,o.offer_id,o.instrument_id,o.buyer,o.units,o.unit_price,o.created_at,s.tx_hash,s.log_index,s.block_number,s.verified_at FROM lab_orders o LEFT JOIN lab_settlements s ON s.order_ref=o.id WHERE o.market=? ORDER BY o.created_at DESC LIMIT 100").bind(market).all();return json({orders:results,...flags});
 }
 if(path===base+"/orders"&&method==="POST"){
  let x;try{x=orderInput(await body(req),market);}catch{return error("Invalid order");}
  const prior=()=>db.prepare("SELECT * FROM lab_orders WHERE market=? AND buyer=? AND order_id=?").bind(market,x.buyer,x.order_id).first();
  const compare=row=>Object.keys(x).every(k=>row[k]===x[k]);
  let old=await prior();if(old)return compare(old)?json({order:old,replayed:true,...flags}):error("Order key conflict",409);
  const id=crypto.randomUUID(),t=new Date().toISOString();
  await db.prepare("INSERT INTO lab_orders(id,offer_id,market,instrument_id,terms_hash,order_id,buyer,mock_issuer,units,unit_price,created_at) SELECT ?,id,?,?,?,?,?,?,?,?,? FROM offers WHERE id=? AND state='public_preview' ON CONFLICT(market,buyer,order_id) DO NOTHING").bind(id,market,x.instrument_id,x.terms_hash,x.order_id,x.buyer,x.mock_issuer,x.units,x.unit_price,t,x.offer_id).run();
  old=await prior();if(!old)return error("Published preview required",404);
  return compare(old)?json({order:old,replayed:old.id!==id,...flags},old.id===id?201:200):error("Order key conflict",409);
 }
 const m=path.match(/^\/api\/admin\/testnet-settlement\/orders\/([0-9a-f-]{36})$/);
 if(!m||!uuid.test(m[1]))return error("Not found",404);
 const order=await db.prepare("SELECT * FROM lab_orders WHERE id=? AND market=?").bind(m[1],market).first();if(!order)return error("Order not found",404);
 const stored=()=>db.prepare("SELECT * FROM lab_settlements WHERE order_ref=?").bind(order.id).first();
 if(method==="GET")return json({order,settlement:await stored(),...flags});
 if(method!=="POST")return error("Method not allowed",405);
 let tx;try{const x=await body(req);if(Object.keys(x).length!==1||!validHash(x.tx_hash))throw Error();tx=x.tx_hash.toLowerCase();}catch{return error("Invalid transaction hash");}
 let previous=await stored();if(previous)return previous.tx_hash===tx?json({settlement:previous,replayed:true,...flags}):error("Order already reconciled",409);
 let evidence;try{evidence=await verifyFinalizedReceipt(rpcFactory(env.BASE_SEPOLIA_RPC_URL),{...order,chain_id:84532},tx);}catch{return error("Finalized matching receipt not confirmed",422);}
 await db.prepare("INSERT INTO lab_settlements(order_ref,tx_hash,log_index,block_hash,block_number,mock_amount,units,verified_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING").bind(order.id,evidence.tx_hash,evidence.log_index,evidence.block_hash,evidence.block_number,evidence.mock_amount,evidence.units,new Date().toISOString()).run();
 previous=await stored();if(!previous||previous.tx_hash!==tx||previous.log_index!==evidence.log_index)return error("Order or receipt already assigned",409);
 return json({settlement:previous,verification:"configured_rpc_finalized",...flags});
 }catch{return error("Settlement operation unavailable",503);}
}
