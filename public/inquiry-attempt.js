// In-memory retry identity only. No PII or form data is persisted in browser storage.
export function inquiryAttempt(){
 let prior=null;
 return {prepare(payload){
  const signature=JSON.stringify(payload);
  if(!prior||prior.signature!==signature)prior={signature,id:crypto.randomUUID()};
  return {...payload,submission_id:prior.id};
 },clear(){prior=null;}};
}
