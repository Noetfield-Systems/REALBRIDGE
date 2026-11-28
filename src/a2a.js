import {invoke,allTools} from "./mcp.js";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
export function agentCard(origin,runtime="vercel"){
 const card={protocolVersion:"0.3.0",name:"REALBRIDGE Research & Introduction Agent",description:"Business preview discovery, nonbinding sandbox analysis and authorized commercial introductions. No live offering.",url:origin+"/api/a2a",preferredTransport:"JSONRPC",version:"1.0.0",capabilities:{streaming:false,pushNotifications:false,stateTransitionHistory:false},defaultInputModes:["application/json"],defaultOutputModes:["application/json"],skills:[{id:"business-discovery",name:"Business discovery",description:"Retrieve public business previews, readiness and fictional sandbox information.",tags:["RWA","research"],examples:["list_business_previews"],inputModes:["application/json"],outputModes:["application/json"]},{id:"professional-introduction",name:"Professional introduction",description:"Authenticated principal may submit and reconcile a consented enquiry; not a financial transaction.",tags:["partnership","inquiry"],inputModes:["application/json"],outputModes:["application/json"]}],securitySchemes:{agentBearer:{type:"http",scheme:"bearer"}},supportsAuthenticatedExtendedCard:false};
 if(runtime==="worker"){card.skills=[card.skills[0],{id:"sandbox-lifecycle",name:"Sandbox checkout",description:"Scoped fictional quotes, acknowledgment, simulated checkout and portfolio. No funds or legal rights.",tags:["sandbox","simulation"],inputModes:["application/json"],outputModes:["application/json"]}];}
 return card;
}
export async function a2a(req,adapter){
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return json({error:"Origin not permitted"},403);
 if(req.method!=="POST")return new Response(null,{status:405,headers:{allow:"POST"}});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type")||""))return json({error:"JSON required"},415);
 let x;try{const raw=await req.text();if(raw.length>16000)return json({error:"Request too large"},413);x=JSON.parse(raw);}catch{return json({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}},400);}
 const err=(code,message)=>json({jsonrpc:"2.0",id:x?.id??null,error:{code,message}});
 if(!x||Array.isArray(x)||x.jsonrpc!=="2.0"||!["string","number"].includes(typeof x.id))return err(-32600,"Invalid request");
 if(x.method!=="message/send")return err(-32601,"Only synchronous message/send is implemented; no background tasks");
 const m=x.params?.message;
 if(m?.kind!=="message"||m.role!=="user"||typeof m.messageId!=="string"||!Array.isArray(m.parts)||m.parts.length!==1||m.parts[0].kind!=="data")return err(-32602,"Expected one structured data part");
 if(m.taskId||m.contextId)return err(-32602,"Independent synchronous messages only");
 const d=m.parts[0].data;
 if(!d||typeof d!=="object"||Array.isArray(d)||typeof d.operation!=="string"||Object.keys(d).some(k=>!["operation","arguments"].includes(k)))return err(-32602,"Expected operation and arguments");
 if(!allTools.some(t=>t.name===d.operation))return err(-32602,"Unknown operation");
 let value;try{const p=await adapter.authenticate?.(req)||null;value=await invoke(adapter,p,d.operation,d.arguments??{});}catch{value={error:"Outcome unconfirmed; retry with the original request_id for writes"};}
 return json({jsonrpc:"2.0",id:x.id,result:{kind:"message",role:"agent",messageId:crypto.randomUUID(),parts:[{kind:"data",data:value}]}});
}
