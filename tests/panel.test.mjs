import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker,{validateEvent,makeView,planMilestones} from '../dist/server/index.js';
import {LocalD1} from '../scripts/local-db.mjs';
const now=Date.parse('2026-12-18T13:00:00Z'), iso=d=>new Date(now-d*86400000).toISOString();
const event=(type,key,data,days=10)=>({type,key,data,occurredAt:iso(days),collectedAt:iso(0),evidence:'test:'+key.replaceAll(':','-')});
const project=event('project','p:1',{projectId:'p1',category:'Sites',origin:'busca',affinity:'alta',coverage:'completa',status:'aberto',observedThrough:iso(0)});
const proposal=event('proposal','pr:1',{projectId:'p1'},10);
const reply=event('message','m:1',{projectId:'p1',role:'cliente',kind:'recusa'},8);
const db=()=>{const d=new LocalD1();d.migrate(readFileSync('drizzle/0000_initial.sql','utf8'));d.migrate(readFileSync('drizzle/0001_collection_evidence.sql','utf8'));return d};
const req=(body,token='test-token')=>new Request('https://test/api/ingest',{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
const batch=(events,id='batch1')=>({schema:1,source:'99freelas',batchId:id,completeness:'completa',collectedAt:iso(0),events});
test('validation rejects unknown fields, invalid authors and missing coverage',()=>{
 assert.equal(validateEvent(project),null);
 assert.ok(validateEvent({...project,data:{...project.data,secret:'x'}}));
 assert.ok(validateEvent({...reply,data:{...reply.data,role:'system'}}));
 assert.ok(validateEvent({...project,data:{...project.data,observedThrough:'bad'}}));
});
test('cohorts exclude immature and partial data; refusal counts as response',()=>{
 const view=makeView([project,proposal,reply],now,{days:30});
 assert.equal(view.total,1);assert.equal(view.metrics.response.n,1);assert.equal(view.metrics.response.den,1);
 assert.equal(view.metrics.accept.rate,null);
 const partial=makeView([{...project,data:{...project.data,coverage:'parcial'}},proposal,reply],now,{days:30});
 assert.equal(partial.metrics.response.den,0);
});
test('cadence cancels A after response and creates B only after substantive manual reply',()=>{
 const manual=event('message','m:2',{projectId:'p1',role:'segundo',kind:'resposta_substancial'},7);
 const view=makeView([project,proposal,reply,manual],now,{days:30});
 assert.equal(view.milestones.filter(m=>m.cycle==='A'&&m.state==='cancelado').length,3);
 assert.equal(view.milestones.filter(m=>m.cycle==='B').length,4);
 assert.equal(view.milestones.find(m=>m.code==='R2').state,'devido');
});
test('ingestion requires token, is idempotent, detects conflicts and preserves revisions',async()=>{
 const DB=db(),env={DB,INGEST_TOKEN:'test-token',DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'test',DEV_ALLOWED_USER_ID:'owner'};
 assert.equal((await worker.fetch(req(batch([project]),''),env)).status,401);
 const send=async b=>{const r=await worker.fetch(req(b),env);return [r.status,await r.json()]};
 let [status,r]=await send(batch([project,proposal]));assert.equal(status,200);assert.equal(r.results[0].status,'criado');
 [,r]=await send(batch([project,proposal]));assert.equal(r.replayed,true);
 [,r]=await send(batch([project,proposal],'batch2'));assert.equal(r.results[0].status,'duplicado');
 const changed={...project,data:{...project.data,category:'Automação'}};
 [,r]=await send(batch([changed],'batch3'));assert.equal(r.results[0].status,'rejeitado');
 [,r]=await send(batch([{...changed,revision:2}],'batch4'));assert.equal(r.results[0].status,'corrigido');
 assert.equal((await send(batch([changed],'batch1')))[0],409);
 const anonymous=await worker.fetch(new Request('https://test/api/dashboard?mode=live'),env);assert.equal(anonymous.status,401);
 const other=await worker.fetch(new Request('https://test/api/dashboard?mode=live',{headers:{'oai-authenticated-user-id':'other'}}),env);assert.equal(other.status,401);
 const live=await worker.fetch(new Request('https://test/api/dashboard?mode=live',{headers:{'oai-authenticated-user-id':'owner'}}),env);
 assert.equal(live.status,200);assert.equal((await live.json()).projects[0].category,'Automação');
 const count=DB.db.prepare('SELECT count(*) AS n FROM event_log').get().n;assert.equal(count,3);
});
test('demo is unavailable and database failures never return synthetic data',async()=>{
 const DB=db(),env={DB,DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'test',DEV_ALLOWED_USER_ID:'owner'};
 const url='https://test/api/dashboard?mode=demo';
 assert.equal((await worker.fetch(new Request(url),env)).status,401);
 assert.equal((await worker.fetch(new Request(url,{headers:{'oai-authenticated-user-id':'owner'}}),env)).status,400);
 assert.equal(DB.db.prepare('SELECT count(*) AS n FROM event_log').get().n,0);
 const unavailable=await worker.fetch(new Request('https://test/api/dashboard',{headers:{'oai-authenticated-user-id':'owner'}}),{...env,DB:null});
 assert.equal(unavailable.status,503);
});
test('isolated ingestion populates dashboard and records real batch synchronization',async()=>{
 const DB=db(),env={DB,INGEST_TOKEN:'test-token',DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'test',DEV_ALLOWED_USER_ID:'owner'};
 const read=()=>worker.fetch(new Request('https://test/api/dashboard',{headers:{'oai-authenticated-user-id':'owner'}}),env);
 let v=await (await read()).json();assert.equal(v.hasCollection,false);assert.equal(v.lastSyncAt,null);
 assert.equal((await worker.fetch(req(batch([project,proposal,reply])),env)).status,200);
 v=await (await read()).json();assert.equal(v.hasCollection,true);assert.ok(v.lastSyncAt);assert.equal(v.total,1);assert.equal(v.batches.length,1);
});
test('restore a synthetic database backup in an isolated database',()=>{
 const original=db();original.db.prepare('INSERT INTO access_audit VALUES (?,?,?,?)').run('1','hash','consulta',iso(0));
 const snapshot=original.db.prepare('SELECT * FROM access_audit').all();
 const restored=db();for(const r of snapshot)restored.db.prepare('INSERT INTO access_audit VALUES (?,?,?,?)').run(r.id,r.actor_hash,r.action,r.at);
 assert.deepEqual(restored.db.prepare('SELECT * FROM access_audit').all(),snapshot);
});
