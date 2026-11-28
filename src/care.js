const categories=new Set(["onboarding","rights","subscription","reporting","partnership","other"]);
const roles=new Set(["investor_service","engineering","finance_operations","partner_operations"]);
const transitions={received:["assigned","closed"],assigned:["investigating","closed"],investigating:["resolved","assigned"],resolved:["closed","investigating"],closed:[]};
const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
const err=(error,status=400)=>json({error},status);
const admin=(req,env)=>Boolean(env.ADMIN_TOKEN&&req.headers.get("authorization")==="Bearer "+env.ADMIN_TOKEN);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
async function session(req,create=false){const c=req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-rb-care=([a-f0-9-]{72})(?:;|$)/)?.[1];if(c)return {digest:await hash(c),extra:{}};if(!create)return null;const secret=id()+id();return {digest:await hash(secret),extra:{"set-cookie":"__Host-rb-care="+secret+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800"}};}
async function body(req){const v=await req.text();if(v.length>4000)throw Error("Invalid payload");return JSON.parse(v);}
const visible="id,category,state,assigned_role,next_action,version,created_at,updated_at";
async function rate(req,db){const ip=req.headers.get("CF-Connecting-IP")||"local";const hour=Math.floor(Date.now()/3600000),bucket=await hash("care:"+ip+":"+hour);const r=await db.prepare("INSERT INTO intake_limits(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits").bind(bucket,(hour+2)*3600000).first();return r.hits<=5;}
export async function care(req,env,p,m){if(!p.startsWith("/api/care")&&!p.startsWith("/api/admin/care"))return null;
const db=env.DB;if(!db)return err("Case storage unavailable",503);
try{
 if(p==="/api/care/cases"&&m==="POST"){const x=await body(req);if(!categories.has(x.category)||x.acknowledged!==true||Object.keys(x).some(k=>!["category","acknowledged"].includes(k)))return err("Select a category and acknowledge the preview. Do not submit personal information.");if(!await rate(req,db))return err("Too many requests",429);
 const s=await session(req,true),caseId=id(),t=now();await db.batch([db.prepare("INSERT INTO support_cases(id,session_hash,category,state,created_at,updated_at) VALUES(?,?,?,'received',?,?)").bind(caseId,s.digest,x.category,t,t),db.prepare("INSERT INTO support_events VALUES(?,?,NULL,'received','visitor',?)").bind(id(),caseId,t),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(id(),"care.created",caseId,t)]);return json({id:caseId,state:"received",mode:"preview",notice:"Case stored. A staffed response is not guaranteed in preview."},201,s.extra);}
 if(p==="/api/care/cases"&&m==="GET"){const s=await session(req);if(!s)return json({cases:[]});const {results}=await db.prepare("SELECT "+visible+" FROM support_cases WHERE session_hash=? ORDER BY created_at DESC LIMIT 50").bind(s.digest).all();return json({cases:results});}
 if(p.startsWith("/api/admin/care")){if(!admin(req,env))return err("Unauthorized",401);
 if(p==="/api/admin/care/cases"&&m==="GET"){const {results}=await db.prepare("SELECT "+visible+" FROM support_cases ORDER BY updated_at DESC LIMIT 100").all();return json({cases:results});}
 const match=p.match(/^\/api\/admin\/care\/cases\/([a-f0-9-]{36})$/);if(match&&m==="POST"){const x=await body(req),old=await db.prepare("SELECT "+visible+" FROM support_cases WHERE id=?").bind(match[1]).first();if(!old)return err("Case not found",404);if(x.version!==old.version||!transitions[old.state].includes(x.state))return err("Invalid state or stale version",409);const role=x.assigned_role||old.assigned_role;if((x.state!=="closed"&&!roles.has(role))||(role&&!roles.has(role)))return err("Assign an accountable role");const next=typeof x.next_action==="string"?x.next_action.trim():"";if(!next||next.length>500)return err("Enter a next action (no personal data)");
 const t=now(),eventId=id();const batch=await db.batch([db.prepare("UPDATE support_cases SET state=?,assigned_role=?,next_action=?,updated_at=?,version=version+1 WHERE id=? AND version=?").bind(x.state,role,next,t,old.id,old.version),db.prepare("INSERT INTO support_events SELECT ?,id,?,?,?,? FROM support_cases WHERE id=? AND version=? AND updated_at=? AND changes()=1").bind(eventId,old.state,x.state,role||"operations",t,old.id,old.version+1,t)]);if(batch[0].meta.changes!==1)return err("State changed; reload",409);return json({id:old.id,state:x.state,version:old.version+1});}
 }
 return err("Not found",404);
}catch(e){return err(e instanceof SyntaxError||e.message==="Invalid payload"?"Invalid payload":"Case operation unavailable",e instanceof SyntaxError||e.message==="Invalid payload"?400:503);}
}
