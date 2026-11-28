// Bridge Fetch API requests to the existing serverless handler contract, without global env mutation.
const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const failure=(message,status)=>new Response(JSON.stringify({error:message}),{status,headers});
async function readBody(request,max=48000){if(!request.body)return "";const r=request.body.getReader();let n=0;const chunks=[];try{while(true){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>max){await r.cancel();throw Error("Request too large");}chunks.push(value);}}finally{r.releaseLock();}const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength;}return new TextDecoder().decode(all);}
export async function invokeJsonHandler(request,env,handler){
 const url=new URL(request.url);const query=Object.create(null);for(const [k,v] of url.searchParams){if(Object.hasOwn(query,k))return failure("Duplicate query parameter",400);query[k]=v;}
 const h=Object.fromEntries(request.headers);h.host=url.host;
 // Ignore caller-provided proxy headers; Worker supplies CF-Connecting-IP.
 delete h["x-forwarded-for"];delete h["x-vercel-forwarded-for"];h["x-forwarded-for"]=request.headers.get("CF-Connecting-IP")||"unknown";
 let body;try{body=await readBody(request);}catch{return failure("Request too large",413);}
 let code=200,response;const out=new Headers(headers);const res={setHeader(k,v){out.set(k,String(v));return res;},status(s){code=s;return res;},json(x){response=new Response(JSON.stringify(x),{status:code,headers:out});return response;}};
 try{await handler({method:request.method,headers:h,query,body},res,env);return response||failure("Handler did not return JSON",502);}catch{return failure("Service unavailable or unconfirmed",503);}
}
