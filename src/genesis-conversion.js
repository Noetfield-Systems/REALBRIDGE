const roles={"venture-investor":"funding",partner:"partner",advisor:"partner",scout:"partner",growth:"partner",cofounder:"other",contributor:"other",researcher:"other","agent-operator":"other",ambassador:"other"};
export function audienceFor(role){return Object.hasOwn(roles,role)?roles[role]:null;}
export function conversionInput(x,now=Date.now()){
 const s=(v,min,max)=>{if(typeof v!=="string"||v.trim().length<min||v.trim().length>max)throw Error("Invalid field");return v.trim();};
 if(!x||typeof x.member_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x.member_id))throw Error("Invalid member");
 const due=s(x.next_action_at,10,40);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(due)||!Number.isFinite(Date.parse(due))||Date.parse(due)<now-60000)throw Error("Future UTC follow-up required");
 return {member_id:x.member_id.toLowerCase(),owner:s(x.owner,1,100),next_action:s(x.next_action,5,500),next_action_at:new Date(due).toISOString(),evidence_ref:s(x.evidence_ref,8,500)};
}
