import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {LocalD1} from '../scripts/local-db.mjs';

test('cliente de serviço: leitura, gravação, replay, isolamento e revogação',async()=>{
 const db=new LocalD1();
 for(const f of ['0000_initial.sql','0001_collection_evidence.sql'])db.migrate(readFileSync('drizzle/'+f,'utf8'));
 const token=()=>randomBytes(32).toString('base64url');
 const read=token(),write=token(),legacy=token();
 const env={DB:db,COPILOT_READ_TOKEN:read,COPILOT_WRITE_TOKEN:write,INGEST_TOKEN:legacy,DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'test',DEV_ALLOWED_USER_ID:'owner'};
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const c of req)chunks.push(c);
   const r=await worker.fetch(new Request('https://test'+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env);
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const client=(command,batch,rt=read,wt=write)=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['scripts/copilot-client.mjs',command,'--test-local'],{env:{...process.env,LMX_COPILOT_TEST_ORIGIN:origin,LMX_COPILOT_READ_TOKEN:rt,LMX_COPILOT_WRITE_TOKEN:wt}});
  let out='',err='';child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);
  child.on('error',reject);child.on('close',code=>resolve({code,out,err}));child.stdin.end(batch?JSON.stringify(batch):'');
 });
 const call=(path,method,credential,body)=>fetch(origin+path,{method,headers:{...(credential?{authorization:'Bearer '+credential}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const now=new Date().toISOString(),before=new Date(Date.now()-86400000).toISOString();
 const event=(type,key,data)=>({type,key,data,occurredAt:before,collectedAt:now,evidence:'test:'+key});
 const batch={schema:1,source:'99freelas',batchId:'isolated-1',completeness:'completa',collectedAt:now,events:[
  event('project','p1',{projectId:'p1',title:'Título de teste restrito',category:'Sites',origin:'busca',affinity:'alta',coverage:'completa',observedThrough:now,status:'aberto'}),
  event('proposal','pr1',{projectId:'p1',amount:100,currency:'BRL'}),
  event('message','m1',{projectId:'p1',role:'cliente',kind:'resposta'})
 ]};
 try{
  let r=await client('read');assert.equal(r.code,0);assert.equal(JSON.parse(r.out).total,0);
  r=await client('write',batch);assert.equal(r.code,0);assert.equal(JSON.parse(r.out).received,3);
  r=await client('write',batch);assert.equal(r.code,0);assert.equal(JSON.parse(r.out).replayed,true);
  r=await client('read');const summary=JSON.parse(r.out);assert.equal(summary.total,1);assert.equal(summary.batches.length,1);
  assert.ok(!r.out.includes('Título de teste restrito'));assert.ok(!r.out.includes('evidence'));assert.ok(!r.out.includes('cliente'));
  assert.equal(db.db.prepare('SELECT count(*) n FROM event_log').get().n,3);
  const panel=await fetch(origin+'/api/dashboard',{headers:{'oai-authenticated-user-id':'owner'}});
  assert.equal(panel.status,200);const view=await panel.json();assert.equal(view.total,summary.total);assert.equal(view.batches.length,summary.batches.length);
  assert.equal((await call('/api/copilot/summary','GET')).status,401);
  assert.equal((await call('/api/copilot/summary','GET',write)).status,401);
  assert.equal((await call('/api/copilot/summary','GET',legacy)).status,401);
  assert.equal((await call('/api/dashboard','GET',read)).status,401);
  assert.equal((await call('/api/ingest','POST',read,batch)).status,401);
  assert.equal((await call('/api/ingest','POST',write,{...batch,batchId:'forbidden',events:[event('finance','f1',{projectId:'p1',kind:'custo',cost:10,currency:'BRL'})]})).status,403);
  env.COPILOT_READ_TOKEN=token();env.COPILOT_WRITE_TOKEN=token();
  assert.equal((await call('/api/copilot/summary','GET',read)).status,401);
  assert.equal((await call('/api/ingest','POST',write,batch)).status,401);
  env.COPILOT_READ_TOKEN=env.COPILOT_WRITE_TOKEN;
  assert.equal((await call('/api/copilot/summary','GET',env.COPILOT_READ_TOKEN)).status,401);
  assert.equal((await call('/api/ingest','POST',env.COPILOT_WRITE_TOKEN,batch)).status,401);
  assert.equal((await call('/api/ingest','POST',legacy,batch)).status,200);
 }finally{await new Promise(r=>server.close(r));db.db.close()}
});
