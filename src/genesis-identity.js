import {createHash,randomBytes} from "node:crypto";
export const digest=x=>createHash("sha256").update(x).digest("hex");
export const randomKey=()=>randomBytes(32).toString("hex");
export const validKey=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function normalizeEmail(x){if(typeof x!=="string")throw Error("Invalid email");const v=x.trim().toLowerCase();if(v.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error("Invalid email");return v;}
export function authBucket(kind,value,now=Date.now()){return digest(kind+":"+String(value)+":"+Math.floor(now/3600000));}
export function emailConfigured(env){return Boolean(env.REALBRIDGE_EMAIL_API_KEY&&env.REALBRIDGE_EMAIL_FROM);}
export async function deliverCode(email,code,env,send=fetch){
 const response=await send("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.REALBRIDGE_EMAIL_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.REALBRIDGE_EMAIL_FROM,to:[email],subject:"Your REALBRIDGE access code",text:"Your one-time REALBRIDGE access code is:\n\n"+code+"\n\nIt expires in 15 minutes. Enter it only on the REALBRIDGE website. If you did not request this, ignore this email. Never share the code."}),signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error("Delivery unavailable");
}
