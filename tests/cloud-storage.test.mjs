import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import worker,{LmxStorage} from '../dist/server/index.js';

function namespace(){
 const db=new DatabaseSync(':memory:');
 const storage={
  sql:{exec(sql,...values){const rows=db.prepare(sql).all(...values);return {toArray:()=>rows}}},
  transactionSync(fn){db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}
 };
 const object=new LmxStorage({storage});
 return {db,idFromName:name=>name,get:()=>({fetch:(url,init)=>object.fetch(new Request(url,init))})};
}
test('SQLite isolado, login, sessão, ingestão e revogação',async()=>{
 const data=namespace(),key=randomBytes(32).toString('base64url');
 const env={DATA:data,LOGIN_KEY_SHA256:createHash('sha256').update(key).digest('hex'),SESSION_SECRET:randomBytes(32).toString('hex'),APP_ORIGIN:'https://lmxcomercial.netlify.app',INGEST_TOKEN:'synthetic-token'};
 const call=(path,init)=>worker.fetch(new Request('https://worker.example'+path,init),env,{});
 const login=(origin,key)=>call('/auth/key',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({key})});
 try{
  assert.equal((await call('/api/dashboard?mode=live')).status,401);
  assert.equal((await call('/api/dashboard?mode=demo')).status,401);
  assert.equal((await login('https://evil.example',key)).status,403);
  assert.equal((await login(env.APP_ORIGIN,'wrong')).status,401);
  const response=await login(env.APP_ORIGIN,key);assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie').split(';')[0];
  assert.match(response.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/);
  assert.equal((await call('/api/dashboard?mode=demo',{headers:{cookie}})).status,400);
  const empty=await call('/api/dashboard',{headers:{cookie}});assert.equal(empty.status,200);
  const view=await empty.json();assert.equal(view.hasCollection,false);assert.equal(view.lastSyncAt,null);
  assert.equal(view.total,0);assert.deepEqual(view.batches,[]);assert.equal(view.metrics.response.rate,null);
  assert.equal((await call('/api/dashboard?mode=live',{headers:{cookie:cookie+'x'}})).status,401);
  assert.equal((await call('/api/ingest',{method:'POST',headers:{authorization:'Bearer wrong'},body:'{}'})).status,401);
  assert.equal((await call('/auth/logout',{method:'POST',headers:{origin:'https://evil.example'}})).status,403);
  assert.match((await call('/auth/logout',{method:'POST',headers:{origin:env.APP_ORIGIN}})).headers.get('set-cookie'),/Max-Age=0/);
  assert.equal(data.db.prepare('SELECT count(*) n FROM schema_migrations').get().n,2);
 }finally{data.db.close()}
});
