import assert from 'node:assert/strict';
import {validate} from '../tests/fixtures/uhail-validator.mjs';
const origin='https://realbridge-showcase.vercel.app',checks=[];
async function request(path,options={}){const u=new URL(path,origin);assert.equal(u.origin,origin);return fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000),...options});}
async function get(path,type='json'){const r=await request(path);assert.equal(r.status,200,path);assert.ok((r.headers.get('content-type')||'').includes(type),path+' content type');return type==='json'?r.json():r.text();}
let counter=0;
async function rpc(method,params={}){const id=++counter;const r=await request('/api/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})});assert.equal(r.status,200,method);const x=await r.json();assert.equal(x.id,id);assert.ok(!x.error,method+' RPC error');return x.result;}
try {
 const manifest=await get('/.well-known/uhail.json');assert.deepEqual(validate(manifest),[]);assert.equal(manifest.product.id,'realbridge');assert.deepEqual(manifest.profiles,['core']);checks.push('manifest');
 const api=await get('/openapi.json');const sitemap=await get('/sitemap.xml','xml');const robots=await get('/robots.txt','text/plain');await get('/llms.txt','text/plain');assert.ok(robots.includes(origin+'/sitemap.xml'));
 for(const p of ['/briefing.html','/dubai.html','/gcc.html']){const html=await get(p,'text/html');assert.ok(sitemap.includes(origin+p));assert.ok(html.includes('rel="canonical"'));}checks.push('crawl-assets');
 const h=await get('/api/health');assert.equal(h.live_investing,false);const offers=await get('/api/offers');assert.ok(Array.isArray(offers.offers));assert.equal((await get('/api/testnet/config')).real_investing,false);
 const ir=await request('/api/p0-inquiry');assert.ok([200,503].includes(ir.status));const i=await ir.json();assert.equal(i.ready,ir.status===200);checks.push('openapi-reads');
 for(const c of manifest.capabilities.filter(x=>x.interface.endsWith('/openapi.json')))assert.ok(Object.values(api.paths).some(x=>x.get?.operationId===c.operation));
 const init=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'realbridge-release-verifier',version:'1.0.0'}});assert.equal(init.serverInfo.name,'realbridge');assert.equal(init.protocolVersion,'2025-11-25');
 const notice=await request('/api/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})});assert.equal(notice.status,202);
 const list=await rpc('tools/list');const expected=manifest.capabilities.filter(x=>x.interface.endsWith('/api/mcp')).map(x=>x.operation).sort();assert.deepEqual(list.tools.map(x=>x.name).sort(),expected);
 for(const name of expected){const args=name==='preview_sandbox_quote'?{amount:'100'}:{};const value=await rpc('tools/call',{name,arguments:args});assert.ok(!value.isError,name);if(name==='get_inquiry_status')assert.equal(value.structuredContent.ready,i.ready);if(name==='list_business_previews')assert.deepEqual(value.structuredContent.offers,offers.offers);}
 checks.push('mcp-read-tools');
 const card=await get('/.well-known/agent-card.json');assert.equal(card.url,origin+'/api/a2a');assert.equal(card.protocolVersion,'0.3.0');
 const agentApi=await get('/agent-openapi.json');assert.ok(agentApi.paths['/api/agent'].post);
 const discovery=await get('/api/agent');assert.deepEqual(discovery.tools.map(x=>x.name).sort(),expected);
 const hr=await request('/api/agent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'list_business_previews',arguments:{}})});assert.equal(hr.status,200);assert.deepEqual((await hr.json()).offers,offers.offers);
 const ar=await request('/api/a2a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'message/send',params:{message:{kind:'message',role:'user',messageId:'readback-1',parts:[{kind:'data',data:{operation:'list_business_previews',arguments:{}}}]}}})});assert.equal(ar.status,200);const a=await ar.json();assert.equal(a.result.kind,'message');assert.deepEqual(a.result.parts[0].data.offers,offers.offers);checks.push('typed-http','a2a-read');
 console.log(JSON.stringify({stage:'LIVE_DISCOVERED',origin,checks,inquiry_ready:i.ready,auth_verified:false,journey_verified:false,settlement_verified:false,indexing_verified:false}));
}catch(e){console.error(JSON.stringify({stage:'LIVE_READBACK_FAILED',origin,checks,error:String(e.message)}));process.exitCode=1;}
