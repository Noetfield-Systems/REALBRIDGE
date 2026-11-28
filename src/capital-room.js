import {randomBytes,createHash} from "node:crypto";
export const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const hashKey=x=>createHash("sha256").update(x).digest("hex");
export const grantKey=()=>randomBytes(32).toString("hex");
export function roomToken(header){return typeof header==="string"?header.match(/^Bearer ([a-f0-9]{64})$/)?.[1]||null:null;}
const s=(x,min,max)=>{if(typeof x!=="string"||x.trim().length<min||x.length>max)throw Error("Invalid field");return x.trim();};
export function documentInput(x){if(!x||typeof x.published!=="boolean"||x.id!=null&&!uuid.test(x.id)||x.id!=null&&(!Number.isSafeInteger(x.version)||x.version<1))throw Error("Invalid document");return {id:x.id||null,version:x.version||null,title:s(x.title,3,160),body:s(x.body,10,30000),published:x.published};}
export function grantInput(x){if(!x||!uuid.test(x.inquiry_id)||!Number.isInteger(x.days)||x.days<1||x.days>30)throw Error("Invalid grant");return {inquiry_id:x.inquiry_id,days:x.days};}
