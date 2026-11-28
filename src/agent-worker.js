import {sandbox,platform} from "./platform.js";
import {passport} from "./passport.js";
import {dealRoom} from "./deal-room.js";
import {previewQuote} from "./core.js";
import {evidenceCoverage,matchPreviews} from "./evidence-matching.js";
const hex=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
const equal=(a,b)=>{if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;};
export async function authenticateWorker(req,env){
 const token=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{32,256})$/)?.[1];if(!token)return null;
 let entries;try{entries=JSON.parse(env.REALBRIDGE_AGENT_PRINCIPALS_JSON||"[]");}catch{return null;}
 if(!Array.isArray(entries))return null;
 const digest=await hex(token);
 return entries.find(p=>p&&/^[A-Za-z0-9_-]{1,80}$/.test(p.id)&&Array.isArray(p.scopes)&&p.scopes.every(s=>typeof s==="string")&&Date.parse(p.expires_at)>Date.now()&&/^[a-f0-9]{64}$/.test(p.token_sha256)&&equal(digest,p.token_sha256))||null;
}
export const permits=(principal,scope)=>Array.isArray(principal?.scopes)&&principal.scopes.includes(scope);
export async function sandboxIdentity(principal,requestId){
 const digest=await hex("realbridge:agent:sandbox:"+principal.id);
 if(!requestId)return {digest};
 const d=await hex("realbridge:agent:quote:"+principal.id+":"+requestId);
 return {digest,quoteId:d.slice(0,8)+"-"+d.slice(8,12)+"-4"+d.slice(13,16)+"-a"+d.slice(17,20)+"-"+d.slice(20,32)};
}
export function workerAdapter(worker,env,origin){
 const fetchRead=async path=>{const r=await worker.fetch(new Request(new URL(path,origin)),env);const data=await r.json();return r.ok?data:{error:data.error||"Service unavailable"};};
 return {
  authenticate:req=>authenticateWorker(req,env),permits,
  async issuer(p,name,args){
   if(!permits(p,"issuer:manage")||typeof p.issuer_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(p.issuer_id))return {error:"Issuer delegation required"};
   const {offer_id,request_id,...input}=args;
   const routes={list_issuer_offers:["GET","/api/issuer/offers"],create_issuer_offer_draft:["POST","/api/issuer/offers",input],submit_issuer_offer_review:["POST","/api/issuer/offers/"+offer_id+"/submit",input],list_issuer_passport_revisions:["GET","/api/issuer/offers/"+offer_id+"/passport"],save_issuer_passport_draft:["POST","/api/issuer/offers/"+offer_id+"/passport",input],list_issuer_reports:["GET","/api/issuer/reports"],submit_issuer_monthly_report:["POST","/api/issuer/offers/"+offer_id+"/report",input]};
   const route=routes[name];if(!route)return {error:"Unknown issuer operation"};
   const [method,path,body]=route;
   let recordId;
   if(request_id){const d=await hex("realbridge:issuer:"+name+":"+String(offer_id||"")+":"+p.issuer_id+":"+p.id+":"+request_id);recordId=d.slice(0,8)+"-"+d.slice(8,12)+"-4"+d.slice(13,16)+"-a"+d.slice(17,20)+"-"+d.slice(20,32);}
   const req=new Request(new URL(path,origin),{method,...(body?{body:JSON.stringify(body),headers:{"content-type":"application/json"}}:{})});
   const handler=path.endsWith("/passport")?passport:platform;
   const result=await handler(req,env,path,method,{issuerId:p.issuer_id,recordId});
   return result?await result.json():{error:"Issuer operation unavailable"};
  },
  async deals(p,name,args){
   if(!permits(p,"deal:participate"))return {error:"Scoped authorization required"};
   const list=name==="list_deal_rooms",write=name==="append_deal_entry";
   const path=list?"/api/deal-rooms":"/api/deal-rooms/"+args.room_id+"/entries";
   const method=write?"POST":"GET";
   const {room_id,...entry}=args;
   const req=new Request(new URL(path,origin),{method,...(write?{headers:{"content-type":"application/json"},body:JSON.stringify(entry)}:{})});
   const result=await dealRoom(req,env,path,method,p);
   return result?await result.json():{error:"Operation unavailable"};
  },
  async offer(a){return fetchRead("/api/offers/"+a.offer_id);},
  async evidence(name,args){
   if(name==="filter_business_previews"){const data=await fetchRead("/api/offers");if(data.error)return data;try{return matchPreviews(data,args);}catch{return {error:"Invalid preview criteria or catalog"};}}
   const data=await fetchRead("/api/offers/"+args.offer_id+"/passport");if(data.error)return data;
   if(name==="get_business_passport")return data;
   if(name==="get_evidence_coverage"){try{return evidenceCoverage(data);}catch{return {error:"Evidence unavailable"};}}
   return {error:"Unknown evidence operation"};
  },
  async read(name,args={}){
   if(name==="preview_sandbox_quote"){try{return {...previewQuote(args.amount),real_payment:false,legal_rights:false,notice:"Nonbinding simulation; no order created"};}catch{return {error:"Invalid sandbox amount"};}}
   const paths={get_sandbox_business:"/api/sandbox",get_platform_status:"/api/health",list_business_previews:"/api/offers",get_testnet_config:"/api/testnet/config",get_inquiry_status:"/api/health"};
   if(!paths[name])return {error:"Unknown read operation"};
   const data=await fetchRead(paths[name]);if(data.error)return data;
   return name==="get_inquiry_status"?{ready:data.intake_ready===true,mode:"preview",real_investing:false}:data;
  },
  async sandbox(principal,name,args){
   if(!permits(principal,"sandbox:write"))return {error:"Scoped authorization required"};
   if(!env.DB)return {error:"Sandbox database unavailable"};
   const identity=await sandboxIdentity(principal,name==="create_sandbox_quote"?args.request_id:null);
   const paths={create_sandbox_quote:["POST","/api/sandbox/quotes",{amount:args.amount}],get_sandbox_quote:["GET","/api/sandbox/quotes/"+args.quote_id],acknowledge_sandbox_quote:["POST","/api/sandbox/quotes/"+args.quote_id+"/acknowledge",{acknowledged:args.acknowledged}],simulate_sandbox_checkout:["POST","/api/sandbox/quotes/"+args.quote_id+"/simulate",{}],cancel_sandbox_quote:["POST","/api/sandbox/quotes/"+args.quote_id+"/cancel",{}],get_sandbox_portfolio:["GET","/api/sandbox/portfolio"]};
   const route=paths[name];if(!route)return {error:"Unknown sandbox operation"};
   const [method,path,body]=route;
   const req=new Request(new URL(path,origin),{method,...(body?{body:JSON.stringify(body),headers:{"content-type":"application/json"}}:{})});
   try{const r=await sandbox(req,env.DB,path,method,identity);return r?await r.json():{error:"Operation unavailable"};}catch{return {error:"Sandbox outcome unconfirmed; retry with same request_id or quote_id"};}
  }
 };
}
