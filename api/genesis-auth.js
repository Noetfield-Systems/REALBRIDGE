import {neon} from "@neondatabase/serverless";
import {digest,randomKey,validKey,normalizeEmail,authBucket,emailConfigured,deliverCode} from "../src/genesis-identity.js";
export async function genesisAuth(req,res,runtime){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 const send=(s,x)=>res.status(s).json(x),action=req.query?.action;
 const configured=emailConfigured(runtime),db=runtime.REALBRIDGE_INTAKE_DATABASE_URL;
 if(!db)return send(503,{ready:false,error:"Storage unavailable"});
 const sql=neon(db);
 try{
 if(req.method==="GET"&&action==="health"){await sql`SELECT code_hash FROM rb_genesis_login_codes LIMIT 1`;return send(200,{ready:configured,email_delivery_configured:configured});}
 if(req.method!=="POST")return send(405,{error:"Method not allowed"});
 if(req.headers.origin!=="https://"+req.headers.host)return send(403,{error:"Invalid origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return send(415,{error:"JSON required"});
 let x;try{x=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!x||JSON.stringify(x).length>1000)throw Error();}catch{return send(400,{error:"Invalid request"});}
 if(!configured)return send(503,{error:"Email login is not configured; use your existing access key"});
 const rate=async(kind,value,max)=>{const bucket=authBucket(kind,value);const rows=await sql`INSERT INTO rb_genesis_auth_rate(bucket,hits,expires_at) VALUES(${bucket},1,now()+interval '2 hours') ON CONFLICT(bucket) DO UPDATE SET hits=rb_genesis_auth_rate.hits+1 WHERE rb_genesis_auth_rate.hits<${max} RETURNING hits`;return rows.length>0;};
 const ip=String(req.headers["x-vercel-forwarded-for"]||req.headers["x-forwarded-for"]||"unknown").split(",")[0].trim();
 if(!await rate("auth-ip",ip,30))return send(429,{error:"Too many requests"});
 if(action==="request"){
 let email;try{email=normalizeEmail(x.email);}catch{return send(400,{error:"Invalid email"});}
 const generic={status:"accepted",message:"If this is a registered address and delivery is available, an access code will arrive."};
 if(!await rate("auth-email",email,3))return send(202,generic);
 const m=(await sql`SELECT id FROM rb_community_members WHERE email=${email}`)[0];if(!m)return send(202,generic);
 const code=randomKey(),hashed=digest(code);await sql`INSERT INTO rb_genesis_login_codes(member_id,code_hash,expires_at,consumed_at) VALUES(${m.id},${hashed},now()+interval '15 minutes',NULL) ON CONFLICT(member_id) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at,consumed_at=NULL`;
 try{await deliverCode(email,code,runtime);}catch{await sql`UPDATE rb_genesis_login_codes SET expires_at=now() WHERE member_id=${m.id} AND code_hash=${hashed}`;}
 return send(202,generic);
 }
 if(action==="redeem"){
 if(!validKey(x.code))return send(400,{error:"Invalid or expired code"});
 const key=randomKey();
 const rows=await sql`WITH consumed AS (UPDATE rb_genesis_login_codes SET consumed_at=now() WHERE code_hash=${digest(x.code)} AND consumed_at IS NULL AND expires_at>now() RETURNING member_id), rotated AS (UPDATE rb_community_members SET token_hash=${digest(key)},email_verified_at=COALESCE(email_verified_at,now()) WHERE id IN (SELECT member_id FROM consumed) RETURNING id) SELECT id FROM rotated`;
 return rows.length?send(200,{access_key:key,email_verified:true}):send(400,{error:"Invalid or expired code"});
 }
 return send(404,{error:"Unknown action"});
 }catch{return send(503,{error:"Authentication unavailable"});}
}

export default function handler(req,res){return genesisAuth(req,res,process.env);}
