import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import worker,{LmxStorage} from '../dist/server/index.js';

function stable(v){if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';return JSON.stringify(v)}
function digest(v){return createHash('sha256').update(stable(v)).digest('hex')}
function approval(body){return {batchId:body.batchId,sha256:digest(body),maxProjects:30,expiresAt:new Date(Date.now()+3600000).toISOString()}}
function setup(){
 const db=new DatabaseSync(':memory:');
 const storage={sql:{exec(sql,...values){const rows=db.prepare(sql).all(...values);return {toArray:()=>rows}}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
 const object=new LmxStorage({storage});
 const values=new Map();
 const kv={values,failKey:null,async get(k){return values.get(k)??null},async put(k,v){if(k===this.failKey){this.failKey=null;throw Error('falha simulada')}values.set(k,v)},async list({prefix,limit,cursor}){const keys=[...values.keys()].filter(k=>k.startsWith(prefix)).sort().filter(k=>!cursor||k>cursor);const page=keys.slice(0,limit);return {keys:page.map(name=>({name})),list_complete:keys.length<=limit,cursor:page.at(-1)}}};
 const env={DATA:{idFromName:n=>n,get:()=>({fetch:(url,init)=>object.fetch(new Request(url,init))})},PROD_KV:kv,INGEST_TOKEN:'local-only',SESSION_SECRET:randomBytes(32).toString('hex'),APP_ORIGIN:'https://lmxcomercial.netlify.app'};
 return {db,kv,env};
}
// Todos os dados são gerados exclusivamente no SQLite em memória dos testes.
function fixture(){
 const at='2026-12-01T12:00:00.000Z';
 return {schema:1,source:'99freelas',batchId:'local-001',completeness:'completa',collectedAt:at,events:[
  {type:'project',key:'p:1',occurredAt:at,collectedAt:at,evidence:'ref-1',data:{projectId:'p1',title:'Fixture local',category:'Teste',origin:'busca',affinity:'alta',coverage:'completa',observedThrough:at,status:'aberto'}},
  {type:'proposal',key:'pr:1',occurredAt:at,collectedAt:at,evidence:'ref-2',data:{projectId:'p1',amount:100,currency:'BRL'}},
  {type:'message',key:'m:1',occurredAt:at,collectedAt:at,evidence:'ref-3',data:{projectId:'p1',role:'cliente',kind:'resposta'}}
 ]};
}
test('transporte privado exige aprovação exata, reconcilia e deduplica reenvios',async()=>{
 const {db,kv,env}=setup();const body=fixture();
 try{
  await kv.put('inbox:local-001:01',JSON.stringify(body));
  await worker.scheduled({},env);
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,0);
  await kv.put('control:approved-batch',JSON.stringify(approval(body)));
  await worker.scheduled({},env);
  const receipt=JSON.parse(await kv.get('receipt:local-001:01'));
  assert.deepEqual([receipt.status,receipt.accepted,receipt.rejected,receipt.duplicates,receipt.replayed,receipt.eventCount],['concluido',3,0,0,false,3]);
  assert.equal(JSON.parse(await kv.get('panel:current')).eventCount,3);
  await kv.put('inbox:local-001:02',JSON.stringify(body));
  await worker.scheduled({},env);
  const replay=JSON.parse(await kv.get('receipt:local-001:02'));
  assert.deepEqual([replay.accepted,replay.duplicates,replay.replayed,replay.eventCount],[0,3,true,3]);
  assert.equal(db.prepare('SELECT count(*) n FROM ingest_batches').get().n,1);
  assert.equal((await worker.fetch(new Request('https://example.test/api/dashboard?mode=demo'),env,{})).status,401);
  assert.equal((await worker.fetch(new Request('https://example.test/receipt:local-001:01'),env,{})).status,404);
  const changed=structuredClone(body);changed.events[0].data.title='Mudança';
  await kv.put('inbox:local-001:03',JSON.stringify(changed));await worker.scheduled({},env);
  assert.equal(JSON.parse(await kv.get('receipt:local-001:03')).status,'rejeitado');
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
 }finally{db.close()}
});
test('falha após commit é retomada sem duplicação e marcadores de teste são recusados',async()=>{
 const {db,kv,env}=setup();const body=fixture();
 try{
  await kv.put('control:approved-batch',JSON.stringify(approval(body)));
  await kv.put('inbox:local-001:01',JSON.stringify(body));kv.failKey='receipt:local-001:01';
  await assert.rejects(worker.scheduled({},env));
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
  assert.equal(await kv.get('receipt:local-001:01'),null);
  await worker.scheduled({},env);
  const r=JSON.parse(await kv.get('receipt:local-001:01'));
  assert.deepEqual([r.accepted,r.duplicates,r.replayed,r.eventCount],[0,3,true,3]);
  const marked=fixture();marked.batchId='synthetic-001';
  await kv.put('control:approved-batch',JSON.stringify(approval(marked)));
  await kv.put('inbox:synthetic-001:01',JSON.stringify(marked));await worker.scheduled({},env);
  assert.equal(JSON.parse(await kv.get('receipt:synthetic-001:01')).status,'rejeitado');
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
 }finally{db.close()}
});
test('transações concorrentes preservam o lote único',async()=>{
 const {db,kv,env}=setup();const body=fixture();
 try{
  await kv.put('control:approved-batch',JSON.stringify(approval(body)));
  await kv.put('inbox:local-001:01',JSON.stringify(body));
  await Promise.all([worker.scheduled({},env),worker.scheduled({},env)]);
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
  assert.equal(db.prepare('SELECT count(*) n FROM ingest_batches').get().n,1);
 }finally{db.close()}
});
