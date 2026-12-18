// O KV é uma caixa de transporte privada. O Durable Object é a fonte definitiva.
const BATCH_ID=/^[A-Za-z0-9_.-]{1,100}$/;
const SUBMISSION_ID=/^[A-Za-z0-9_-]{1,32}$/;
function hasTestMarkers(body){
 const marker=/(?:^|[_.:/-])(?:synthetic|demo|teste|test)(?:$|[_.:/-])/i;
 const strings=[body.batchId,...(Array.isArray(body.events)?body.events.flatMap(e=>[e?.key,e?.evidence,e?.data?.projectId]):[])];
 return strings.some(s=>typeof s==='string'&&marker.test(s));
}
async function readBatchApproval(kv){
 const raw=await kv.get('control:approved-batch');
 if(!raw||raw.length>512)return null;
 try{
  const value=JSON.parse(raw);
  return typeof value.batchId==='string'&&BATCH_ID.test(value.batchId)&&
   Number.isInteger(value.maxProjects)&&value.maxProjects>=1&&value.maxProjects<=30&&
   typeof value.expiresAt==='string'&&Number.isFinite(Date.parse(value.expiresAt))&&Date.parse(value.expiresAt)>Date.now()&&
   (value.sha256===undefined||typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256))?value:null;
 }catch{return null}
}
function isProductionApproved(approval,body,digest){
 const allowed=new Set(['project','proposal','message','advance','accept','guarantee','close','milestone','attempt','profile']);
 if(!approval||!body||approval.batchId!==body.batchId||approval.sha256&&approval.sha256!==digest||hasTestMarkers(body)||!Array.isArray(body.events))return false;
 if(body.events.some(e=>!e||!allowed.has(e.type)))return false;
 return new Set(body.events.map(e=>e.data?.projectId).filter(Boolean)).size<=approval.maxProjects;
}
async function productionSummary(db){
 const counts=await db.prepare('SELECT type,count(*) AS n FROM event_log e WHERE NOT EXISTS (SELECT 1 FROM event_log n WHERE n.source=e.source AND n.event_key=e.event_key AND n.revision>e.revision) GROUP BY type').all();
 const batches=await db.prepare('SELECT count(*) AS n FROM ingest_batches').first();
 const last=await db.prepare("SELECT received_at FROM ingest_batches WHERE completeness='completa' AND json_extract(result,'$.received')>0 AND NOT EXISTS (SELECT 1 FROM json_each(ingest_batches.result,'$.results') WHERE json_extract(value,'$.status')='rejeitado') ORDER BY received_at DESC LIMIT 1").first();
 const rows=await db.prepare('SELECT e.* FROM event_log e WHERE NOT EXISTS (SELECT 1 FROM event_log n WHERE n.source=e.source AND n.event_key=e.event_key AND n.revision>e.revision) ORDER BY e.occurred_at DESC LIMIT 5001').all();
 const events=rows.results.slice(0,5000).map(r=>({key:r.event_key,revision:r.revision,type:r.type,occurredAt:r.occurred_at,collectedAt:r.collected_at,data:JSON.parse(r.payload)}));
 const view=makeView(events,Date.now(),{days:0});
 const metrics=Object.fromEntries(Object.entries(view.metrics).map(([k,m])=>[k,{n:m.n,den:m.den,rate:m.rate}]));
 return {schema:1,eventCount:counts.results.reduce((n,r)=>n+r.n,0),byType:Object.fromEntries(counts.results.map(r=>[r.type,r.n])),batchCount:batches.n,proposals:view.total,responseProjects:view.responseProjects,metrics,followup:view.followup,truncated:rows.results.length>5000,lastSyncAt:last?.received_at||null};
}
async function processProductionInbox(env){
 if(!env.PROD_KV||!env.DATA)return;
 const kv=env.PROD_KV,approval=await readBatchApproval(kv);
 if(!approval){
  if(!await kv.get('panel:current'))await kv.put('panel:current',JSON.stringify(await productionSummary(new ObjectD1(env.DATA))));
  return;
 }
 const prefix='inbox:'+approval.batchId+':',cursorKey='internal:cursor:'+approval.batchId;
 const cursor=await kv.get(cursorKey);
 let page;
 try{page=await kv.list({prefix,limit:10,...(cursor?{cursor}:{})})}
 catch(error){if(!cursor)throw error;await kv.put(cursorKey,'');return}
 for(const entry of page.keys){
  const submission=entry.name.slice(prefix.length);
  if(!SUBMISSION_ID.test(submission))continue;
  const receiptKey='receipt:'+approval.batchId+':'+submission;
  if(await kv.get(receiptKey))continue;
  const raw=await kv.get(entry.name);
  if(raw===null)continue;
  let body;
  try{if(new TextEncoder().encode(raw).length>128000)throw Error();body=JSON.parse(raw)}catch{
   await kv.put(receiptKey,JSON.stringify({schema:1,batchId:approval.batchId,submissionId:submission,status:'rejeitado',accepted:0,rejected:0,duplicates:0,replayed:false,reason:'json_ou_tamanho_invalido'}));continue;
  }
  const digest=body?await hash(stableString(body)):null;
  if(!isProductionApproved(approval,body,digest)){
   await kv.put(receiptKey,JSON.stringify({schema:1,batchId:approval.batchId,submissionId:submission,status:'rejeitado',accepted:0,rejected:0,duplicates:0,replayed:false,reason:'lote_nao_autorizado'}));continue;
  }
  const token=crypto.randomUUID();
  const db=new ObjectD1(env.DATA);
  const response=await ingest(new Request('https://internal.invalid/api/ingest',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:raw}),{...env,DB:db,INGEST_TOKEN:token});
  if(response.status>=500||response.status===429)throw Error('ingestao_indisponivel');
  if(!response.ok){
   await kv.put(receiptKey,JSON.stringify({schema:1,batchId:approval.batchId,submissionId:submission,status:'rejeitado',accepted:0,rejected:0,duplicates:0,replayed:false,reason:'ingestao_recusada',httpStatus:response.status}));continue;
  }
  const result=await response.json();
  const stored=await db.prepare('SELECT digest FROM ingest_batches WHERE source=? AND batch_id=?').bind('99freelas',approval.batchId).first();
  if(!stored||stored.digest!==digest)throw Error('recibo_nao_reconciliado');
  const created=result.results.filter(r=>['criado','corrigido'].includes(r.status)).length;
  const duplicates=result.results.filter(r=>r.status==='duplicado').length;
  const rejected=result.results.filter(r=>r.status==='rejeitado').length;
  const replayed=result.replayed===true;
  const summary=await productionSummary(db);
  await kv.put('panel:current',JSON.stringify(summary));
  await kv.put(receiptKey,JSON.stringify({schema:1,batchId:approval.batchId,submissionId:submission,status:rejected?'parcial':result.received?'concluido':'sem_eventos',accepted:replayed?0:created,rejected,duplicates:duplicates+(replayed?created:0),replayed,eventCount:summary.eventCount}));
 }
 if(!page.list_complete)await kv.put(cursorKey,page.cursor);
 else if(cursor)await kv.put(cursorKey,'');
}
