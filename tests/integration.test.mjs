import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import worker,{makeView,planMilestones} from '../dist/server/index.js';
import {LocalD1} from '../scripts/local-db.mjs';
const DAY=86400000, now=Date.now(), at=d=>new Date(now-d*DAY).toISOString();
const ev=(type,key,data,days)=>({type,key,data,occurredAt:at(days),collectedAt:at(0),evidence:'synthetic:'+key});
function fixture(){
 const events=[];
 for(const [id,age,coverage] of [['p1',40,'completa'],['p2',10,'completa'],['p3',2,'completa'],['p4',40,'parcial']]){
  events.push(ev('project','project-'+id,{projectId:id,category:'Sites',origin:'busca',affinity:'alta',coverage,observedThrough:at(0),status:'aberto'},age));
  events.push(ev('proposal','proposal-'+id,{projectId:id},age));
 }
 events.push(ev('message','reply-1',{projectId:'p1',role:'cliente',kind:'recusa'},38),ev('message','reply-2',{projectId:'p1',role:'cliente',kind:'resposta'},37),ev('accept','accept-1',{projectId:'p1'},35));
 return events;
}
function database(){const db=new LocalD1();for(const f of ['0000_initial.sql','0001_collection_evidence.sql'])db.migrate(readFileSync('drizzle/'+f,'utf8'));return db}
function collect(url,token,batch){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['scripts/collector.mjs','--test-local'],{env:{...process.env,LMX_INGEST_URL:url,LMX_INGEST_TOKEN:token}});
  let out='',err='';child.stdout.on('data',c=>out+=c);child.stderr.on('data',c=>err+=c);
  child.on('error',reject);child.on('close',code=>resolve({code,out:out?JSON.parse(out):null,err}));child.stdin.end(JSON.stringify(batch));
 });
}
test('coleta sintética HTTP → API → SQLite D1 → painel, retry e isolamento',async()=>{
 const DB=database(),env={DB,INGEST_TOKEN:'machine-test',DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'test',DEV_ALLOWED_USER_ID:'owner'};
 const original=DB.batch.bind(DB);let fail=true,failures=0;
 DB.batch=async statements=>{if(fail){fail=false;failures++;throw Error('falha sintética de gravação')}return original(statements)};
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const c of req)chunks.push(c);
   const request=new Request('https://test'+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const r=await worker.fetch(request,env,{});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
  const events=fixture();events.push({...events[0],key:'invalid',data:{...events[0].data,secret:'rejeitar'}});
  const batch={schema:1,source:'99freelas',batchId:'synthetic-http-1',collectedAt:at(0),completeness:'parcial',checkpoint:'test-1',events};
  const first=await collect(origin+'/api/ingest','machine-test',batch);
  assert.equal(failures,1);assert.equal(first.code,2);assert.equal(first.out.results.at(-1).status,'rejeitado');assert.equal(first.out.checkpoint,null);
  for(let i=0;i<2;i++){const replay=await collect(origin+'/api/ingest','machine-test',batch);assert.equal(replay.out.replayed,true)}
  const publicRead=await fetch(origin+'/api/dashboard?mode=live');assert.equal(publicRead.status,401);assert.match(publicRead.headers.get('cache-control'),/no-store/);
  const live=await fetch(origin+'/api/dashboard?mode=live&days=90',{headers:{'oai-authenticated-user-id':'owner'}});const data=await live.json();
  assert.equal(data.total,4);assert.equal(data.metrics.response.n,1);assert.equal(data.metrics.response.den,2);
  assert.equal(data.metrics.response.exclusions.janela_incompleta,1);assert.equal(data.metrics.response.exclusions.cobertura_parcial,1);
  assert.equal(data.metrics.accept.n,1);assert.equal(data.metrics.guarantee.n,0);
  assert.equal(DB.db.prepare('SELECT count(*) n FROM event_log').get().n,11);
  const failure={...batch,batchId:'synthetic-failure',completeness:'falha',reason:'Sessão expirada',events:[]};
  assert.equal((await collect(origin+'/api/ingest','machine-test',failure)).code,0);
  const after=await (await fetch(origin+'/api/dashboard?mode=live&days=90',{headers:{'oai-authenticated-user-id':'owner'}})).json();
  assert.equal(after.total,4);assert.equal(after.batches[0].completeness,'falha');
  env.INGEST_TOKEN='rotated';assert.equal((await fetch(origin+'/api/ingest',{method:'POST',headers:{authorization:'Bearer machine-test','content-type':'application/json'},body:JSON.stringify(batch)})).status,401);
  assert.equal((await fetch(origin+'/api/dashboard?mode=live',{headers:{'oai-authenticated-user-id':'visitor'}})).status,401);
 }finally{await new Promise(r=>server.close(r));DB.db.close()}
});
test('fila atual não depende do período analítico',()=>{
 const view=makeView(fixture(),now,{days:7});assert.equal(view.total,1);assert.equal(view.operations.projects.length,4);
});
test('cadência D e R, pausas, acordos e tentativas incertas',()=>{
 const p={projectId:'p',status:'aberto',events:[ev('proposal','p', {projectId:'p'},10),ev('message','comp',{projectId:'p',role:'segundo',kind:'complemento'},8)]};
 let m=planMilestones(p,now);assert.equal(Date.parse(m.find(x=>x.code==='D3').dueAt),Date.parse(at(5)));
 p.events.push(ev('message','client',{projectId:'p',role:'cliente',kind:'resposta'},6));
 m=planMilestones(p,now);assert.ok(m.every(x=>x.state==='cancelado'));
 p.events.push(ev('message','manual',{projectId:'p',role:'segundo',kind:'resposta_substancial'},5));
 m=planMilestones(p,now);assert.equal(m.filter(x=>x.cycle==='B').length,4);
 p.status='pausado';assert.ok(planMilestones(p,now).every(x=>x.state==='cancelado'));
 const uncertain=ev('attempt','a',{projectId:'p',milestoneKey:'m',state:'confirmacao_pendente'},1);
 assert.equal(typeof uncertain.data.platformId,'undefined');
});
test('restauração de backup SQLite isolado preserva eventos e revisões',async()=>{
 const {backup,DatabaseSync}=await import('node:sqlite');
 const {mkdtempSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const folder=mkdtempSync(join(tmpdir(),'lmx-restore-')),db=database();
 try{
  const env={DB:db,INGEST_TOKEN:'test'};
  const batch={schema:1,source:'99freelas',batchId:'backup-test',collectedAt:at(0),completeness:'completa',events:fixture()};
  const response=await worker.fetch(new Request('https://test/api/ingest',{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify(batch)}),env);
  assert.equal(response.status,200);
  await backup(db.db,join(folder,'restore.sqlite'));
  const restored=new DatabaseSync(join(folder,'restore.sqlite'),{readOnly:true});
  assert.deepEqual(restored.prepare('SELECT * FROM event_log ORDER BY event_key').all(),db.db.prepare('SELECT * FROM event_log ORDER BY event_key').all());
  assert.equal(restored.prepare('SELECT COUNT(*) n FROM ingest_batches').get().n,1);restored.close();
 }finally{db.db.close();rmSync(folder,{recursive:true,force:true})}
});
test('marcos D e R mantêm a mesma referência e acordos têm prioridade',()=>{
 const p={projectId:'p',status:'aberto',events:[ev('proposal','p',{projectId:'p'},10)]};
 let m=planMilestones(p,now);assert.deepEqual(m.map(x=>x.code),['D1','D3','D7']);
 assert.equal(Date.parse(m[2].dueAt)-Date.parse(m[0].dueAt),6*DAY);
 p.events.push(ev('message','client',{projectId:'p',role:'cliente',kind:'resposta'},8));
 m=planMilestones(p,now);assert.ok(m.every(x=>x.state==='cancelado'));
 p.events.push(ev('message','manual',{projectId:'p',role:'segundo',kind:'resposta_substancial'},7));
 p.events.push(ev('milestone','agreement',{projectId:'p',cycle:'B',code:'R3',referenceAt:at(7),dueAt:at(4),rescheduledAt:at(-1),state:'remarcado',reason:'Acordado',ruleVersion:'2.0',verifiedAt:at(6),verifier:'test'},6));
 m=planMilestones(p,now);
 assert.deepEqual(m.filter(x=>x.cycle==='B').map(x=>x.code).sort(),['R1','R2','R3','R7']);
 assert.equal(m.find(x=>x.code==='R3').state,'remarcado');
});
