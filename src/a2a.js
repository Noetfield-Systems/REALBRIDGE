import {invoke,allTools} from "./mcp.js";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
export function agentCard(origin,runtime="vercel"){
 const card={protocolVersion:"0.3.0",name:"REALBRIDGE Research & Introduction Agent",description:"Business preview discovery, nonbinding sandbox analysis and authorized commercial introductions. No live offering.",url:origin+"/api/a2a",preferredTransport:"JSONRPC",version:"1.0.0",capabilities:{streaming:false,pushNotifications:false,stateTransitionHistory:false},defaultInputModes:["application/json"],defaultOutputModes:["application/json"],skills:[{id:"business-discovery",name:"Business discovery",description:"Retrieve public business previews, readiness and fictional sandbox information.",tags:["RWA","research"],examples:["list_business_previews"],inputModes:["application/json"],outputModes:["application/json"]},{id:"professional-introduction",name:"Professional introduction",description:"Authenticated principal may submit and reconcile a consented enquiry; not a financial transaction.",tags:["partnership","inquiry"],inputModes:["application/json"],outputModes:["application/json"]}],securitySchemes:{agentBearer:{type:"http",scheme:"bearer"}},supportsAuthenticatedExtendedCard:false};
 if(runtime==="worker"){card.description="Business preview discovery and scoped sandbox delegation. No live offering.";card.skills=[card.skills[0],{id:"sandbox-lifecycle",name:"Sandbox checkout delegation",description:"Scoped fictional quotes, acknowledgement, simulated checkout, cancellation and persistent task status. No funds or legal rights.",tags:["sandbox","simulation"],examples:["delegate_sandbox_checkout"],inputModes:["application/json"],outputModes:["application/json"]}];}
 return card;
}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function quoteTask(q){
 const state={quoted:"input-required",acknowledged:"input-required",simulated:"completed",cancelled:"canceled",expired:"failed"}[q.state]||"unknown";
 return {kind:"task",id:q.id,contextId:q.id,status:{state,message:{kind:"message",messageId:crypto.randomUUID(),role:"agent",taskId:q.id,contextId:q.id,parts:[{kind:"data",data:{next_operation:q.state==="quoted"?"acknowledge_sandbox_quote":q.state==="acknowledged"?"simulate_sandbox_checkout":null,mode:"sandbox",real_payment:false,legal_rights:false}}]}},artifacts:[{artifactId:q.id,name:"Sandbox quote status",parts:[{kind:"data",data:q}]}]};
}
export async function a2a(req,adapter){
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return json({error:"Origin not permitted"},403);
 if(req.method!=="POST")return new Response(null,{status:405,headers:{allow:"POST"}});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type")||""))return json({error:"JSON required"},415);
 let x;try{const raw=await req.text();if(raw.length>16000)return json({error:"Request too large"},413);x=JSON.parse(raw);}catch{return json({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}},400);}
 const err=(code,message)=>json({jsonrpc:"2.0",id:x?.id??null,error:{code,message}});
 if(!x||Array.isArray(x)||x.jsonrpc!=="2.0"||!["string","number"].includes(typeof x.id))return err(-32600,"Invalid request");
 let principal;try{principal=await adapter.authenticate?.(req)||null;}catch{return err(-32603,"Authentication unavailable");}
 const taskAccess=()=>Boolean(principal&&adapter.sandbox&&adapter.permits?.(principal,"sandbox:write")===true);
 const ok=value=>json({jsonrpc:"2.0",id:x.id,result:value});
 const readTask=async id=>invoke(adapter,principal,"get_sandbox_quote",{quote_id:id});
 if(x.method==="tasks/get"||x.method==="tasks/cancel"){
  if(!adapter.sandbox)return err(-32601,"Persistent sandbox delegation unavailable on this runtime");
  if(!taskAccess())return err(-32001,"Task not found");
  const id=x.params?.id;if(typeof id!=="string"||!uuid.test(id))return err(-32602,"Invalid task ID");
  try{const before=await readTask(id);if(before.error)return err(-32001,"Task not found");
   if(x.method==="tasks/get")return ok(quoteTask(before));
   if(before.state==="simulated"||before.state==="expired")return err(-32002,"Task cannot be canceled");
   const q=await invoke(adapter,principal,"cancel_sandbox_quote",{quote_id:id});return q.error?err(-32002,"Task cannot be canceled"):ok(quoteTask(q));
  }catch{return err(-32603,"Task outcome unconfirmed");}
 }
 if(x.method!=="message/send")return err(-32601,"Method not implemented");
 const m=x.params?.message;
 if(m?.kind!=="message"||m.role!=="user"||typeof m.messageId!=="string"||!Array.isArray(m.parts)||m.parts.length!==1||m.parts[0].kind!=="data")return err(-32602,"Expected one structured data part");
 const d=m.parts[0].data;
 if(!d||typeof d!=="object"||Array.isArray(d)||typeof d.operation!=="string"||Object.keys(d).some(k=>!["operation","arguments"].includes(k)))return err(-32602,"Expected operation and arguments");
 const args=d.arguments??{};
 if(d.operation==="delegate_sandbox_checkout"||m.taskId||m.contextId){
  if(!adapter.sandbox)return err(-32601,"Persistent sandbox delegation unavailable on this runtime");
  if(!taskAccess())return err(-32001,"Task not found or scope required");
  try{
   if(d.operation==="delegate_sandbox_checkout"){
    if(m.taskId||m.contextId)return err(-32602,"New delegation must not specify task or context");
    const q=await invoke(adapter,principal,"create_sandbox_quote",args);return q.error?err(-32602,q.error):ok(quoteTask(q));
   }
   const id=m.taskId;
   if(typeof id!=="string"||!uuid.test(id)||m.contextId&&m.contextId!==id||args.quote_id!==id||!["acknowledge_sandbox_quote","simulate_sandbox_checkout"].includes(d.operation))return err(-32602,"Invalid task continuation");
   const before=await readTask(id);if(before.error)return err(-32001,"Task not found");
   const updated=await invoke(adapter,principal,d.operation,args);if(updated.error)return err(-32602,updated.error);
   const q=await readTask(id);return q.error?err(-32603,"Outcome unconfirmed; query task status"):ok(quoteTask(q));
  }catch{return err(-32603,"Outcome unconfirmed; reuse original request ID or query task status");}
 }
 if(!allTools.some(t=>t.name===d.operation))return err(-32602,"Unknown operation");
 let value;try{value=await invoke(adapter,principal,d.operation,args);}catch{value={error:"Outcome unconfirmed; retry with the original request_id for writes"};}
 return ok({kind:"message",role:"agent",messageId:crypto.randomUUID(),parts:[{kind:"data",data:value}]});
}
