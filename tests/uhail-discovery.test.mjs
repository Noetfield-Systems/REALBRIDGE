import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate} from './fixtures/uhail-validator.mjs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const parse=p=>JSON.parse(read(p));
test('UHAIL manifest validates with pinned governance validator',()=>assert.deepEqual(validate(parse('.well-known/uhail.json')),[]));
test('advertised operations map to actual Vercel rewrites and JSON fixtures',()=>{
 const manifest=parse('.well-known/uhail.json'),api=parse('openapi.json'),config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 const operations=Object.entries(api.paths);
 const openapiCaps=manifest.capabilities.filter(c=>c.interface.endsWith('/openapi.json'));
 assert.equal(openapiCaps.length,operations.length);
 for(const c of openapiCaps){
  const match=operations.find(([,v])=>v.get?.operationId===c.operation);
  assert.ok(match);assert.equal(c.effect,'read');
  if(match[0]==='/api/p0-inquiry'){
   const source=readFileSync(new URL('../api/p0-inquiry.js',import.meta.url),'utf8');
   assert.ok(source.includes('ready:true'));assert.ok(match[1].get.responses['503']);continue;
  }
  const rewrite=config.rewrites.find(r=>r.source===match[0]);assert.ok(rewrite);
  const data=parse(rewrite.destination.slice(1));
  const schema=match[1].get.responses['200'].content['application/json'].schema;
  for(const k of schema.required??[])assert.ok(Object.hasOwn(data,k));
 }
 assert.equal(parse('preview/health.json').live_investing,false);
 const mcp=manifest.capabilities.filter(c=>c.interface.endsWith('/api/mcp'));assert.equal(mcp.length,4);
 assert.equal(parse('preview/testnet.json').real_investing,false);
 assert.deepEqual(parse('preview/offers.json').offers,[]);
});
test('crawlable regional content linked from briefing and sitemap',()=>{
 const briefing=read('briefing.html'),sitemap=read('sitemap.xml');
 for(const page of ['briefing.html','dubai.html','gcc.html']){
  assert.ok(sitemap.includes('/'+page)); const html=read(page);
  assert.match(html,/rel="canonical"/); assert.match(html,/application\/ld\+json/);
  if(page!=='briefing.html'){assert.ok(briefing.includes('/'+page));assert.match(html,/lang="ar" dir="rtl"/);}
 }
 assert.match(read('robots.txt'),/Sitemap:/);assert.match(read('llms.txt'),/openapi\.json/);
});

test('secondary capabilities link to canonical UHAIL and inquiry readiness',()=>{const caps=parse('realbridge-capabilities.json');assert.equal(caps.discovery.uhail,'/.well-known/uhail.json');assert.equal(parse('preview/health.json').professional_inquiry_status,'/api/p0-inquiry');assert.ok(caps.public_read.some(x=>x.path==='/api/p0-inquiry'));assert.ok(!parse('.well-known/uhail.json').profiles.includes('action'));});
