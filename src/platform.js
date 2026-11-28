import {previewQuote} from "./core.js";
const now=()=>new Date().toISOString();
const uid=()=>crypto.randomUUID();
const secret=()=>uid()+uid();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const token=req=>req.headers.get("authorization")?.replace(/^Bearer /,"")||"";
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...extra}});
const error=(s,status=400)=>json({error:s},status);
async function payload(req){const raw=await req.text();if(raw.length>16000)throw Error("Request too large");return JSON.parse(raw);}
function str(v,min,max){if(typeof v!=="string"||v.trim().length<min||v.trim().length>max)throw Error("Invalid text field");return v.trim();}
function amount(v,min=0,max=100000000000){if(!Number.isSafeInteger(v)||v<min||v>max)throw Error("Invalid minor-unit amount");return v;}
const publicCols="id,name,sector,country,instrument,description,target_minor,min_minor,currency,state,terms_version,evidence_json,updated_at";
const asPublic=({evidence_json,...r})=>({...r,evidence:JSON.parse(evidence_json)});
async function issuer(req,db){const t=token(req);if(!/^RB-[a-f0-9-]{72}$/.test(t))return null;return db.prepare("SELECT id,legal_name FROM issuers WHERE key_hash=? AND state='active'").bind(await hash(t)).first();}
function isAdmin(req,env){return Boolean(env.ADMIN_TOKEN&&token(req)===env.ADMIN_TOKEN);}
async function session(req){const existing=req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-rb-demo=([a-f0-9-]{72})(?:;|$)/)?.[1];return {digest:existing?await hash(existing):null};}
async function ensureSession(req){const s=await session(req);if(s.digest)return {...s,headers:{}};const value=secret();return {digest:await hash(value),headers:{"set-cookie":"__Host-rb-demo="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800"}};}
async function event(db,action,target){await db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(uid(),action,target,now()).run();}
function quoteView(row){return {...row,state:row.cancelled_at?"cancelled":row.state!=="simulated"&&Date.now()>=row.expires_at?"expired":row.state,fee_minor:0,currency:"CAD",mode:"sandbox",real_payment:false,legal_rights:false};}
export async function sandbox(req,db,p,m,agent=null){
 if(p==="/api/sandbox/quotes"&&m==="POST"){const input=await payload(req);const q=previewQuote(input.amount);const s=agent?{digest:agent.digest,headers:{}}:await ensureSession(req),id=agent?.quoteId||uid();
 if(agent){
  const timestamp=now(),cutoff=new Date(Date.now()-3600000).toISOString();
  await db.prepare("INSERT INTO sandbox_quotes(id,session_hash,amount_minor,terms_version,expires_at,state,created_at) SELECT ?,?,?,?,?,'quoted',? WHERE (SELECT count(*) FROM sandbox_quotes WHERE session_hash=? AND created_at>?)<30 ON CONFLICT(id) DO NOTHING").bind(id,s.digest,q.amount_minor,q.terms_version,q.expires_at,timestamp,s.digest,cutoff).run();
  const existing=await db.prepare("SELECT id,amount_minor,terms_version,expires_at,state,receipt,cancelled_at FROM sandbox_quotes WHERE id=? AND session_hash=?").bind(id,s.digest).first();
  if(!existing)return error("Quote limit reached; retry with same request_id",429);
  if(existing.amount_minor!==q.amount_minor)return error("Idempotency key already used with different amount",409);
  return json(quoteView(existing));
 }
 await db.prepare("INSERT INTO sandbox_quotes(id,session_hash,amount_minor,terms_version,expires_at,state,created_at) VALUES(?,?,?,?,?,'quoted',?)").bind(id,s.digest,q.amount_minor,q.terms_version,q.expires_at,now()).run();return json({...q,id,state:"quoted"},201,s.headers);}
 if(p==="/api/sandbox/portfolio"&&m==="GET"){const s=agent?{digest:agent.digest}:await session(req);if(!s.digest)return json({positions:[],mode:"sandbox"});const {results}=await db.prepare("SELECT id,amount_minor,receipt,created_at FROM sandbox_quotes WHERE session_hash=? AND state='simulated' ORDER BY created_at DESC LIMIT 50").bind(s.digest).all();return json({positions:results,mode:"sandbox",legal_rights:false,real_payment:false});}
 if(agent&&m==="GET"&&/^\/api\/sandbox\/quotes\/[a-f0-9-]{36}$/.test(p)){const id=p.split("/").at(-1),r=await db.prepare("SELECT id,amount_minor,terms_version,expires_at,state,receipt,cancelled_at FROM sandbox_quotes WHERE id=? AND session_hash=?").bind(id,agent.digest).first();return r?json(quoteView(r)):error("Quote not found",404);}
 const match=p.match(/^\/api\/sandbox\/quotes\/([a-f0-9-]{36})\/(acknowledge|simulate|cancel)$/);if(!match||m!=="POST")return null;
 const s=agent?{digest:agent.digest}:await session(req);if(!s.digest)return error("Quote not found",404);const [_,id,op]=match;
 const r=await db.prepare("SELECT * FROM sandbox_quotes WHERE id=? AND session_hash=?").bind(id,s.digest).first();if(!r)return error("Quote not found",404);
 if(op==="cancel"){
  if(!agent)return error("Not found",404);
  if(r.state==="simulated")return error("Completed quote cannot be cancelled",409);
  if(r.cancelled_at)return json(quoteView(r));
  const z=await db.prepare("UPDATE sandbox_quotes SET cancelled_at=? WHERE id=? AND session_hash=? AND state IN ('quoted','acknowledged') AND cancelled_at IS NULL").bind(now(),id,s.digest).run();
  const current=await db.prepare("SELECT id,amount_minor,terms_version,expires_at,state,receipt,cancelled_at FROM sandbox_quotes WHERE id=? AND session_hash=?").bind(id,s.digest).first();
  return current?.cancelled_at?json(quoteView(current)):error("Quote cannot be cancelled",409);
 }
 if(op==="simulate"&&r.state==="simulated")return json({id,receipt:r.receipt,state:"simulated",mode:"sandbox",legal_rights:false,real_payment:false});
 if(r.cancelled_at)return error("Quote cancelled",409);
 if(op==="acknowledge"){
  if((await payload(req)).acknowledged!==true)return error("Acknowledge simulation");
  if(r.state==="acknowledged"||r.state==="simulated")return json({id,state:r.state,mode:"sandbox",real_payment:false,legal_rights:false});
  if(Date.now()>=r.expires_at)return error("Quote expired",409);
  const z=await db.prepare("UPDATE sandbox_quotes SET state='acknowledged' WHERE id=? AND session_hash=? AND state='quoted' AND expires_at>? AND cancelled_at IS NULL").bind(id,s.digest,Date.now()).run();
  return z.meta.changes===1?json({id,state:"acknowledged"}):error("Quote state changed",409);
 }
 if(Date.now()>=r.expires_at)return error("Quote expired",409);
 const receipt="SIM-"+uid();const z=await db.prepare("UPDATE sandbox_quotes SET state='simulated',receipt=? WHERE id=? AND session_hash=? AND state='acknowledged' AND expires_at>? AND cancelled_at IS NULL").bind(receipt,id,s.digest,Date.now()).run();if(z.meta.changes!==1){const current=await db.prepare("SELECT state,receipt FROM sandbox_quotes WHERE id=? AND session_hash=?").bind(id,s.digest).first();if(current?.state==="simulated")return json({id,receipt:current.receipt,state:"simulated",mode:"sandbox",legal_rights:false,real_payment:false});return error("Acknowledge current quote first",409);}
 return json({id,receipt,state:"simulated",mode:"sandbox",legal_rights:false,real_payment:false});
}
function draft(x){const target=amount(x.target_minor,10000),min=amount(x.min_minor,10000,target);return {name:str(x.name,3,150),sector:str(x.sector,2,80),country:str(x.country,2,80),instrument:str(x.instrument,3,100),description:str(x.description,20,3000),target,min};}
function evidence(x){if(!Array.isArray(x)||x.length>20)throw Error("Invalid evidence");return x.map(e=>({label:str(e.label,2,100),level:str(e.level,2,50),detail:str(e.detail,2,500)})).map(e=>{if(!["issuer-reported","document-reviewed","not available"].includes(e.level))throw Error("Invalid evidence level");return e;});}
export async function platform(req,env,p,m,delegation=null){
 const db=env.DB;
 if(p.startsWith("/api/sandbox/")||p.startsWith("/api/issuer/")||p.startsWith("/api/admin/")||/^\/api\/offers\//.test(p)){
 if(!db)return error("Database unavailable",503);
 try{
 if(p.startsWith("/api/sandbox/"))return await sandbox(req,db,p,m);
 const detail=p.match(/^\/api\/offers\/([a-f0-9-]{36})$/);if(detail&&m==="GET"){const o=await db.prepare("SELECT "+publicCols+" FROM offers WHERE id=? AND state='public_preview'").bind(detail[1]).first();return o?json(asPublic(o)):error("Opportunity not found",404);}
 if(p.startsWith("/api/issuer/")){
 const who=delegation?await db.prepare("SELECT id,legal_name FROM issuers WHERE id=? AND state='active'").bind(delegation.issuerId).first():await issuer(req,db);if(!who)return error("Unauthorized",401);
 if(p==="/api/issuer/offers"&&m==="GET"){const {results}=await db.prepare("SELECT "+publicCols+" FROM offers WHERE issuer_id=? ORDER BY updated_at DESC").bind(who.id).all();return json({issuer:who,offers:results.map(asPublic)});}
 if(p==="/api/issuer/offers"&&m==="POST"){
 const x=draft(await payload(req)),id=delegation?.recordId||uid(),t=now();
 if(delegation){
  await db.batch([db.prepare("INSERT INTO offers(id,name,sector,country,instrument,description,target_minor,min_minor,currency,state,terms_version,evidence_json,updated_at,issuer_id) VALUES(?,?,?,?,?,?,?,?,'CAD','draft','v1','[]',?,?) ON CONFLICT(id) DO NOTHING").bind(id,x.name,x.sector,x.country,x.instrument,x.description,x.target,x.min,t,who.id),db.prepare("INSERT INTO audit SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM offers WHERE id=? AND issuer_id=? AND name=? AND sector=? AND country=? AND instrument=? AND description=? AND target_minor=? AND min_minor=?) ON CONFLICT(id) DO NOTHING").bind(id,"offer.draft",id,t,id,who.id,x.name,x.sector,x.country,x.instrument,x.description,x.target,x.min)]);
  const old=await db.prepare("SELECT * FROM offers WHERE id=? AND issuer_id=?").bind(id,who.id).first();
  if(!old||old.name!==x.name||old.sector!==x.sector||old.country!==x.country||old.instrument!==x.instrument||old.description!==x.description||old.target_minor!==x.target||old.min_minor!==x.min)return error("Idempotency conflict",409);
  return json({id,state:old.state,live_investing:false});
 }
 await db.batch([db.prepare("INSERT INTO offers(id,name,sector,country,instrument,description,target_minor,min_minor,currency,state,terms_version,evidence_json,updated_at,issuer_id) VALUES(?,?,?,?,?,?,?,?,'CAD','draft','v1','[]',?,?)").bind(id,x.name,x.sector,x.country,x.instrument,x.description,x.target,x.min,t,who.id),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(uid(),"offer.draft",id,t)]);return json({id,state:"draft"},201);}
 const a=p.match(/^\/api\/issuer\/offers\/([a-f0-9-]{36})\/(submit|report)$/);if(a&&m==="POST"){const id=a[1],o=await db.prepare("SELECT id,state,evidence_json FROM offers WHERE id=? AND issuer_id=?").bind(id,who.id).first();if(!o)return error("Not found",404);if(a[2]==="submit"){const e=evidence((await payload(req)).evidence);if(e.some(x=>x.level==="document-reviewed"))return error("Only platform reviewer can mark documents reviewed");const z=await db.prepare("UPDATE offers SET state='review',evidence_json=?,updated_at=? WHERE id=? AND issuer_id=? AND state='draft'").bind(JSON.stringify(e),now(),id,who.id).run();if(z.meta.changes!==1){const old=await db.prepare("SELECT state,evidence_json FROM offers WHERE id=? AND issuer_id=?").bind(id,who.id).first();if(delegation&&old?.state==="review"&&old.evidence_json===JSON.stringify(e))return json({id,state:"review",replayed:true});return error("Draft required",409);}await event(db,"offer.submitted",id);return json({id,state:"review"});}
 const x=await payload(req),period=str(x.period,7,7);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return error("Expected YYYY-MM");const id2=uid(),revenue=amount(x.revenue_minor),expenses=amount(x.expenses_minor),note=str(x.note||"",0,1000);if(delegation){const prior=()=>db.prepare("SELECT id,revenue_minor,expenses_minor,note FROM issuer_reports WHERE offer_id=? AND issuer_id=? AND period=?").bind(id,who.id,period).first();await db.prepare("INSERT INTO issuer_reports VALUES(?,?,?,?,?,?,?,'issuer_reported',?) ON CONFLICT(offer_id,period) DO NOTHING").bind(id2,who.id,id,period,revenue,expenses,note,now()).run();const old=await prior();if(!old||old.revenue_minor!==revenue||old.expenses_minor!==expenses||old.note!==note)return error("Report period conflict",409);if(old.id===id2)await event(db,"report.issuer_reported",id2);return json({id:old.id,status:"issuer_reported",replayed:old.id!==id2});}await db.prepare("INSERT INTO issuer_reports VALUES(?,?,?,?,?,?,?,'issuer_reported',?)").bind(id2,who.id,id,period,revenue,expenses,note,now()).run();await event(db,"report.issuer_reported",id2);return json({id:id2,status:"issuer_reported"},201);}
 if(p==="/api/issuer/reports"&&m==="GET"){const {results}=await db.prepare("SELECT * FROM issuer_reports WHERE issuer_id=? ORDER BY created_at DESC LIMIT 100").bind(who.id).all();return json({reports:results});}
 return error("Not found",404);
 }
 if(p.startsWith("/api/admin/")){
 if(!isAdmin(req,env))return error("Unauthorized",401);
 if(p==="/api/admin/issuers"&&m==="POST"){const name=str((await payload(req)).legal_name,2,150),id=uid(),key="RB-"+secret();await db.batch([db.prepare("INSERT INTO issuers VALUES(?,?,?,'active',?)").bind(id,name,await hash(key),now()),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(uid(),"issuer.created",id,now())]);return json({id,access_key:key,note:"Shown once; deliver securely to issuer."},201);}
 if(p==="/api/admin/issuers"&&m==="GET"){const {results}=await db.prepare("SELECT id,legal_name,state,created_at FROM issuers ORDER BY created_at DESC LIMIT 100").all();return json({issuers:results});}
 const rev=p.match(/^\/api\/admin\/issuers\/([a-f0-9-]{36})\/revoke$/);if(rev&&m==="POST"){await db.prepare("UPDATE issuers SET state='revoked' WHERE id=?").bind(rev[1]).run();await event(db,"issuer.revoked",rev[1]);return json({status:"revoked"});}
 if(p==="/api/admin/offers"&&m==="GET"){const {results}=await db.prepare("SELECT "+publicCols+" FROM offers ORDER BY updated_at DESC LIMIT 100").all();return json({offers:results.map(asPublic)});}
 const pub=p.match(/^\/api\/admin\/offers\/([a-f0-9-]{36})\/preview$/);if(pub&&m==="POST"){const x=await payload(req);if(x.confirm_public_preview!==true)return error("Confirm public preview only");const e=evidence(x.evidence);const z=await db.prepare("UPDATE offers SET state='public_preview',evidence_json=?,updated_at=? WHERE id=? AND state='review'").bind(JSON.stringify(e),now(),pub[1]).run();if(z.meta.changes!==1)return error("Review required",409);await event(db,"offer.preview_published",pub[1]);return json({id:pub[1],state:"public_preview",live_investing:false});}
 if(p==="/api/admin/audit"&&m==="GET"){const {results}=await db.prepare("SELECT * FROM audit ORDER BY created_at DESC LIMIT 100").all();return json({events:results});}
 return null;
 }
 }catch(e){if(e instanceof SyntaxError||/^Invalid|^Request|^Enter|^Amount/.test(e.message))return error(e.message);if(String(e.message).includes("UNIQUE constraint"))return error("Record already exists",409);return error("Request could not be completed",503);}
 }return null;
}
