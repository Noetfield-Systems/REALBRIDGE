import {neon} from "@neondatabase/serverless";
import {randomUUID} from "node:crypto";
import {authenticateOperator,validateTransition,isReplay,statuses,uuid,commercialSummary} from "../src/commercial-inquiry.js";
export async function commercialInquiries(req,res,runtime){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 const send=(status,body)=>res.status(status).json(body);
 const p=authenticateOperator(req.headers.authorization,runtime.REALBRIDGE_AGENT_PRINCIPALS_JSON);
 if(!p)return send(401,{error:"Scoped operator authorization required"});
 const db=runtime.REALBRIDGE_INTAKE_DATABASE_URL;if(!db)return send(503,{error:"Inquiry storage unavailable"});
 const sql=neon(db);
 try{
 if(req.method==="GET"){
  const q=req.query||{},id=q.id,status=q.status??null;
  if(q.view!==undefined){
   if(q.view!=="summary"||Object.keys(q).some(k=>k!=="view"))return send(400,{error:"Invalid summary query"});
   const asOf=new Date().toISOString();
   const rows=await sql`SELECT status,count(*) AS total,count(*) FILTER (WHERE status NOT IN ('contracted','closed_lost') AND assigned_owner='') AS unassigned,count(*) FILTER (WHERE status NOT IN ('contracted','closed_lost') AND next_action_at<=${asOf}::timestamptz) AS overdue FROM public.p0_inquiries GROUP BY status`;
   return send(200,commercialSummary(rows,asOf));
  }
  if(id!==undefined){
   if(typeof id!=="string"||!uuid.test(id))return send(400,{error:"Invalid inquiry ID"});
   const rows=await sql`SELECT id,created_at,audience,name,email,company,country,message,source,status,version,assigned_owner,next_action,next_action_at,updated_at FROM public.p0_inquiries WHERE id=${id}::uuid`;
   if(!rows.length)return send(404,{error:"Inquiry not found"});
   const events=await sql`SELECT id,actor_id,from_status,to_status,resulting_version,assigned_owner,next_action,next_action_at,evidence_ref,created_at FROM public.p0_inquiry_events WHERE inquiry_id=${id}::uuid ORDER BY resulting_version DESC LIMIT 100`;
   return send(200,{inquiry:rows[0],events,real_investing:false});
  }
  if(status!==null&&!statuses.includes(status))return send(400,{error:"Invalid status"});
  const raw=q.limit??"50",off=q.offset??"0";
  if(typeof raw!=="string"||typeof off!=="string"||!/^\d{1,3}$/.test(raw)||!/^\d{1,5}$/.test(off))return send(400,{error:"Invalid pagination"});
  const limit=Math.max(1,Math.min(Number(raw),100)),offset=Number(off);
  const rows=await sql`SELECT id,created_at,audience,name,email,company,country,status,version,assigned_owner,next_action,next_action_at,updated_at FROM public.p0_inquiries WHERE (${status}::text IS NULL OR status=${status}) ORDER BY next_action_at ASC NULLS LAST,created_at DESC,id LIMIT ${limit} OFFSET ${offset}`;
  return send(200,{items:rows,next_offset:rows.length===limit?offset+limit:null,real_investing:false});
 }
 if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return send(405,{error:"Method not allowed"});}
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return send(415,{error:"JSON required"});
 const origin=req.headers.origin;if(origin&&origin!=="https://"+req.headers.host)return send(403,{error:"Invalid origin"});
 let x;try{const raw=typeof req.body==="string"?JSON.parse(req.body):req.body;if(JSON.stringify(raw||{}).length>6000)throw Error();x=validateTransition(raw);}catch{return send(400,{error:"Invalid transition"});}
 const previous=()=>sql`SELECT id,from_status,to_status,resulting_version,assigned_owner,next_action,next_action_at,evidence_ref FROM public.p0_inquiry_events WHERE inquiry_id=${x.inquiry_id}::uuid AND actor_id=${p.id} AND request_id=${x.request_id}`;
 const reply=(e,replayed)=>send(200,{inquiry_id:x.inquiry_id,event_id:e.id,status:e.to_status,version:e.resulting_version,replayed,real_investing:false});
 let old=await previous();if(old.length)return isReplay(old[0],x)?reply(old[0],true):send(409,{error:"Idempotency key conflict"});
 const eventId=randomUUID();
 const rows=await sql`WITH changed AS (
 UPDATE public.p0_inquiries SET status=${x.to_status},version=version+1,assigned_owner=${x.assigned_owner},next_action=${x.next_action},next_action_at=${x.next_action_at}::timestamptz,updated_at=now()
 WHERE id=${x.inquiry_id}::uuid AND version=${x.expected_version} AND status=${x.from_status}
 RETURNING id,version
 ) INSERT INTO public.p0_inquiry_events(id,inquiry_id,actor_id,request_id,from_status,to_status,resulting_version,assigned_owner,next_action,next_action_at,evidence_ref)
 SELECT ${eventId}::uuid,id,${p.id},${x.request_id},${x.from_status},${x.to_status},version,${x.assigned_owner},${x.next_action},${x.next_action_at}::timestamptz,${x.evidence_ref} FROM changed
 RETURNING id,to_status,resulting_version`;
 if(rows.length)return reply(rows[0],false);
 old=await previous();if(old.length)return isReplay(old[0],x)?reply(old[0],true):send(409,{error:"Idempotency key conflict"});
 return send(409,{error:"Inquiry missing or state/version changed; reload"});
 }catch{return send(503,{error:"Commercial operation unavailable or unconfirmed; retry with the same request_id"});}
}

export default function handler(req,res){return commercialInquiries(req,res,process.env);}
