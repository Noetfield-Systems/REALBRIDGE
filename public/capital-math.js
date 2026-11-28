// Integer CAD cents; illustrative planning, not investment advice or actual offering terms.
export function cents(value){
 if(typeof value!=="string"||!/^\d{1,8}(\.\d{1,2})?$/.test(value))throw Error("Enter CAD amounts with at most two decimal places.");
 const [whole,fraction=""]=value.split(".");return Number(whole)*100+Number(fraction.padEnd(2,"0"));
}
function integer(value,min,max,label){if(typeof value!=="string"||!/^\d{1,5}$/.test(value))throw Error("Enter valid "+label+".");const n=Number(value);if(n<min||n>max)throw Error("Enter "+label+" within the stated range.");return n;}
function rounded(n,d){return Number((n+d/2n)/d);}
export function scenario(input){
 const target=cents(input.target),pre=cents(input.preMoney);
 if(target<=0||pre<=0)throw Error("Capital target and assumed pre-money value must be positive.");
 const rate=integer(input.annualBps,0,10000,"annual rate (0–10000 bps)"),months=integer(input.months,1,120,"months (1–120)"),cap=integer(input.capBps,10000,30000,"revenue-share cap (10000–30000 bps)");
 const post=target+pre;
 const dilutionBps=rounded(BigInt(target)*10000n,BigInt(post));
 const interest=rounded(BigInt(target)*BigInt(rate)*BigInt(months),120000n);
 const capped=rounded(BigInt(target)*BigInt(cap),10000n);
 return {mode:"illustrative",target,post,dilutionBps,interest,debtTotal:target+interest,capped,months,rate,cap};
}
