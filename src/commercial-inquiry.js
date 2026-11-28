import {createHash,timingSafeEqual} from "node:crypto";
const transitions=Object.freeze({new:["contacted","closed_lost"],contacted:["qualified","closed_lost"],qualified:["meeting","proposal","closed_lost"],meeting:["proposal","qualified","closed_lost"],proposal:["contracted","meeting","closed_lost"],contracted:[],closed_lost:[]});
export const statuses=Object.freeze(Object.keys(transitions));
export const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const key=/^[A-Za-z0-9_-]{16,80}$/;
const actor=/^[A-Za-z0-9_-]{1,80}$/;
const digest=v=>createHash("sha256").update(v).digest("hex");
export function authenticateOperator(header,registry,now=Date.now()){
 const raw=typeof header==="string"?header.match(/^Bearer ([A-Za-z0-9_-]{32,256})$/)?.[1]:null;
 if(!raw)return null;
 let entries;try{entries=JSON.parse(registry||"[]");}catch{return null;}
 if(!Array.isArray(entries))return null;
 const h=Buffer.from(digest(raw),"hex");
 return entries.find(p=>p&&actor.test(p.id||"")&&Array.isArray(p.scopes)&&p.scopes.includes("inquiry:manage")&&Date.parse(p.expires_at)>now&&typeof p.token_sha256==="string"&&/^[a-f0-9]{64}$/.test(p.token_sha256)&&timingSafeEqual(h,Buffer.from(p.token_sha256,"hex")))||null;
}
export function validateTransition(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).some(k=>!["inquiry_id","request_id","expected_version","from_status","to_status","assigned_owner","next_action","next_action_at","evidence_ref"].includes(k)))throw Error("Invalid transition");
 if(typeof x.inquiry_id!=="string"||!uuid.test(x.inquiry_id)||typeof x.request_id!=="string"||!key.test(x.request_id)||!Number.isSafeInteger(x.expected_version)||x.expected_version<1||x.expected_version>=2147483647||!statuses.includes(x.from_status)||!transitions[x.from_status].includes(x.to_status))throw Error("Invalid transition");
 const str=(k,min,max)=>{if(typeof x[k]!=="string"||x[k].trim().length<min||x[k].trim().length>max)throw Error("Invalid "+k);return x[k].trim();};
 const terminal=["contracted","closed_lost"].includes(x.to_status);
 const owner=str("assigned_owner",1,100),next=str("next_action",1,500),evidence=str("evidence_ref",1,500);
 let due=null;
 if(x.next_action_at!==null&&x.next_action_at!==undefined){if(typeof x.next_action_at!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(x.next_action_at)||!Number.isFinite(Date.parse(x.next_action_at)))throw Error("Invalid next_action_at");due=new Date(x.next_action_at).toISOString();}
 if(!terminal&&!due)throw Error("A next action date is required");
 return {inquiry_id:x.inquiry_id.toLowerCase(),request_id:x.request_id,expected_version:x.expected_version,from_status:x.from_status,to_status:x.to_status,assigned_owner:owner,next_action:next,next_action_at:due,evidence_ref:evidence};
}
export function isReplay(row,x){
 return row.from_status===x.from_status&&row.to_status===x.to_status&&Number(row.resulting_version)===x.expected_version+1&&row.assigned_owner===x.assigned_owner&&row.next_action===x.next_action&&row.evidence_ref===x.evidence_ref&&(row.next_action_at?new Date(row.next_action_at).toISOString():null)===x.next_action_at;
}

export function commercialSummary(rows,asOf){
 const by_status=Object.fromEntries(statuses.map(s=>[s,0]));
 let total=0,unassigned=0,overdue=0,unknown_status=0;
 for(const row of rows){
  const n=Number(row.total),u=Number(row.unassigned),o=Number(row.overdue);
  if(![n,u,o].every(v=>Number.isSafeInteger(v)&&v>=0)||u>n||o>n)throw Error("Invalid summary counts");
  total+=n;unassigned+=u;overdue+=o;
  if(Object.hasOwn(by_status,row.status))by_status[row.status]+=n;else unknown_status+=n;
 }
 return {as_of:asOf,by_status,total,open:total-by_status.contracted-by_status.closed_lost,unassigned_open:unassigned,overdue_open:overdue,unknown_status,real_investing:false,notice:"Workflow counts, not verified signatures, payments or investment totals"};
}
