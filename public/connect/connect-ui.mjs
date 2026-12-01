import {createConnectBundle,CLIENTS,copyConnectPrompt} from './connect.mjs';
const $=id=>document.getElementById(id);
const labels={'chatgpt':'ChatGPT','claude':'Claude','claude-code':'Claude Code','cursor':'Cursor','codex':'Codex','generic':'Other assistant'};
let manifest,bundle;
function report(s){$('status').textContent=s}
function render(){
 bundle=null;$('copy').disabled=true;$('copy-config').hidden=true;$('config').hidden=true;$('prompt').value='';
 try{
 const cap=manifest.capabilities.find(c=>c.id===$('capability').value);
 bundle=createConnectBundle(manifest,{origin:location.origin,client:$('client').value,capabilityId:cap.id,goal:$('goal').value});
 $('details').textContent=[cap.description,cap.effect?'Effect: '+cap.effect:'',cap.auth?'Access: '+cap.auth:''].filter(Boolean).join(' · ');
 $('setup').textContent=bundle.setup;$('prompt').value=bundle.prompt;$('config').textContent=bundle.config||'';$('config').hidden=!bundle.config;$('copy-config').hidden=!bundle.config;$('copy').disabled=false;report('Ready to copy · connection not yet established.');
 }catch(e){report(e.message)}
}
async function boot(){
 try{
 const r=await fetch('/.well-known/uhail.json',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error('Discovery unavailable');
 manifest=await r.json();
 if(manifest.uhailVersion!=='1.0.0'||!Array.isArray(manifest.capabilities)||!manifest.capabilities.length||new URL(manifest.product.url).origin!==location.origin)throw Error('Unverified or incompatible manifest');
 for(const client of CLIENTS){const o=new Option(labels[client],client);$('client').add(o)}
 for(const c of manifest.capabilities){if(!c.id||!c.interface||!c.operation)continue;const o=new Option(c.description||c.id,c.id);$('capability').add(o)}
 if(!$('capability').options.length)throw Error('No declared operations');
 const query=new URLSearchParams(location.search).get('capability');
 if(query&&[...$('capability').options].some(o=>o.value===query))$('capability').value=query;
 for(const id of ['client','capability','goal'])$(id).addEventListener('input',render);
 $('copy').addEventListener('click',async()=>{if(!bundle)return;try{await copyConnectPrompt(bundle);report('Prompt copied. Paste it into your assistant.')}catch{$('prompt').focus();$('prompt').select();report('Clipboard unavailable. Copy the selected text manually.')}});
 $('copy-config').addEventListener('click',async()=>{if(!bundle?.config)return;try{await navigator.clipboard.writeText(bundle.config);report('Configuration copied. Install it in your assistant.')}catch{report('Select and copy the configuration manually.')}});
 render();
 }catch(e){report('Unable to load declared capabilities. Use the human service link. '+e.message)}
}
boot();

/* Execute the same public contract advertised to external agents. */
import {executePublicCapability,publicJourney} from './connect.mjs';
const lab=document.createElement('section');lab.className='panel uhail-live-lab';lab.setAttribute('aria-labelledby','live-title');
lab.innerHTML='<div class="kicker">Live execution / native tools</div><h2 id="live-title">Run it here.</h2><p>Execute a declared public operation against the actual product, not a simulated response. No external AI installation is needed for this protocol test.</p><label for="live-args">Tool arguments (JSON object)</label><textarea id="live-args" rows="3">{}</textarea><button id="live-run" disabled>Execute selected capability ↗</button><button id="live-journey" disabled>Run product verification journey</button><button id="live-cancel" hidden>Stop read requests</button><p id="live-status" role="status" aria-live="polite">Loading capabilities…</p><ol id="live-trace" aria-label="Execution trace"></ol><details open><summary>Actual tool output & client evidence</summary><pre id="live-result" tabindex="0"></pre></details><button id="live-copy" disabled>Copy execution evidence</button><p>Client-observed response and SHA-256 digest, not a server-signed receipt, investment, order, or payment.</p>';
$('status').closest('.panel').after(lab);
const L=id=>document.getElementById('live-'+id);
let active=null,evidence=null;
const plans={realbridge:['catalog.list','mcp.catalog','mcp.inquiry'],veridcode:['platform.status','studio.status'],noetfield:['corporate.discover','intake.status']};
function availability(){const c=manifest?.capabilities?.find(x=>x.id===$('capability').value);L('run').disabled=!!active||!c||c.effect!=='read'||c.auth!=='public';L('journey').disabled=!!active||!plans[manifest?.product?.id];if(!active&&c&&L('status').textContent==='Loading capabilities…')L('status').textContent='Ready. Select a capability and run a live request.';L('cancel').hidden=!active}
const observer=new MutationObserver(()=>{if($('capability').value==='mcp.quote'&&L('args').value==='{}')L('args').value='{"amount":"100"}';availability()});observer.observe($('capability'),{childList:true});$('capability').addEventListener('change',()=>{L('args').value=$('capability').value==='mcp.quote'?'{"amount":"100"}':'{}';availability()});
async function execute(journey){
 if(active)return;
 let args;try{args=JSON.parse(L('args').value);if(!args||Array.isArray(args)||typeof args!=='object')throw Error('Expected object')}catch{L('status').textContent='Enter a valid JSON object.';return}
 const ids=journey?plans[manifest.product.id]:[$('capability').value];
 active=new AbortController();availability();L('trace').textContent='';L('result').textContent='';L('copy').disabled=true;evidence=null;L('status').textContent='Executing live requests…';
 const results=[];
 try{
  for(const c of publicJourney(manifest,ids)){
   if(active.signal.aborted)throw Error('Cancelled');
   const result=await executePublicCapability(manifest,{origin:location.origin,capabilityId:c.id,args:journey?{}:args,signal:active.signal,onStep:s=>{const li=document.createElement('li');li.textContent=c.id+' · '+s.phase+' · '+s.status+' · '+s.elapsedMs+' ms'+(s.httpStatus?' · HTTP '+s.httpStatus:'')+(s.message?' · '+s.message:'');L('trace').append(li)}});
   results.push(result);L('result').textContent=JSON.stringify(results,null,2);if(result.status!=='response_received')break;
  }
  let parity=null;if(journey&&manifest.product.id==='realbridge'&&results.length>=2&&results.slice(0,2).every(r=>r.status==='response_received')){const a=results[0].output?.offers,b=results[1].output?.offers;parity={catalogParity:Array.isArray(a)&&Array.isArray(b)?JSON.stringify(a)===JSON.stringify(b):null,scope:'public preview catalog only'}}
  const completed=results.length===ids.length&&results.every(r=>r.status==='response_received');
  evidence={journey:ids,status:completed?'responses_received':'incomplete',parity,results};
  L('result').textContent=JSON.stringify(evidence,null,2);L('status').textContent=completed?'Live responses received: '+results.length+'/'+ids.length+(parity?' · catalog parity: '+String(parity.catalogParity):''):'Journey incomplete; inspect actual response and trace.';L('copy').disabled=false;
 }catch(e){L('status').textContent=e.message}
 finally{active=null;availability()}
}
L('run').addEventListener('click',()=>execute(false));L('journey').addEventListener('click',()=>execute(true));L('cancel').addEventListener('click',()=>active?.abort());L('copy').addEventListener('click',async()=>{if(!evidence)return;try{await navigator.clipboard.writeText(JSON.stringify(evidence,null,2));L('status').textContent='Execution evidence copied'}catch{L('status').textContent='Select and copy the actual evidence manually.'}});availability();
