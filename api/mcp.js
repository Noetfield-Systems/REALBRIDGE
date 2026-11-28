import {mcp} from "../src/mcp.js";
import {adapter} from "../src/agent-vercel.js";
export default async function handler(req,res){
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(","):String(v));
 const method=req.method||"GET";const host=req.headers.host||"realbridge-showcase.vercel.app";
 const body=method==="POST"?(typeof req.body==="string"?req.body:JSON.stringify(req.body??null)):undefined;
 const r=await mcp(new Request("https://"+host+"/api/mcp",{method,headers,body}),adapter);
 for(const [k,v] of r.headers)res.setHeader(k,v);res.status(r.status).send(await r.text());
}
