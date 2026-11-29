import {neon} from "@neondatabase/serverless";import {createHmac} from "node:crypto";import {validateInquiry,submissionKey,publicInquiryId,sameInquiry} from "../src/p0-inquiry.js";
export async function p0Inquiry(req,res,runtime){res.setHeader("Cache-Control","no-store");res.setHeader("Content-Type","application/json");const db=runtime.REALBRIDGE_INTAKE_DATABASE_URL;if(!db)return res.status(503).json({ready:false,error:"Inquiry service unavailable"});const sql=neon(db);
if(req.method==="GET"){try{await sql`SELECT id FROM p0_inquiries LIMIT 1`;return res.status(200).json({ready:true,mode:"market-inquiry",real_investing:false});}catch{return res.status(503).json({ready:false});}}
if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"Method not allowed"});}
const host=req.headers.host;if(req.headers.origin!=="https://"+host)return res.status(403).json({error:"Invalid origin"});
if(!String(req.headers["content-type"]||"").startsWith("application/json")||Number(req.headers["content-length"]||0)>10000)return res.status(400).json({error:"Invalid request"});
let x,submission;try{const raw=typeof req.body==="string"?JSON.parse(req.body):req.body;if(JSON.stringify(raw||{}).length>10000)throw Error();x=validateInquiry(raw);submission=submissionKey(raw);}catch{return res.status(400).json({error:"Invalid inquiry"});}
try{
 const ip=String(req.headers["x-vercel-forwarded-for"]||req.headers["x-forwarded-for"]||"unknown").split(",")[0].trim();
 const key=createHmac("sha256",db).update(ip).digest("hex"),id=await publicInquiryId(submission);
 const previous=()=>sql`SELECT audience,name,email,company,country,message,source,consent_version FROM p0_inquiries WHERE id=${id}`;
 const reply=(row)=>sameInquiry(row,x)?res.status(201).json({id,status:"received",replayed:true}):res.status(409).json({error:"Submission identity conflict"});
 if(submission){const old=await previous();if(old.length)return reply(old[0]);}
 const rows=await sql`INSERT INTO p0_inquiries(id,audience,name,email,company,country,message,consent_version,source,rate_key) SELECT ${id},${x.audience},${x.name},${x.email},${x.company},${x.country},${x.message},${x.consentVersion},${x.source},${key} WHERE (SELECT count(*) FROM p0_inquiries WHERE rate_key=${key} AND created_at>now()-interval '1 hour')<8 ON CONFLICT(id) DO NOTHING RETURNING id`;
 if(rows.length)return res.status(201).json({id:rows[0].id,status:"received",replayed:false});
 if(submission){const old=await previous();if(old.length)return reply(old[0]);}
 return res.status(429).json({error:"Please retry later"});
}catch{return res.status(503).json({error:"Inquiry service temporarily unavailable"});}}

export default function handler(req,res){return p0Inquiry(req,res,process.env);}
