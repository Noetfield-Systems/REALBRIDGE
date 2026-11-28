import {authenticateWorker,permits} from "./agent-worker.js";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const principal=/^[A-Za-z0-9_-]{1,80}$/;
const key=/^[A-Za-z0-9_-]{16,80}$/;
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
const err=(error,status=400)=>json({error},status);
const now=()=>new Date().toISOString(),id=()=>crypto.randomUUID();
const admin=(req,env)=>Boolean(env.ADMIN_TOKEN&&req.headers.get("authorization")==="Bearer "+env.ADMIN_TOKEN);
async function body(req){const raw=await req.text();if(raw.length>10000)throw Error("Invalid payload");const x=JSON.parse(raw);if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid payload");return x;}
const exact=(x,fields)=>Object.keys(x).every(k=>fields.includes(k));
export async function dealRoom(req,env,path,method,delegatedPrincipal=null){
 if(!path.startsWith("/api/deal-rooms")&&!path.startsWith("/api/admin/deal-rooms"))return null;
 const db=env.DB;if(!db)return err("Deal room storage unavailable",503);
 try{
 const isAdmin=path.startsWith("/api/admin/");
 if(isAdmin&&!admin(req,env))return err("Unauthorized",401);
 if(isAdmin&&path==="/api/admin/deal-rooms"&&method==="POST"){
  const x=await body(req);if(!exact(x,["offer_id"])||!uuid.test(x.offer_id||""))return err("Invalid offer ID");
  const offer=await db.prepare("SELECT id FROM offers WHERE id=? AND state='public_preview'").bind(x.offer_id).first();if(!offer)return err("Published preview not found",404);
  const room=id(),t=now();await db.batch([db.prepare("INSERT INTO deal_rooms(id,offer_id,created_at) VALUES(?,?,?)").bind(room,x.offer_id,t),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(id(),"deal.created",room,t)]);
  return json({id:room,offer_id:x.offer_id,live_investing:false},201);
 }
 if(isAdmin&&path==="/api/admin/deal-rooms"&&method==="GET"){
  const {results}=await db.prepare("SELECT id,offer_id,created_at,closed_at FROM deal_rooms ORDER BY created_at DESC LIMIT 100").all();return json({rooms:results});
 }
 const a=path.match(/^\/api\/admin\/deal-rooms\/([a-f0-9-]{36})\/(members|close)$/);
 if(a&&method==="POST"){
  const room=a[1],x=await body(req),t=now(),r=await db.prepare("SELECT id,closed_at FROM deal_rooms WHERE id=?").bind(room).first();if(!r)return err("Room not found",404);
  if(a[2]==="close"){if(!exact(x,[]))return err("Invalid payload");await db.batch([db.prepare("UPDATE deal_rooms SET closed_at=COALESCE(closed_at,?) WHERE id=?").bind(t,room),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(id(),"deal.closed",room,t)]);return json({id:room,status:"closed"});}
  if(r.closed_at)return err("Room closed",409);
  if(!exact(x,["principal_id","role","revoke"])||!principal.test(x.principal_id||"")||typeof x.principal_id!=="string"||typeof x.revoke!=="boolean"||!["issuer","investor","advisor"].includes(x.role))return err("Invalid member");
  if(x.revoke){await db.batch([db.prepare("UPDATE deal_members SET revoked_at=? WHERE room_id=? AND principal_id=? AND revoked_at IS NULL").bind(t,room,x.principal_id),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(id(),"deal.member_revoked",room,t)]);return json({status:"revoked"});}
  // Operator must explicitly provision a scoped principal separately.
  await db.batch([db.prepare("INSERT INTO deal_members(room_id,principal_id,role,revoked_at) VALUES(?,?,?,NULL) ON CONFLICT(room_id,principal_id) DO UPDATE SET role=excluded.role,revoked_at=NULL").bind(room,x.principal_id,x.role),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(id(),"deal.member_added",room,t)]);
  return json({status:"active"});
 }
 if(isAdmin)return err("Not found",404);
 const p=delegatedPrincipal||await authenticateWorker(req,env);if(!permits(p,"deal:participate"))return err("Unauthorized",401);
 if(path==="/api/deal-rooms"&&method==="GET"){const {results}=await db.prepare("SELECT r.id,r.offer_id,r.created_at,r.closed_at,m.role FROM deal_rooms r JOIN deal_members m ON m.room_id=r.id WHERE m.principal_id=? AND m.revoked_at IS NULL ORDER BY r.created_at DESC LIMIT 100").bind(p.id).all();return json({rooms:results});}
 const m=path.match(/^\/api\/deal-rooms\/([a-f0-9-]{36})\/entries$/);if(!m)return err("Not found",404);
 const room=m[1],member=await db.prepare("SELECT m.role,r.closed_at FROM deal_members m JOIN deal_rooms r ON r.id=m.room_id WHERE m.room_id=? AND m.principal_id=? AND m.revoked_at IS NULL").bind(room,p.id).first();
 if(!member)return err("Room not found",404);
 if(method==="GET"){const {results}=await db.prepare("SELECT id,actor_id,kind,body,parent_id,created_at FROM deal_entries WHERE room_id=? ORDER BY created_at DESC,id DESC LIMIT 100").bind(room).all();return json({entries:results,role:member.role,live_investing:false});}
 if(method!=="POST")return err("Method not allowed",405);
 const x=await body(req);if(!exact(x,["request_id","kind","body","parent_id"])||typeof x.request_id!=="string"||!key.test(x.request_id)||!["question","response","proposal","withdrawal","document_reference"].includes(x.kind)||typeof x.body!=="string"||!x.body.trim()||x.body.length>4000)return err("Invalid entry");
 const text=x.body.trim(),parent=x.parent_id??null;
 if(parent!==null&&(typeof parent!=="string"||!uuid.test(parent)))return err("Invalid parent");
 const prior=()=>db.prepare("SELECT id,kind,body,parent_id,created_at FROM deal_entries WHERE room_id=? AND actor_id=? AND request_id=?").bind(room,p.id,x.request_id).first();
 const replay=e=>e.kind===x.kind&&e.body===text&&e.parent_id===parent?json({...e,replayed:true,binding:false}):err("Idempotency conflict",409);
 let old=await prior();if(old)return replay(old);
 if(member.closed_at)return err("Room closed",409);
 if(["response","withdrawal"].includes(x.kind)&&!parent)return err("Parent entry required");
 if(parent){const e=await db.prepare("SELECT kind,actor_id FROM deal_entries WHERE id=? AND room_id=?").bind(parent,room).first();if(!e||x.kind==="response"&&e.kind!=="question"||x.kind==="withdrawal"&&(e.kind!=="proposal"||e.actor_id!==p.id)||x.kind==="proposal"&&(e.kind!=="proposal"||e.actor_id!==p.id))return err("Invalid parent",409);}
 const eid=id(),t=now();
 await db.prepare("INSERT INTO deal_entries(id,room_id,actor_id,request_id,kind,body,parent_id,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM deal_members m JOIN deal_rooms r ON r.id=m.room_id WHERE m.room_id=? AND m.principal_id=? AND m.revoked_at IS NULL AND r.closed_at IS NULL) ON CONFLICT(room_id,actor_id,request_id) DO NOTHING").bind(eid,room,p.id,x.request_id,x.kind,text,parent,t,room,p.id).run();
 old=await prior();if(!old)return err("Room access or state changed",409);if(old.id!==eid)return replay(old);
 return json({...old,binding:false,live_investing:false},201);
 }catch(e){return err(e instanceof SyntaxError||e.message==="Invalid payload"?"Invalid payload":"Deal room operation unavailable",e instanceof SyntaxError||e.message==="Invalid payload"?400:503);}
}
