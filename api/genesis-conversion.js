import {neon} from "@neondatabase/serverless";
import {createHash} from "node:crypto";
import {authenticateOperator} from "../src/commercial-inquiry.js";
import {audienceFor,conversionInput} from "../src/genesis-conversion.js";
export async function genesisConversion(req,res,runtime){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");const send=(s,x)=>res.status(s).json(x);
 const op=authenticateOperator(req.headers.authorization,runtime.REALBRIDGE_AGENT_PRINCIPALS_JSON);
 if(!op||!op.scopes.includes("community:review"))return send(401,{error:"Scoped operator required"});
 const db=runtime.REALBRIDGE_INTAKE_DATABASE_URL;if(!db)return send(503,{error:"Storage unavailable"});const sql=neon(db);
 try{
 if(req.method==="GET"){const items=await sql`SELECT m.id,m.role,m.name,m.region,m.detail,m.created_at,l.inquiry_id FROM rb_community_members m LEFT JOIN rb_community_inquiry_links l ON l.member_id=m.id WHERE m.verified AND m.commercial_opt_in AND m.role<>'member' ORDER BY m.created_at DESC LIMIT 100`;return send(200,{items});}
 if(req.method!=="POST")return send(405,{error:"Method not allowed"});
 if(req.headers.origin&&req.headers.origin!=="https://"+req.headers.host)return send(403,{error:"Invalid origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return send(415,{error:"JSON required"});
 let x;try{const raw=typeof req.body==="string"?JSON.parse(req.body):req.body;if(JSON.stringify(raw||{}).length>3000)throw Error();x=conversionInput(raw);}catch{return send(400,{error:"Invalid owner, next action or evidence"});}
 const m=(await sql`SELECT id,role FROM rb_community_members WHERE id=${x.member_id}::uuid AND verified AND commercial_opt_in`)[0];const audience=audienceFor(m?.role);if(!audience)return send(404,{error:"No eligible opted-in application"});
 const old=await sql`SELECT inquiry_id FROM rb_community_inquiry_links WHERE member_id=${x.member_id}::uuid`;if(old.length)return send(200,{inquiry_id:old[0].inquiry_id,replayed:true});
 const d=createHash("sha256").update("realbridge:genesis:commercial:"+x.member_id).digest("hex");const id=d.slice(0,8)+"-"+d.slice(8,12)+"-4"+d.slice(13,16)+"-a"+d.slice(17,20)+"-"+d.slice(20,32);
 const rows=await sql`WITH inserted AS (
 INSERT INTO p0_inquiries(id,audience,name,email,country,message,consent_version,source,rate_key,assigned_owner,next_action,next_action_at)
 SELECT ${id}::uuid,${audience},name,email,region,detail,'genesis-commercial-v1','direct','genesis:'||id::text,${x.owner},${x.next_action},${x.next_action_at}::timestamptz
 FROM rb_community_members WHERE id=${x.member_id}::uuid AND role=${m.role} AND verified AND commercial_opt_in
 ON CONFLICT(id) DO NOTHING RETURNING id
 ), linked AS (INSERT INTO rb_community_inquiry_links(member_id,inquiry_id,actor_id,evidence_ref)
 SELECT ${x.member_id}::uuid,id,${op.id},${x.evidence_ref} FROM inserted RETURNING inquiry_id)
 SELECT inquiry_id FROM linked`;
 if(rows.length)return send(201,{inquiry_id:rows[0].inquiry_id,replayed:false});
 const again=await sql`SELECT inquiry_id FROM rb_community_inquiry_links WHERE member_id=${x.member_id}::uuid`;return again.length?send(200,{inquiry_id:again[0].inquiry_id,replayed:true}):send(409,{error:"Application changed; reload"});
 }catch{return send(503,{error:"Conversion unavailable or unconfirmed"});}
}

export default function handler(req,res){return genesisConversion(req,res,process.env);}
