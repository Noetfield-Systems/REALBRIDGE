// Pure arithmetic and evidence comparison. Does not verify RPC, signatures, legal rights or payments.
const MAX_UINT=(1n<<256n)-1n;
const hash=/^0x[0-9a-fA-F]{64}$/;
const address=/^0x[0-9a-fA-F]{40}$/;
const nonzero=(v,re)=>typeof v==="string"&&re.test(v)&&!/^0x0+$/.test(v);
const same=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.toLowerCase()===b.toLowerCase();
export function uint(v,{positive=false}={}){
 if(typeof v!=="string"||!/^(0|[1-9][0-9]{0,77})$/.test(v))throw Error("Expected canonical integer string");
 const n=BigInt(v);if(n>MAX_UINT||(positive&&n===0n))throw Error("Integer outside range");return n;
}
export function compareMockSettlement(expected,event,{minimumConfirmations=12}={}){
 if(!expected||!event||![31337,84532].includes(expected.chain_id)||!Number.isSafeInteger(minimumConfirmations)||minimumConfirmations<1)throw Error("Testnet evidence required");
 const mismatches=[];
 for(const k of ["instrument_id","terms_hash","order_id"])if(!nonzero(expected[k],hash)||!same(expected[k],event[k]))mismatches.push(k);
 for(const k of ["market","buyer","mock_issuer"])if(!nonzero(expected[k],address)||!same(expected[k],event[k]))mismatches.push(k);
 if(expected.chain_id!==event.chain_id)mismatches.push("chain_id");
 if(!nonzero(event.tx_hash,hash)||!Number.isSafeInteger(event.log_index)||event.log_index<0)mismatches.push("event_identity");
 if(event.receipt_status!=="success"||event.removed!==false)mismatches.push("receipt");
 if(!Number.isSafeInteger(event.confirmations)||event.confirmations<minimumConfirmations)mismatches.push("confirmations");
 const units=uint(expected.units,{positive:true}),price=uint(expected.unit_price,{positive:true}),amount=units*price;
 if(amount>MAX_UINT)throw Error("Amount overflow");
 if(uint(event.units)!==units)mismatches.push("units");
 if(uint(event.mock_amount)!==amount)mismatches.push("mock_amount");
 return {status:mismatches.length?"mismatch":"fields_match",mismatches,expected_mock_amount:amount.toString(),event_key:nonzero(event.tx_hash,hash)&&Number.isSafeInteger(event.log_index)&&event.log_index>=0?expected.chain_id+":"+event.tx_hash.toLowerCase()+":"+event.log_index:null,mode:"testnet",independently_verified:false,real_payment:false,legal_rights:false};
}
export function allocateProRata({pool_minor,positions}){
 const pool=uint(pool_minor);
 if(!Array.isArray(positions)||positions.length<1||positions.length>10000)throw Error("Invalid position snapshot");
 const seen=new Set();
 const list=positions.map(p=>{
  if(typeof p.holder_id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(p.holder_id)||seen.has(p.holder_id))throw Error("Invalid or duplicate holder");
  seen.add(p.holder_id);return {holder_id:p.holder_id,units:uint(p.units,{positive:true})};
 });
 const total=list.reduce((a,p)=>a+p.units,0n);if(total>MAX_UINT)throw Error("Total units overflow");
 const allocations=list.map(p=>({...p,amount:pool*p.units/total,remainder:pool*p.units%total}));
 let residual=pool-allocations.reduce((a,p)=>a+p.amount,0n);
 allocations.sort((a,b)=>a.remainder===b.remainder?(a.holder_id<b.holder_id?-1:1):a.remainder>b.remainder?-1:1);
 for(let i=0;residual>0n;i++,residual--)allocations[i].amount++;
 allocations.sort((a,b)=>a.holder_id<b.holder_id?-1:1);
 return {pool_minor:pool.toString(),total_units:total.toString(),allocations:allocations.map(p=>({holder_id:p.holder_id,units:p.units.toString(),amount_minor:p.amount.toString()})),method:"largest_remainder_v1",mode:"calculation_only",entitlement_verified:false,payment_executed:false};
}
