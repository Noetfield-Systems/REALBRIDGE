import {neon} from "@neondatabase/serverless";
import {createHash,timingSafeEqual} from "node:crypto";
import {validateInquiry} from "./p0-inquiry.js";
import {SAMPLE,previewQuote} from "./core.js";
import health from "../public/preview/health.json" with {type:"json"};
import offers from "../public/preview/offers.json" with {type:"json"};
import testnet from "../public/preview/testnet.json" with {type:"json"};
const hash=x=>createHash("sha256").update(x).digest("hex");
const same=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
function authenticate(req){
 const t=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{32,256})$/)?.[1];if(!t)return null;
 const entries=JSON.parse(process.env.REALBRIDGE_AGENT_PRINCIPALS_JSON||"[]");
 const h=hash(t);return Array.isArray(entries)?entries.find(p=>/^[A-Za-z0-9_-]{1,80}$/.test(p.id)&&typeof p.email==="string"&&Array.isArray(p.scopes)&&p.scopes.includes("inquiry:write")&&Date.parse(p.expires_at)>Date.now()&&/^[a-f0-9]{64}$/.test(p.token_sha256)&&same(h,p.token_sha256))||null:null;
}
const db=()=>process.env.REALBRIDGE_INTAKE_DATABASE_URL?neon(process.env.REALBRIDGE_INTAKE_DATABASE_URL):null;
async function ready(){const sql=db();if(!sql)return false;try{await sql`SELECT id FROM p0_inquiries LIMIT 1`;return true;}catch{return false;}}
async function submit(p,a){
 if(!/^[A-Za-z0-9_-]{16,80}$/.test(a.request_id||"")||a.consent!==true||Object.keys(a).some(k=>!["request_id","audience","name","company","country","message","consent"].includes(k)))return {error:"Invalid arguments"};
 let x;try{x=validateInquiry({...a,email:p.email,source:"direct"});}catch{return {error:"Invalid inquiry"};}
 const sql=db();if(!sql)return {error:"Inquiry unavailable"};
 // Stable UUID from authenticated principal and idempotency key. Never store bearer token.
 const d=hash("realbridge:mcp:inquiry:"+p.id+":"+a.request_id);
 const id=d.slice(0,8)+"-"+d.slice(8,12)+"-4"+d.slice(13,16)+"-a"+d.slice(17,20)+"-"+d.slice(20,32);
 const rate="agent:"+hash(p.id);
 const rows=await sql`INSERT INTO p0_inquiries(id,audience,name,email,company,country,message,consent_version,source,rate_key)
 SELECT ${id},${x.audience},${x.name},${x.email},${x.company},${x.country},${x.message},${x.consentVersion},${x.source},${rate}
 WHERE (SELECT count(*) FROM p0_inquiries WHERE rate_key=${rate} AND created_at>now()-interval '1 hour')<8
 ON CONFLICT (id) DO NOTHING RETURNING id`;
 if(rows.length)return {id,status:"received",real_investing:false};
 const existing=await sql`SELECT id,audience,name,email,company,country,message,consent_version,source,rate_key FROM p0_inquiries WHERE id=${id} AND rate_key=${rate}`;
 const e=existing[0];if(!e)return {error:"Rate limit; retry later with same request_id"};
 if(e.audience!==x.audience||e.name!==x.name||e.email!==x.email||e.company!==x.company||e.country!==x.country||e.message!==x.message||e.consent_version!==x.consentVersion||e.source!==x.source)return {error:"Idempotency key already used with different input"};
 return {id,status:"received",real_investing:false,replayed:true};
}
export const adapter={authenticate,permits:(p,s)=>Array.isArray(p?.scopes)&&p.scopes.includes(s),submit,async receipt(p,a){
 if(typeof a.request_id!=="string"||!/^[A-Za-z0-9_-]{16,80}$/.test(a.request_id)||Object.keys(a).length!==1)return {error:"Invalid request_id"};
 const sql=db();if(!sql)return {error:"Inquiry unavailable"};
 const d=hash("realbridge:mcp:inquiry:"+p.id+":"+a.request_id),id=d.slice(0,8)+"-"+d.slice(8,12)+"-4"+d.slice(13,16)+"-a"+d.slice(17,20)+"-"+d.slice(20,32),rate="agent:"+hash(p.id);
 const rows=await sql`SELECT id,created_at FROM p0_inquiries WHERE id=${id} AND rate_key=${rate}`;
 return rows.length?{id:rows[0].id,status:"received",created_at:rows[0].created_at,real_investing:false}:{error:"Receipt not found"};
},async read(name,args={}){switch(name){case "get_sandbox_business":return SAMPLE;case "preview_sandbox_quote":try{return {...previewQuote(args.amount),real_payment:false,legal_rights:false,notice:"Nonbinding simulation; no order created"};}catch{return {error:"Invalid sandbox amount"};}case "get_platform_status":return {...health,inquiry_ready:await ready()};case "list_business_previews":return offers;case "get_testnet_config":return testnet;case "get_inquiry_status":return {ready:await ready(),mode:"market-inquiry",real_investing:false};}}};
