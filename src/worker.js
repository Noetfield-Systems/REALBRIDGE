import {validateInquiry,submissionKey,publicInquiryId,sameInquiry} from "./p0-inquiry.js";
import {genesisRoute,pruneGenesisAuth} from "./genesis-runtime.js";
import {workerAdapter} from "./agent-worker.js";
import {agentHttp} from "./agent-http.js";
import {a2a,agentCard} from "./a2a.js";
import {mcp} from "./mcp.js";
import {validateIntake,SAMPLE,previewQuote} from "./core.js";
import {platform} from "./platform.js";
import {care} from "./care.js";
import {passport} from "./passport.js";
import {dealRoom} from "./deal-room.js";
import {validateFeedback} from "./feedback.js";
const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers});
const fail=(message,status=400)=>json({error:message},status);
async function body(req){const t=await req.text();if(t.length>12000)throw Error("Request too large");return JSON.parse(t);}
async function limit(req,env){const ip=req.headers.get("CF-Connecting-IP")||"local";const hour=Math.floor(Date.now()/3600000);const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip+":"+hour));const bucket=Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");const r=await env.DB.prepare("INSERT INTO intake_limits(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits").bind(bucket,(hour+2)*3600000).first();return r.hits<=8;}
function admin(req,env){return Boolean(env.ADMIN_TOKEN&&req.headers.get("authorization")==="Bearer "+env.ADMIN_TOKEN);}
async function inquiryReady(env){try{await env.DB.prepare("SELECT audience,source FROM intake LIMIT 1").first();return true;}catch{return false;}}
async function feedbackReady(env){try{await env.DB.prepare("SELECT id FROM market_feedback LIMIT 1").first();return true;}catch{return false;}}
const worker={async fetch(req,env){const u=new URL(req.url),p=u.pathname,m=req.method;
 if(p==="/api/mcp"||p==="/api/agent"||p==="/api/a2a"){
 const adapter=workerAdapter(worker,env,u.origin);
 return p==="/api/mcp"?mcp(req,adapter):p==="/api/agent"?agentHttp(req,adapter):a2a(req,adapter);
 }
 if(p==="/.well-known/agent-card.json"&&m==="GET")return json(agentCard(u.origin,"worker"));
 if(!p.startsWith("/api/"))return env.ASSETS.fetch(req);
 const growth=p==="/api/p0-inquiry"?null:await genesisRoute(req,env);if(growth)return growth;
 if(p==="/api/health"&&m==="GET"){let db=false;try{await env.DB.prepare("SELECT 1").first();db=true;}catch{}return json({service:"realbridge",mode:"preview",live_investing:false,intake_ready:db,feedback_ready:db&&await feedbackReady(env)});}
 if(p==="/api/offers"&&m==="GET"){if(!env.DB)return json({offers:[],mode:"preview"});try{const {results}=await env.DB.prepare("SELECT id,name,sector,country,instrument,description,target_minor,min_minor,currency,state,terms_version,evidence_json,updated_at FROM offers WHERE state='public_preview' ORDER BY updated_at DESC LIMIT 100").all();return json({offers:results.map(({evidence_json,...o})=>({...o,evidence:JSON.parse(evidence_json)})),mode:"preview"});}catch{return fail("Catalog temporarily unavailable",503);}}
 if(p==="/api/sandbox"&&m==="GET")return json(SAMPLE);
 if(p==="/api/testnet/config"&&m==="GET"){const a=env.TESTNET_MARKET_ADDRESS||"";return json({chain_id:84532,chain_name:"Base Sepolia",market_address:/^0x[a-fA-F0-9]{40}$/.test(a)&&!/^0x0{40}$/i.test(a)?a:null,mode:"testnet",real_investing:false});}
 if(m==="POST"&&req.headers.get("origin")!==u.origin)return fail("Invalid origin",403);
 if(p==="/api/p0-inquiry"&&m==="GET"){const ready=await inquiryReady(env);return json({ready,mode:"market-inquiry",real_investing:false},ready?200:503);}
 if(p==="/api/p0-inquiry"&&m==="POST"){
  let x,key;try{const raw=await body(req);x=validateInquiry(raw);key=submissionKey(raw);}catch{return fail("Invalid inquiry");}
  try{
   const id=await publicInquiryId(key),now=new Date().toISOString(),kind=["issuer","investor","partner"].includes(x.audience)?x.audience:"partner";
   const lookup=()=>env.DB.prepare("SELECT audience,name,email,company,country,detail,source,consent_version FROM intake WHERE id=?").bind(id).first();
   const prior=key?await lookup():null;
   if(prior)return sameInquiry(prior,x)?json({id,status:"received",replayed:true},201):fail("Submission identity conflict",409);
   if(!await limit(req,env))return fail("Too many requests",429);
   // The audit uses the same unique UUID in its separate table. Both writes
   // are atomic in D1; retries cannot create a second inquiry or audit event.
   const inserted=await env.DB.batch([
    env.DB.prepare("INSERT INTO intake(id,kind,email,name,company,country,detail,consent_version,created_at,audience,source) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING").bind(id,kind,x.email,x.name,x.company,x.country,x.message,x.consentVersion,now,x.audience,x.source),
    env.DB.prepare("INSERT INTO audit(id,action,target,created_at) SELECT ?,'inquiry.created',id,created_at FROM intake WHERE id=? AND audience=? AND name=? AND email=? AND company=? AND country=? AND detail=? AND source=? AND consent_version=? ON CONFLICT(id) DO NOTHING").bind(id,id,x.audience,x.name,x.email,x.company,x.country,x.message,x.source,x.consentVersion)
   ]);
   const saved=await lookup();
   if(!sameInquiry(saved,x))return fail("Submission identity conflict",409);
   return json({id,status:"received",replayed:inserted[0].meta.changes===0},201);
  }catch{return fail("Inquiry unavailable; please retry",503);}
 }
 if(p==="/api/feedback"&&m==="POST"){let x;try{x=validateFeedback(await body(req));}catch{return fail("Invalid feedback");}try{if(!await limit(req,env))return fail("Too many requests",429);const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.batch([env.DB.prepare("INSERT INTO market_feedback(id,audience,relevance,priority,created_at) VALUES(?,?,?,?,?)").bind(id,x.audience,x.relevance,x.priority,now),env.DB.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(crypto.randomUUID(),"feedback.created",id,now)]);return json({id,status:"received"},201);}catch{return fail("Feedback unavailable; please use your invitation reply",503);}}
 if(p==="/api/admin/feedback"&&m==="GET"){if(!admin(req,env))return fail("Unauthorized",401);try{const {results}=await env.DB.prepare("SELECT id,audience,relevance,priority,created_at FROM market_feedback ORDER BY created_at DESC LIMIT 100").all();return json({items:results});}catch{return fail("Feedback unavailable",503);}}
 if(p==="/api/intake"&&m==="POST"){try{const x=validateIntake(await body(req));if(!env.DB)return fail("Intake unavailable; please retry",503);if(!await limit(req,env))return fail("Too many requests",429);const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.batch([env.DB.prepare("INSERT INTO intake(id,kind,email,name,company,country,detail,consent_version,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,x.kind,x.email,x.name,x.company,x.country,x.detail,x.consent_version,now),env.DB.prepare("INSERT INTO audit VALUES(?,?,?,?)").bind(crypto.randomUUID(),"intake.created",id,now)]);return json({id,status:"received"},201);}catch(e){if(e instanceof SyntaxError||/^Invalid|^Select|^Request/.test(e.message))return fail("Invalid form; check your entries");return fail("Unable to save request; please retry",503);}}
 const dealRoute=await dealRoom(req,env,p,m);if(dealRoute)return dealRoute;
 const passportRoute=await passport(req,env,p,m);if(passportRoute)return passportRoute;
 const careRoute=await care(req,env,p,m);if(careRoute)return careRoute;
 const routed=await platform(req,env,p,m);if(routed)return routed;
 if(p==="/api/admin/intake"&&m==="GET"){if(!admin(req,env))return fail("Unauthorized",401);const {results}=await env.DB.prepare("SELECT * FROM intake ORDER BY created_at DESC LIMIT 100").all();return json({items:results});}
 return fail("Not found",404);
},async scheduled(_event,env){if(env.DB)await env.DB.prepare("DELETE FROM intake_limits WHERE expires_at < ?").bind(Date.now()).run();await pruneGenesisAuth(env);}};

export default worker;
