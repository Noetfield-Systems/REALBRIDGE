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
