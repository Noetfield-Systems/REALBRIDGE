import {neon} from "@neondatabase/serverless";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {joinInput,questInput,catalog,publicMember,roles} from "../src/community.js";
import {authenticateOperator} from "../src/commercial-inquiry.js";
const hash=x=>createHash("sha256").update(x).digest("hex");
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 const send=(s,x)=>res.status(s).json(x), action=req.query?.action||"catalog";
 if(req.method==="GET"&&action==="catalog")return send(200,{roles,quests:catalog(),token_entitlement:false});
 const db=process.env.REALBRIDGE_INTAKE_DATABASE_URL;if(!db)return send(503,{error:"Community storage unavailable"});
 const sql=neon(db);const token=String(req.headers.authorization||"").match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 const member=async()=>token?(await sql`SELECT m.id,m.role,m.referral_code,m.verified,COALESCE((SELECT sum(points) FROM rb_community_events WHERE member_id=m.id),0) AS points FROM rb_community_members m WHERE token_hash=${hash(token)}`)[0]:null;
 try{
 if(req.method==="GET"&&action==="health"){await sql`SELECT id FROM rb_community_members LIMIT 1`;return send(200,{ready:true,token_entitlement:false});}
 if(req.method==="GET"&&action==="me"){const m=await member();if(!m)return send(401,{error:"Session required"});const events=await sql`SELECT event_key,points,created_at FROM rb_community_events WHERE member_id=${m.id} ORDER BY created_at DESC LIMIT 100`;return send(200,{member:publicMember(m),events});}
 if(action==="review"||action==="queue"){
 const op=authenticateOperator(req.headers.authorization,process.env.REALBRIDGE_AGENT_PRINCIPALS_JSON);if(!op||!op.scopes?.includes("community:review"))return send(401,{error:"Community reviewer required"});
 if(req.method==="GET"&&action==="queue"){const items=await sql`SELECT id,name,email,role,region,detail,verified,created_at FROM rb_community_members ORDER BY created_at DESC LIMIT 100`;return send(200,{items});}
 if(req.method!=="POST"||action!=="review")return send(405,{error:"Method not allowed"});
 const x=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!/^[a-f0-9-]{36}$/i.test(x?.id||"")||typeof x.evidence_ref!=="string"||x.evidence_ref.trim().length<8||x.evidence_ref.length>500)return send(400,{error:"Evidence required"});
 const rows=await sql`WITH reviewed AS (UPDATE rb_community_members SET verified=true WHERE id=${x.id}::uuid AND NOT verified RETURNING id,referred_by), receipt AS (INSERT INTO rb_community_reviews(member_id,actor_id,evidence_ref) SELECT id,${op.id},${x.evidence_ref} FROM reviewed RETURNING member_id), award AS (INSERT INTO rb_community_events(member_id,event_key,points) SELECT referred_by,'referral:'||id::text,100 FROM reviewed WHERE referred_by IS NOT NULL ON CONFLICT DO NOTHING RETURNING member_id) SELECT member_id FROM receipt`;
 return send(200,{status:rows.length?"verified":"unchanged"});}
 if(req.method!=="POST")return send(405,{error:"Method not allowed"});
 if(req.headers.origin!=="https://"+req.headers.host)return send(403,{error:"Invalid origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return send(415,{error:"JSON required"});
 let x;try{x=typeof req.body==="string"?JSON.parse(req.body):req.body;if(JSON.stringify(x||{}).length>5000)throw Error();}catch{return send(400,{error:"Invalid request"});}
 if(action==="join"){
 let v;try{v=joinInput(x);}catch{return send(400,{error:"Check your form and consent"});}
 const secret=randomBytes(32).toString("hex"),id=randomUUID(),code=randomBytes(8).toString("hex");
 const rate=hash(String(req.headers["x-vercel-forwarded-for"]||req.headers["x-forwarded-for"]||"unknown").split(",")[0].trim());
 const rows=await sql`WITH inserted AS (INSERT INTO rb_community_members(id,email,name,role,region,detail,consent_version,token_hash,referral_code,referred_by,rate_key)
 SELECT ${id},${v.email},${v.name},${v.role},${v.region},${v.detail},${v.consent_version},${hash(secret)},${code},(SELECT id FROM rb_community_members WHERE referral_code=${v.ref}),${rate}
 WHERE (SELECT count(*) FROM rb_community_members WHERE rate_key=${rate} AND created_at>now()-interval '1 hour')<8
 ON CONFLICT(email) DO NOTHING RETURNING id,role,referral_code,verified), awarded AS (INSERT INTO rb_community_events(member_id,event_key,points) SELECT id,'genesis',100 FROM inserted RETURNING member_id) SELECT *,100 AS points FROM inserted`;
 if(!rows.length)return send(409,{error:"Registration not created. If registered, use your saved access key; otherwise retry later."});
 return send(201,{member:publicMember(rows[0]),access_key:secret});}
 if(action==="quest"){const m=await member();if(!m)return send(401,{error:"Session required"});let q;try{q=questInput(x);}catch{return send(400,{error:"Try again"});}
 const rows=await sql`INSERT INTO rb_community_events(member_id,event_key,points) VALUES(${m.id},${q.id},${q.points}) ON CONFLICT DO NOTHING RETURNING event_key`;return send(200,{awarded:rows.length?q.points:0,member:publicMember(await member())});}
 return send(404,{error:"Unknown action"});
 }catch{return send(503,{error:"Community operation unavailable or unconfirmed"});}
}
