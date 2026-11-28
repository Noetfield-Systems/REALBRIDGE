import {validatePassport,passportProjection,fictionalPassport} from "../public/passport-model.js";
const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const fail=(error,status=400)=>json({error},status);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const uid=()=>crypto.randomUUID();
async function data(req){const x=await req.text();if(x.length>18000)throw Error("Invalid passport payload");return JSON.parse(x);}
const offerCols="id,name,sector,country,instrument,state,terms_version,issuer_id";
const asRevision=r=>r?{revision:r.revision,published_at:r.created_at,items:JSON.parse(r.items_json)}:null;
export async function passport(req,env,p,m,delegation=null){
 if(p==="/api/sandbox/passport"&&m==="GET")return json(fictionalPassport());
 const publicMatch=p.match(/^\/api\/offers\/([a-f0-9-]{36})\/passport$/);
 const writeMatch=p.match(/^\/api\/(issuer|admin)\/offers\/([a-f0-9-]{36})\/passport$/);
 if(!publicMatch&&!writeMatch)return null;
 if(!env.DB)return fail("Passport unavailable",503);
 const db=env.DB;
 try{
 if(publicMatch&&m==="GET"){
 const o=await db.prepare("SELECT "+offerCols+" FROM offers WHERE id=? AND state='public_preview'").bind(publicMatch[1]).first();if(!o)return fail("Opportunity not found",404);
 const r=await db.prepare("SELECT revision,items_json,created_at FROM passport_revisions WHERE offer_id=? AND state='published_preview' ORDER BY revision DESC LIMIT 1").bind(o.id).first();return json(passportProjection(o,asRevision(r)));
 }
 if(!writeMatch)return fail("Method not allowed",405);
 const [,role,offerId]=writeMatch;const token=req.headers.get("authorization")?.replace(/^Bearer /,"")||"";let who=null;
 if(role==="admin"){if(!env.ADMIN_TOKEN||token!==env.ADMIN_TOKEN)return fail("Unauthorized",401);}else if(delegation){who=await db.prepare("SELECT id FROM issuers WHERE id=? AND state='active'").bind(delegation.issuerId).first();if(!who)return fail("Unauthorized",401);}else{if(!/^RB-[a-f0-9-]{72}$/.test(token))return fail("Unauthorized",401);who=await db.prepare("SELECT id FROM issuers WHERE key_hash=? AND state='active'").bind(await hash(token)).first();if(!who)return fail("Unauthorized",401);}
 const o=await db.prepare("SELECT "+offerCols+" FROM offers WHERE id=?").bind(offerId).first();if(!o||(who&&o.issuer_id!==who.id))return fail("Opportunity not found",404);
 if(m==="GET"){const {results}=await db.prepare("SELECT revision,state,items_json,created_at FROM passport_revisions WHERE offer_id=? ORDER BY revision DESC LIMIT 30").bind(offerId).all();return json({revisions:results.map(({items_json,...r})=>({...r,items:JSON.parse(items_json)}))});}
 if(m!=="POST")return fail("Method not allowed",405);
 if(role==="issuer"&&!["draft","review","public_preview"].includes(o.state))return fail("Preview workflow only",409);
 if(role==="admin"&&o.state!=="public_preview")return fail("Public preview offer required",409);
 const x=await data(req);
 if(role==="admin"&&x.confirm_public_preview!==true)return fail("Confirm preview publication",400);
 let v;try{v=validatePassport({items:x.items},{reviewer:role==="admin"});}catch(e){return fail(e.message);}
 const state=role==="admin"?"published_preview":"issuer_draft",id=delegation?.recordId||uid(),time=new Date().toISOString();
 // Allocate revision in the database transaction; never overwrite history.
 if(delegation){
 const items=JSON.stringify(v.items);
 await db.batch([db.prepare("INSERT INTO passport_revisions(id,offer_id,revision,state,items_json,created_at) SELECT ?,?,COALESCE(MAX(revision),0)+1,?,?,? FROM passport_revisions WHERE offer_id=? ON CONFLICT(id) DO NOTHING").bind(id,offerId,state,items,time,offerId),db.prepare("INSERT INTO audit SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM passport_revisions WHERE id=? AND offer_id=? AND items_json=? AND state='issuer_draft') ON CONFLICT(id) DO NOTHING").bind(id,"passport."+state,id,time,id,offerId,items)]);
 const old=await db.prepare("SELECT revision,state,items_json FROM passport_revisions WHERE id=? AND offer_id=?").bind(id,offerId).first();
 return old&&old.items_json===items&&old.state===state?json({id,revision:old.revision,state,live_investing:false}):fail("Idempotency conflict",409);
 }
 await db.batch([db.prepare("INSERT INTO passport_revisions(id,offer_id,revision,state,items_json,created_at) SELECT ?,?,COALESCE(MAX(revision),0)+1,?,?,? FROM passport_revisions WHERE offer_id=?").bind(id,offerId,state,JSON.stringify(v.items),time,offerId),db.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(uid(),"passport."+state,id,time)]);
 const r=await db.prepare("SELECT revision,state FROM passport_revisions WHERE id=?").bind(id).first();return json({...r,id,live_investing:false},201);
 }catch(e){if(e instanceof SyntaxError||e.message==="Invalid passport payload")return fail("Invalid passport payload");return fail("Passport operation unavailable",503);}
}
