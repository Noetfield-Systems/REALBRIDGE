import {adapter} from "../src/agent-vercel.js";
import {agentHttp} from "../src/agent-http.js";
export default async function handler(req,res){
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(","):String(v));
 const method=req.method||"GET",body=method==="POST"?(typeof req.body==="string"?req.body:JSON.stringify(req.body??null)):undefined;
 const response=await agentHttp(new Request("https://realbridge-showcase.vercel.app/api/agent",{method,headers,body}),adapter);
 for(const [k,v] of response.headers)res.setHeader(k,v);res.status(response.status).send(await response.text());
}
