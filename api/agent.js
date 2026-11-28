import {adapter} from "../src/agent-vercel.js";
import {invoke,publicTools,submitTool,receiptTool} from "../src/mcp.js";
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");res.setHeader("Content-Type","application/json");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed"});}
 if(req.headers.origin&&req.headers.origin!=="https://realbridge-showcase.vercel.app")return res.status(403).json({error:"Invalid origin"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"JSON required"});
 let x;try{x=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!x||Array.isArray(x)||JSON.stringify(x).length>16000||Object.keys(x).some(k=>!["operation","arguments"].includes(k)))throw Error();}catch{return res.status(400).json({error:"Invalid request"});}
 try{const headers=new Headers();if(req.headers.authorization)headers.set("authorization",String(req.headers.authorization));const p=await adapter.authenticate(new Request("https://realbridge-showcase.vercel.app/api/agent",{headers}));const scoped=[submitTool.name,receiptTool.name].includes(x.operation);if(scoped&&!p){res.setHeader("WWW-Authenticate",'Bearer realm="realbridge-agent"');return res.status(401).json({error:"Scoped authorization required"});}const value=await invoke(adapter,p,x.operation,x.arguments??{});return res.status(value.error?400:200).json(value);}catch{return res.status(503).json({error:"Outcome unconfirmed; reuse request_id for retries"});}
}
