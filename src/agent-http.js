import {invoke,availableTools,allTools} from "./mcp.js";
const json=(x,status=200,headers={})=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json","cache-control":"no-store",...headers}});
export async function agentHttp(req,adapter){
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return json({error:"Origin not permitted"},403);
 let p;try{p=await adapter.authenticate?.(req)||null;}catch{return json({error:"Authentication unavailable"},503);}
 if(req.method==="GET")return json({tools:availableTools(adapter,p)});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,{allow:"GET, POST"});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type")||""))return json({error:"JSON required"},415);
 let x;try{const raw=await req.text();if(raw.length>16000)return json({error:"Request too large"},413);x=JSON.parse(raw);if(!x||Array.isArray(x)||typeof x.operation!=="string"||Object.keys(x).some(k=>!["operation","arguments"].includes(k)))throw Error();}catch{return json({error:"Invalid request"},400);}
 if(!allTools.some(t=>t.name===x.operation))return json({error:"Unknown operation"},400);
 if(!availableTools(adapter,p).some(t=>t.name===x.operation))return json({error:"Operation unavailable or scoped authorization required"},p?403:401,p?{}:{"www-authenticate":'Bearer realm="realbridge-agent"'});
 try{const value=await invoke(adapter,p,x.operation,x.arguments??{});return json(value,value.error?400:200);}catch{return json({error:"Outcome unconfirmed; reuse original request_id for writes"},503);}
}
