// Executado dentro de uma única transação SQLite do Durable Object.
function commitSqlIngest(sql, body, digest, candidates) {
 const previous=sql.exec('SELECT digest,result FROM ingest_batches WHERE source=? AND batch_id=?',body.source,body.batchId).toArray()[0];
 if(previous){
  if(previous.digest!==digest)return {status:409,body:{error:'Identificador de lote já usado com conteúdo diferente'}};
  return {status:200,body:{...JSON.parse(previous.result),replayed:true}};
 }
 const results=[];
 for(const candidate of candidates){
  if(candidate.error){results.push({key:candidate.key,status:'rejeitado',reason:candidate.error});continue}
  const e=candidate.event, revision=e.revision||1;
  const prior=sql.exec('SELECT digest FROM event_log WHERE source=? AND event_key=? AND revision=?',body.source,e.key,revision).toArray()[0];
  if(prior){
   results.push({key:e.key,status:prior.digest===candidate.digest?'duplicado':'rejeitado',...(prior.digest!==candidate.digest?{reason:'chave_em_conflito'}:{})});continue;
  }
  if(revision>1){
   const last=sql.exec('SELECT revision FROM event_log WHERE source=? AND event_key=? ORDER BY revision DESC LIMIT 1',body.source,e.key).toArray()[0];
   if(!last||last.revision!==revision-1){results.push({key:e.key,status:'rejeitado',reason:'revisao_anterior_ausente'});continue}
  }
  sql.exec('INSERT INTO event_log (source,event_key,revision,type,occurred_at,collected_at,payload,digest,evidence_ref) VALUES (?,?,?,?,?,?,?,?,?)',body.source,e.key,revision,e.type,e.occurredAt,e.collectedAt,JSON.stringify(e.data),candidate.digest,e.evidence);
  results.push({key:e.key,status:revision>1?'corrigido':'criado'});
 }
 const result={batchId:body.batchId,results,received:body.events.length,schema:body.schema,collectedAt:body.collectedAt,checkpoint:results.some(x=>x.status==='rejeitado')?null:(body.checkpoint||null),reason:body.reason||null};
 sql.exec('INSERT INTO ingest_batches (source,batch_id,received_at,digest,completeness,result) VALUES (?,?,?,?,?,?)',body.source,body.batchId,new Date().toISOString(),digest,body.completeness,JSON.stringify(result));
 return {status:200,body:result};
}
