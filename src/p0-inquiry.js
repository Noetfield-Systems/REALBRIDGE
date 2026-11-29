const choices=new Set(["funding","partner","investor","issuer","other"]);export function validateInquiry(x){if(!x||typeof x!=="object"||Array.isArray(x)||x.consent!==true||x.website||!choices.has(x.audience))throw Error("Invalid inquiry");const val=(k,max,min=0)=>{const v=x[k];if(v!==undefined&&typeof v!=="string")throw Error("Invalid inquiry");const s=(v||"").trim();if(s.length<min||s.length>max)throw Error("Invalid inquiry");return s;};const email=val("email",254,3).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Invalid email");return {audience:x.audience,name:val("name",120,2),email,company:val("company",150),country:val("country",80),message:val("message",1200),source:choices.has(x.source)?x.source:"direct",consentVersion:"p0-inquiry-v1"};}
/** Optional high-entropy client submission identity, separate from agent keys.
 * No contact data or token is placed in the derived record identifier.
 */
export function submissionKey(input){
 const k=input?.submission_id;
 if(k===undefined)return null;
 if(typeof k!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(k))throw Error("Invalid submission identity");
 return k.toLowerCase();
}
export async function publicInquiryId(key){
 if(!key)return crypto.randomUUID();
 const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("realbridge:public-inquiry:v1:"+key));
 const bytes=new Uint8Array(raw).slice(0,16);
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const h=Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-");
}
export function sameInquiry(row,x){
 return !!row&&row.audience===x.audience&&row.name===x.name&&row.email===x.email&&row.company===x.company&&row.country===x.country&&(row.message??row.detail)===x.message&&row.source===x.source&&row.consent_version===x.consentVersion;
}
