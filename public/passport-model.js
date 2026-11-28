// Public evidence contract. No promise of legal ownership, identity verification or returns.
export const SECTIONS=Object.freeze([
 ["identity","Issuer and legal structure"],["operator","Operator and responsibility"],
 ["rights","Economic rights and instrument"],["use_of_capital","Use of proceeds"],
 ["financials","Financial evidence and reporting"],["fees","Fees and costs"],
 ["risk","Material risks and conflicts"],["exit","Transfer, exit and liquidity"],
 ["settlement","Settlement and allocation"],["documents","Offering documentation"]
]);
const levels=new Set(["not_available","issuer_reported","document_reviewed","reconciled","audited"]);
const text=(v,max)=>{if(typeof v!=="string"||!v.trim()||v.trim().length>max)throw Error("Invalid passport text");return v.trim();};
function date(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function validatePassport(input,{reviewer=false,today=new Date().toISOString().slice(0,10)}={}){
 if(!input||typeof input!=="object"||Array.isArray(input)||!Array.isArray(input.items)||input.items.length>SECTIONS.length||Object.keys(input).some(k=>k!=="items"))throw Error("Invalid passport");
 const seen=new Set();
 const items=input.items.map(x=>{
   if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).some(k=>!["key","level","summary","source","as_of"].includes(k))||!SECTIONS.some(s=>s[0]===x.key)||seen.has(x.key)||!levels.has(x.level))throw Error("Invalid passport section");
   seen.add(x.key);
   if(!reviewer&&!["issuer_reported","not_available"].includes(x.level))throw Error("Issuer cannot assign review or assurance levels");
   // Reconciled and audited labels need future authenticated evidence/assurance integration.
   if(["reconciled","audited"].includes(x.level))throw Error("Assurance integration not available");
   const summary=text(x.summary,1200);
   if(x.level==="not_available"){if(x.source||x.as_of)throw Error("Unavailable evidence cannot have source or date");return {key:x.key,level:x.level,summary,source:null,as_of:null};}
   const source=text(x.source,200);
   if(!date(x.as_of)||x.as_of>today)throw Error("Invalid evidence date");
   return {key:x.key,level:x.level,summary,source,as_of:x.as_of};
 });
 return {items};
}
export function passportProjection(offer,revision=null){
 const supplied=new Map((revision?.items||[]).map(x=>[x.key,x]));
 return {schema_version:1,offer_id:offer.id,business_name:offer.name,sector:offer.sector,country:offer.country,instrument:offer.instrument,mode:"public_preview",live_investing:false,revision:revision?.revision??null,published_at:revision?.published_at??null,terms_version:offer.terms_version??null,items:SECTIONS.map(([key,label])=>({key,label,...(supplied.get(key)||{level:"not_available",summary:"No public evidence available for this section.",source:null,as_of:null})})),notice:"Preview only. Evidence labels describe the scope of information, not investment approval, safety or legal title."};
}
export function fictionalPassport(){
 const descriptions={identity:"Fictional Canadian coffee expansion. No real registered issuer.",operator:"No operator appointed; this illustrates the responsibility field.",rights:"Example equity structure only. No actual shares, claims, voting or economic rights.",use_of_capital:"Example: equipment and fit-out. Not a financing request.",financials:"No real financial statements, verified revenue, audited data or forecasts.",fees:"No actual fees. Example checkout uses zero simulated fees.",risk:"Private investment may lose all capital. The example does not estimate returns.",exit:"No transfer, redemption or liquidity exists in this demonstration.",settlement:"Simulated receipt only. No funds or legal allocation.",documents:"No subscription agreement or offering document for this fictional business."};
 return {schema_version:1,offer_id:"sandbox-coffee",business_name:"Illustrative Vancouver Coffee Expansion",sector:"Food & beverage",country:"Canada",instrument:"Illustrative equity",mode:"sandbox",live_investing:false,revision:null,published_at:null,terms_version:"demo-v1",items:SECTIONS.map(([key,label])=>({key,label,level:"not_available",summary:descriptions[key],source:null,as_of:null})),notice:"Fictional example; no actual issuer, financial evidence or investable rights."};
}
