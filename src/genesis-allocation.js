import {createHash} from "node:crypto";
const h=b=>createHash("sha256").update(b).digest("hex");
const hex=(x,n)=>{if(typeof x!=="string"||!new RegExp("^0x[0-9a-fA-F]{"+n*2+"}$").test(x))throw Error("Invalid hex");return x.slice(2).toLowerCase();};
const amount=x=>{if(typeof x!=="string"||!/^(0|[1-9][0-9]{0,77})$/.test(x))throw Error("Invalid integer");const n=BigInt(x);if(n>=2n**256n)throw Error("Integer overflow");return n;};
export function leaf(campaign,wallet,allocation){return h(Buffer.from(hex(campaign,32)+hex(wallet,20)+amount(allocation).toString(16).padStart(64,"0"),"hex"));}
const pair=(a,b)=>h(Buffer.from([a,b].sort().join(""),"hex"));
export function simulate({campaign,budget,max_per_wallet,participants}){
 hex(campaign,32);const total=amount(budget),cap=amount(max_per_wallet);if(total===0n||cap===0n||cap>total||!Array.isArray(participants)||participants.length>10000)throw Error("Invalid scenario");
 const seen=new Set();const eligible=[];
 for(const p of participants){const wallet="0x"+hex(p.wallet,20);if(/^0x0{40}$/.test(wallet)||seen.has(wallet))throw Error("Duplicate or zero wallet");seen.add(wallet);if(p.verified!==true)continue;const w=amount(p.weight);if(w>0n)eligible.push({wallet,w});}
 eligible.sort((a,b)=>a.wallet.localeCompare(b.wallet));const sum=eligible.reduce((s,p)=>s+p.w,0n);
 const rows=eligible.map(p=>{const share=total*p.w/sum;return {wallet:p.wallet,allocation:(share>cap?cap:share).toString()};}).filter(p=>p.allocation!=="0");
 const leaves=rows.map(p=>leaf(campaign,p.wallet,p.allocation));const layers=[leaves];while(layers.at(-1).length>1){const prev=layers.at(-1),next=[];for(let i=0;i<prev.length;i+=2)next.push(i+1<prev.length?pair(prev[i],prev[i+1]):prev[i]);layers.push(next);}
 const proofs=rows.map((p,i)=>{const proof=[];let k=i;for(const layer of layers.slice(0,-1)){const other=k^1;if(other<layer.length)proof.push("0x"+layer[other]);k=Math.floor(k/2);}return {...p,proof};});
 const assigned=rows.reduce((s,p)=>s+BigInt(p.allocation),0n);return {mode:"testnet-simulation",campaign,root:leaves.length?"0x"+layers.at(-1)[0]:null,assigned:assigned.toString(),unallocated:(total-assigned).toString(),rows:proofs,token_entitlement:false};
}
export function verifyProof(campaign,wallet,allocation,proof,root){let n=leaf(campaign,wallet,allocation);for(const p of proof)n=pair(n,hex(p,32));return n===hex(root,32);}
