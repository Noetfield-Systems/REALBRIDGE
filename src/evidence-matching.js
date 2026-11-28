import {SECTIONS} from "../public/passport-model.js";
const norm=v=>typeof v==="string"?v.trim().toLowerCase():"";
export function evidenceCoverage(passport){
 if(passport?.mode!=="public_preview"||!Array.isArray(passport.items))throw Error("Public passport required");
 const byKey=new Map(passport.items.map(i=>[i.key,i]));
 const sections=SECTIONS.map(([key,label])=>{
  const i=byKey.get(key);
  return {key,label,level:i?.level||"not_available",source:i?.source||null,as_of:i?.as_of||null};
 });
 return {offer_id:passport.offer_id,revision:passport.revision,terms_version:passport.terms_version,sections,missing:sections.filter(i=>i.level==="not_available").map(i=>i.key),issuer_reported:sections.filter(i=>i.level==="issuer_reported").map(i=>i.key),document_reviewed:sections.filter(i=>i.level==="document_reviewed").map(i=>i.key),mode:"public_preview",live_investing:false,notice:"Evidence coverage only; not independent verification, suitability, investment recommendation or approval."};
}
export function matchPreviews(catalog,criteria){
 if(!Array.isArray(catalog?.offers)||catalog.mode!=="preview")throw Error("Public preview catalog required");
 const currency=norm(criteria.currency),sector=norm(criteria.sector),country=norm(criteria.country);
 if(!/^[a-z]{3}$/.test(currency)||(!sector&&!country))throw Error("Currency and at least one sector or country required");
 const raw=criteria.amount;
 if(typeof raw!=="string"||!/^\d{1,9}(\.\d{1,2})?$/.test(raw))throw Error("Invalid amount");
 const [whole,frac=""]=raw.split(".");const amount=Number(whole)*100+Number(frac.padEnd(2,"0"));
 if(!Number.isSafeInteger(amount)||amount<=0)throw Error("Invalid amount");
 const matches=[],excluded={not_preview:0,currency:0,sector:0,country:0,amount:0,missing_data:0};
 for(const o of catalog.offers){
  if(o?.state!=="public_preview"){excluded.not_preview++;continue;}
  if(typeof o.id!=="string"||!norm(o.currency)||!norm(o.sector)||!norm(o.country)||!Number.isSafeInteger(o.min_minor)||!Number.isSafeInteger(o.target_minor)||o.min_minor<=0||o.target_minor<o.min_minor){excluded.missing_data++;continue;}
  if(norm(o.currency)!==currency){excluded.currency++;continue;}
  if(sector&&norm(o.sector)!==sector){excluded.sector++;continue;}
  if(country&&norm(o.country)!==country){excluded.country++;continue;}
  if(amount<o.min_minor||amount>o.target_minor){excluded.amount++;continue;}
  matches.push({offer_id:o.id,business_name:o.name,sector:o.sector,country:o.country,currency:o.currency,proposed_min_minor:o.min_minor,proposed_target_minor:o.target_minor,terms_version:o.terms_version??null,matched_filters:["currency","proposed_amount_range",...(sector?["sector"]:[]),...(country?["country"]:[])]});
 }
 matches.sort((a,b)=>a.offer_id<b.offer_id?-1:a.offer_id>b.offer_id?1:0);
 return {mode:"public_preview",criteria:{currency:currency.toUpperCase(),sector:criteria.sector?.trim()||null,country:criteria.country?.trim()||null,amount_minor:amount},examined:catalog.offers.length,matches,excluded,catalog_may_be_truncated:catalog.offers.length>=100,live_investing:false,notice:"Exact research filters on published previews only. No suitability, eligibility, ranking, investment advice or executable offer."};
}
