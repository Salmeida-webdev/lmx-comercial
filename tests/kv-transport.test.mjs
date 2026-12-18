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

const scheduled=(date)=>({scheduledTime:Date.parse(date)});
function dailyFixture(stamp,{hml=true,day=stamp.slice(0,10).replaceAll('-',''),suffix='01'}={}){
 const projectId=hml?'synthetic-daily-'+suffix:'event-'+suffix;
 const prefix=hml?'synthetic:':'record:';
 const events=fixture().events.map((e,i)=>({...e,key:prefix+suffix+':'+i,evidence:prefix+'ref:'+suffix+':'+i,occurredAt:stamp,collectedAt:stamp,
  data:{...e.data,projectId,...(e.type==='project'?{observedThrough:stamp}:{} )}}));
 return {...fixture(),batchId:(hml?'synthetic-daily-':'real-daily-')+day,collectedAt:stamp,events};
}
function dailyEnv(env,kv,mode='homologacao'){
 const result={...env,DAILY_KV:kv,DAILY_METRICS_ENABLED:'true',DAILY_METRICS_MODE:mode,DAILY_METRICS_FROM:'20261218'};
 if(mode==='homologacao')delete result.PROD_KV;
 return result;
}
const receipt=(kv,body,n='01')=>kv.get('receipt:'+body.batchId+':'+n).then(s=>s===null?null:JSON.parse(s));
const inbox=(kv,body,n='01')=>kv.put('inbox:'+body.batchId+':'+n,JSON.stringify(body));
test('homologação diária: dois dias, cópia idêntica e endpoint fechado',async()=>{
 const {db,kv,env}=setup(),daily=dailyEnv(env,kv);
 try{
  const first=dailyFixture('2026-12-18T18:20:00Z');
  await inbox(kv,first);await inbox(kv,first,'02');
  await worker.scheduled(scheduled('2026-12-18T18:25:00Z'),daily);
  const a=await receipt(kv,first),b=await receipt(kv,first,'02');
  assert.deepEqual([a.accepted,a.rejected,a.eventCount],[3,0,3]);
  assert.deepEqual([b.accepted,b.duplicates,b.replayed,b.eventCount],[0,3,true,3]);
  const second=dailyFixture('2026-12-19T18:20:00Z',{suffix:'02'});
  await inbox(kv,second);await worker.scheduled(scheduled('2026-12-19T18:25:00Z'),daily);
  assert.equal((await receipt(kv,second)).eventCount,6);
  assert.equal(JSON.parse(await kv.get('panel:current')).batchCount,2);
  assert.equal((await worker.fetch(new Request('https://example.test/api/dashboard'),daily,{})).status,404);
  assert.equal((await worker.fetch(new Request('https://example.test/api/ingest',{method:'POST'}),daily,{})).status,404);
 }finally{db.close()}
});
test('lote diário fora da janela, desativado ou sintético em produção não entra',async()=>{
 const {db,kv,env}=setup(),separate=setup(),daily=dailyEnv(env,separate.kv,'producao');
 try{
  const body=dailyFixture('2026-12-18T22:31:00Z',{hml:false});
  await inbox(separate.kv,body);
  await worker.scheduled(scheduled('2026-12-18T22:20:00Z'),daily);
  assert.equal(await receipt(separate.kv,body),null);
  await worker.scheduled(scheduled('2026-12-18T22:35:00Z'),{...daily,DAILY_METRICS_ENABLED:'false'});
  assert.equal(await receipt(separate.kv,body),null);
  const marked=structuredClone(body);marked.events[0].key='synthetic:proibido';
  await inbox(separate.kv,marked);
  await worker.scheduled(scheduled('2026-12-18T22:35:00Z'),daily);
  assert.equal((await receipt(separate.kv,marked)).reason,'lote_diario_nao_autorizado');
  await inbox(separate.kv,body,'02');
  await worker.scheduled(scheduled('2026-12-19T02:20:00Z'),daily);
  assert.equal((await receipt(separate.kv,body,'02')).accepted,3);
  assert.equal(await kv.get('control:approved-batch'),null);
 }finally{db.close();separate.db.close()}
});
test('limites de 30 projetos e 80 eventos são aplicados antes de gravar',async()=>{
 for(const size of [31,81]){
  const {db,kv,env}=setup(),daily=dailyEnv(env,kv);
  try{
   const body=dailyFixture('2026-12-18T18:20:00Z'),sample=body.events[0];
   body.events=Array.from({length:size},(_,i)=>({...sample,key:'synthetic:key:'+i,data:{...sample.data,projectId:'synthetic-'+(size===31?i:1)}}));
   await inbox(kv,body);
   await worker.scheduled(scheduled('2026-12-18T18:25:00Z'),daily);
   assert.equal((await receipt(kv,body)).status,'rejeitado');
   assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,0);
  }finally{db.close()}
 }
});
test('mesmo ID com conteúdo diferente não substitui o lote e recibo faltante se recupera',async()=>{
 const {db,kv,env}=setup(),daily=dailyEnv(env,kv),body=dailyFixture('2026-12-18T18:20:00Z'),tick=scheduled('2026-12-18T18:25:00Z');
 try{
  await inbox(kv,body);kv.failKey='receipt:'+body.batchId+':01';
  await assert.rejects(worker.scheduled(tick,daily));
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
  await worker.scheduled(tick,daily);
  assert.deepEqual(((r)=>[r.accepted,r.duplicates,r.replayed])(await receipt(kv,body)),[0,3,true]);
  const changed=structuredClone(body);changed.events[1].data.amount=501;
  await inbox(kv,changed,'02');await worker.scheduled(tick,daily);
  assert.equal((await receipt(kv,changed,'02')).httpStatus,409);
  assert.equal(db.prepare('SELECT count(*) n FROM event_log').get().n,3);
 }finally{db.close()}
});
