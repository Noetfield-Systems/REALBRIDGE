export const missions=Object.freeze([
 {id:"product-feedback",title:"Evaluate the marketplace",description:"Provide specific product feedback and reproducible observations.",points:150},
 {id:"rwa-research",title:"Research a real-world asset opportunity",description:"Submit public business research with sources, no confidential data.",points:200},
 {id:"community-content",title:"Create original educational content",description:"Share original factual content without investment promises.",points:200},
 {id:"business-introduction",title:"Identify a business opportunity",description:"Provide a public company URL and factual rationale; no private contact details or securities solicitation.",points:500},
 {id:"agent-integration",title:"Test an AI agent integration",description:"Submit reproducible API feedback without keys or credentials.",points:500}
]);
export const campaignId=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9_-]{0,39}$/.test(x)?x:"direct";
export function aliasInput(x){if(x===null||x==="")return null;if(typeof x!=="string"||!/^[A-Za-z0-9_-]{3,24}$/.test(x))throw Error("Invalid alias");return x;}
export function missionInput(x){const m=missions.find(m=>m.id===x?.mission);if(!m||typeof x.evidence!=="string"||x.evidence.trim().length<30||x.evidence.length>1800)throw Error("Invalid mission evidence");return {mission:m.id,evidence:x.evidence.trim()};}
export function decisionInput(x){if(!x||!["accepted","declined"].includes(x.state)||typeof x.note!=="string"||x.note.trim().length<8||x.note.length>500)throw Error("Invalid review");return {state:x.state,note:x.note.trim()};}
export function utcDay(d=new Date()){return d.toISOString().slice(0,10);}
export function streak(days,now=new Date()){const set=new Set(days),d=new Date(now);d.setUTCHours(0,0,0,0);if(!set.has(utcDay(d)))d.setUTCDate(d.getUTCDate()-1);let n=0;while(set.has(utcDay(d))){n++;d.setUTCDate(d.getUTCDate()-1);}return n;}
