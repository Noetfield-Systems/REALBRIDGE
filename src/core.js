export const SAMPLE = Object.freeze({id:"sandbox-coffee",name:"Illustrative Vancouver Coffee Expansion",sector:"Food & beverage",country:"Canada",instrument:"Illustrative equity",description:"A fictional example of an expansion financing. No underlying issuer or available security.",target_minor:25000000,min_minor:10000,currency:"CAD",state:"sandbox",terms_version:"demo-v1",evidence:[{label:"Business identity",level:"Illustrative",detail:"Not verified; fictional issuer"},{label:"Financial statements",level:"Not available",detail:"No real financial statements"},{label:"Economic rights",level:"Simulation",detail:"No enforceable rights are created"}]});
export const CONSENT="preview-v1";
export function validateIntake(x){
 if(!x||typeof x!=="object") throw Error("Invalid request");
 const out={}; for(const [key,min,max] of [["name",2,120],["email",5,254],["country",2,80],["company",0,150],["detail",0,2000]]){const v=x[key]??"";if(typeof v!=="string"||v.trim().length<min||v.trim().length>max)throw Error("Invalid "+key);out[key]=v.trim();}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Error("Invalid email");
 if(!["issuer","investor","partner"].includes(x.kind)||x.consent!==true)throw Error("Select a role and consent");
 return {...out,kind:x.kind,consent_version:CONSENT};
}
export function previewQuote(amount,now=Date.now()){
 if(typeof amount!=="string"||!/^\d{1,7}(\.\d{1,2})?$/.test(amount))throw Error("Enter an amount in CAD");
 const [whole,frac=""]=amount.split(".");const minor=Number(whole)*100+Number(frac.padEnd(2,"0"));
 if(minor<SAMPLE.min_minor||minor>SAMPLE.target_minor)throw Error("Amount outside sandbox limits");
 return {amount_minor:minor,fee_minor:0,currency:"CAD",expires_at:now+300000,terms_version:SAMPLE.terms_version,mode:"sandbox"};
}
export function demoTransition(s,event,now=Date.now()){
 if(!s||s.mode!=="sandbox")throw Error("Sandbox only");
 if(s.state==="quoted"&&event==="acknowledge"&&now<s.expires_at)return {...s,state:"acknowledged"};
 if(s.state==="acknowledged"&&event==="simulate"&&now<s.expires_at)return {...s,state:"simulated",receipt:"SIM-"+crypto.randomUUID(),legal_rights:false,real_payment:false};
 throw Error("Invalid or expired state");
}
