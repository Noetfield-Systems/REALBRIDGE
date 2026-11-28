import {neon} from "@neondatabase/serverless";
import {randomUUID} from "node:crypto";
import {authenticateOperator} from "../src/commercial-inquiry.js";
import {uuid,hashKey,grantKey,roomToken,documentInput,grantInput} from "../src/capital-room.js";
export async function capitalRoom(req,res,runtime){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 const send=(s,x)=>res.status(s).json(x),action=req.query?.action;
 const db=runtime.REALBRIDGE_INTAKE_DATABASE_URL;if(!db)return send(503,{error:"Storage unavailable"});const sql=neon(db);
 try{
 if(req.method==="GET"&&action==="health"){await sql`SELECT id FROM rb_capital_documents LIMIT 1`;return send(200,{ready:true,access:"invitation-only",real_investing:false});}
 const op=authenticateOperator(req.headers.authorization,runtime.REALBRIDGE_AGENT_PRINCIPALS_JSON);
 if(["manage","document","grant","revoke"].includes(action)){
 if(!op||!op.scopes.includes("capital:manage"))return send(401,{error:"Scoped operator required"});
 if(req.method==="GET"&&action==="manage"){const documents=await sql`SELECT id,title,body,version,published,updated_at FROM rb_capital_documents ORDER BY updated_at DESC LIMIT 100`;const grants=await sql`SELECT id,inquiry_id,expires_at,revoked_at,created_at FROM rb_capital_grants ORDER BY created_at DESC LIMIT 100`;return send(200,{documents,grants});}
 if(req.method!=="POST")return send(405,{error:"Method not allowed"});
 if(req.headers.origin&&req.headers.origin!=="https://"+req.headers.host)return send(403,{error:"Invalid origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return send(415,{error:"JSON required"});
 let x;try{x=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!x||JSON.stringify(x).length>40000)throw Error();}catch{return send(400,{error:"Invalid input"});}
 if(action==="document"){let d;try{d=documentInput(x);}catch{return send(400,{error:"Invalid document"});}
 const rows=d.id?await sql`UPDATE rb_capital_documents SET title=${d.title},body=${d.body},published=${d.published},version=version+1,actor_id=${op.id},updated_at=now() WHERE id=${d.id}::uuid AND version=${d.version} RETURNING id,version`:await sql`INSERT INTO rb_capital_documents(id,title,body,published,actor_id) VALUES(${randomUUID()},${d.title},${d.body},${d.published},${op.id}) RETURNING id,version`;return rows.length?send(200,rows[0]):send(409,{error:"Document version changed"});}
 if(action==="grant"){let d;try{d=grantInput(x);}catch{return send(400,{error:"Invalid grant"});}
 const key=grantKey();const rows=await sql`INSERT INTO rb_capital_grants(id,inquiry_id,token_hash,expires_at,actor_id) SELECT ${randomUUID()},id,${hashKey(key)},now()+(${d.days}::integer*interval '1 day'),${op.id} FROM p0_inquiries WHERE id=${d.inquiry_id}::uuid AND audience='funding' AND status IN ('qualified','meeting','proposal','contracted') RETURNING id,expires_at`;return rows.length?send(201,{...rows[0],access_key:key}):send(404,{error:"Qualified venture funding inquiry required"});}
 if(action==="revoke"){if(!uuid.test(x.id))return send(400,{error:"Invalid grant"});const rows=await sql`UPDATE rb_capital_grants SET revoked_at=COALESCE(revoked_at,now()) WHERE id=${x.id}::uuid RETURNING id`;return rows.length?send(200,{status:"revoked"}):send(404,{error:"Grant not found"});}
 return send(405,{error:"Method not allowed"});
 }
 if(req.method!=="GET"||!["list","read"].includes(action))return send(405,{error:"Method not allowed"});
 const token=roomToken(req.headers.authorization);if(!token)return send(401,{error:"Invitation required"});
 const h=hashKey(token);
 if(action==="list"){const grants=await sql`SELECT id FROM rb_capital_grants WHERE token_hash=${h} AND revoked_at IS NULL AND expires_at>now()`;if(!grants.length)return send(401,{error:"Invalid or expired invitation"});const documents=await sql`WITH g AS (SELECT id FROM rb_capital_grants WHERE token_hash=${h} AND revoked_at IS NULL AND expires_at>now()), logged AS (INSERT INTO rb_capital_access_events(id,grant_id) SELECT ${randomUUID()},id FROM g RETURNING grant_id) SELECT d.id,d.title,d.version,d.updated_at FROM rb_capital_documents d CROSS JOIN logged WHERE d.published ORDER BY d.title LIMIT 100`;return send(200,{documents,real_investing:false});}
 const id=req.query?.id;if(typeof id!=="string"||!uuid.test(id))return send(400,{error:"Invalid document"});
 const rows=await sql`WITH g AS (SELECT id FROM rb_capital_grants WHERE token_hash=${h} AND revoked_at IS NULL AND expires_at>now()), d AS (SELECT id,title,body,version,updated_at FROM rb_capital_documents WHERE id=${id}::uuid AND published), logged AS (INSERT INTO rb_capital_access_events(id,grant_id,document_id,document_version) SELECT ${randomUUID()},g.id,d.id,d.version FROM g CROSS JOIN d RETURNING document_id) SELECT d.* FROM d JOIN logged ON logged.document_id=d.id`;return rows.length?send(200,rows[0]):send(404,{error:"Document unavailable or invitation expired"});
 }catch{return send(503,{error:"Capital room operation unavailable or unconfirmed"});}
}

export default function handler(req,res){return capitalRoom(req,res,process.env);}
