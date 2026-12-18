const SECURITY = {
 'cache-control':'no-store, private', 'x-content-type-options':'nosniff',
 'referrer-policy':'same-origin','x-frame-options':'DENY',
 'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
};
function jsonResponse(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{...SECURITY,'content-type':'application/json; charset=utf-8'}})}
function stableString(v){if(Array.isArray(v))return '['+v.map(stableString).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableString(v[k])).join(',')+'}';return JSON.stringify(v)}
async function hash(v){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function authorizedToken(request,token){const h=request.headers.get('authorization')||'';if(!token||!h.startsWith('Bearer '))return false;const a=await hash(h.slice(7)),b=await hash(token);let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
// As credenciais de serviço são independentes da sessão humana e da ingestão legada.
const COPILOT_TYPES=new Set(['project','proposal','message','advance','accept','guarantee','close','milestone','attempt','profile']);
async function sameToken(a,b){
 if(!a||!b)return false;
 const x=await hash(a),y=await hash(b);let n=0;
 for(let i=0;i<x.length;i++)n|=x.charCodeAt(i)^y.charCodeAt(i);
 return n===0;
}
async function copilotAuthorized(request,env,kind){
 const token=kind==='read'?env.COPILOT_READ_TOKEN:env.COPILOT_WRITE_TOKEN;
 const other=kind==='read'?env.COPILOT_WRITE_TOKEN:env.COPILOT_READ_TOKEN;
 if(typeof token!=='string'||token.length<32||await sameToken(token,other)||await sameToken(token,env.INGEST_TOKEN))return false;
 return authorizedToken(request,token);
}
async function audit(db,user,action){if(!db||!user)return;await db.prepare('INSERT INTO access_audit (id,actor_hash,action,at) VALUES (?,?,?,?)').bind(crypto.randomUUID(),await hash(user),action,new Date().toISOString()).run()}
async function ingest(request,env){
 const scoped=await copilotAuthorized(request,env,'write');
 const legacy=!!env.INGEST_TOKEN&&!await sameToken(env.INGEST_TOKEN,env.COPILOT_READ_TOKEN)&&!await sameToken(env.INGEST_TOKEN,env.COPILOT_WRITE_TOKEN)&&await authorizedToken(request,env.INGEST_TOKEN);
 if(!scoped&&!legacy)return jsonResponse({error:'Credencial de ingestão inválida'},401);
 if(!env.DB)return jsonResponse({error:'Banco indisponível'},503);
 const minute=Math.floor(Date.now()/60000),bucket='ingest:'+minute;
 await env.DB.prepare('DELETE FROM ingest_rate WHERE expires_at < ?').bind(new Date().toISOString()).run();
 const limit=await env.DB.prepare('INSERT INTO ingest_rate (bucket,count,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,new Date((minute+2)*60000).toISOString()).first();
 if(limit.count>60)return jsonResponse({error:'Limite temporário de requisições'},429);
 if(!request.headers.get('content-type')?.includes('application/json'))return jsonResponse({error:'Use application/json'},415);
 if(Number(request.headers.get('content-length')||0)>128000)return jsonResponse({error:'Lote muito grande'},413);
 const reader=request.body?.getReader();let size=0, chunks=[];
 if(!reader)return jsonResponse({error:'Corpo ausente'},400);
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>128000){await reader.cancel();return jsonResponse({error:'Lote muito grande'},413)}chunks.push(value)}
 let body;try{const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}body=JSON.parse(new TextDecoder().decode(bytes))}catch{return jsonResponse({error:'JSON inválido'},400)}
 if(!body||Object.keys(body).some(k=>!['schema','source','batchId','completeness','events','collectedAt','checkpoint','reason'].includes(k))||body.schema!==1||body.source!=='99freelas'||typeof body.batchId!=='string'||!/^[\w.-]{1,100}$/.test(body.batchId)||!['completa','parcial','falha'].includes(body.completeness)||!Array.isArray(body.events)||body.events.length>80||!isoDate(body.collectedAt)||(body.checkpoint!==undefined&&!/^[a-zA-Z0-9_.:-]{1,120}$/.test(body.checkpoint))||(body.reason!==undefined&&(typeof body.reason!=='string'||body.reason.length>120))||(body.completeness==='falha'&&body.events.length>0))
 return jsonResponse({error:'Lote inválido'},400);
 if(scoped&&body.events.some(e=>!e||!COPILOT_TYPES.has(e.type)))return jsonResponse({error:'Tipo de evento fora da permissão do Copiloto'},403);
 const digest=await hash(stableString(body));
 const prev=await env.DB.prepare('SELECT digest,result FROM ingest_batches WHERE source=? AND batch_id=?').bind(body.source,body.batchId).first();
 if(prev){if(prev.digest!==digest)return jsonResponse({error:'Identificador de lote já usado com conteúdo diferente'},409);return jsonResponse({...JSON.parse(prev.result),replayed:true})}
 const results=[];const pending=[];const seen=new Map();
 for(const e of body.events){
  const error=validateEvent(e)||(!e.evidence?'evidencia_ausente':null);if(error){results.push({key:typeof e?.key==='string'?e.key.slice(0,150):null,status:'rejeitado',reason:error});continue}
  const revision=e.revision||1;const fingerprint=await hash(stableString({type:e.type,occurredAt:e.occurredAt,data:e.data}));
  const key=e.key+'#'+revision;
  const previous=seen.get(key)||await env.DB.prepare('SELECT digest FROM event_log WHERE source=? AND event_key=? AND revision=?').bind(body.source,e.key,revision).first();
  if(previous){results.push({key:e.key,status:previous.digest===fingerprint?'duplicado':'rejeitado',...(previous.digest!==fingerprint?{reason:'chave_em_conflito'}:{})});continue}
  if(revision>1){
   const prior=await env.DB.prepare('SELECT revision,type FROM event_log WHERE source=? AND event_key=? ORDER BY revision DESC LIMIT 1').bind(body.source,e.key).first();
   if(scoped&&prior&&prior.type!==e.type){results.push({key:e.key,status:'rejeitado',reason:'tipo_de_revisao_incompativel'});continue}
   if(!prior||prior.revision!==revision-1){results.push({key:e.key,status:'rejeitado',reason:'revisao_anterior_ausente'});continue}
  }
  seen.set(key,{digest:fingerprint});pending.push(env.DB.prepare('INSERT OR IGNORE INTO event_log (source,event_key,revision,type,occurred_at,collected_at,payload,digest,evidence_ref) VALUES (?,?,?,?,?,?,?,?,?)').bind(body.source,e.key,revision,e.type,e.occurredAt,e.collectedAt,JSON.stringify(e.data),fingerprint,e.evidence));
  results.push({key:e.key,status:revision>1?'corrigido':'criado'});
 }
 const result={batchId:body.batchId,results,received:body.events.length,schema:body.schema,collectedAt:body.collectedAt,checkpoint:results.some(x=>x.status==='rejeitado')?null:(body.checkpoint||null),reason:body.reason||null};
 pending.push(env.DB.prepare('INSERT INTO ingest_batches (source,batch_id,received_at,digest,completeness,result) VALUES (?,?,?,?,?,?)').bind(body.source,body.batchId,new Date().toISOString(),digest,body.completeness,JSON.stringify(result)));
 try{await env.DB.batch(pending)}catch(err){
  const race=await env.DB.prepare('SELECT digest,result FROM ingest_batches WHERE source=? AND batch_id=?').bind(body.source,body.batchId).first();
  if(race&&race.digest===digest)return jsonResponse({...JSON.parse(race.result),replayed:true});
  throw err;
 }
 return jsonResponse(result);
}
// Projeção mínima para automação. Não retorna conversas, títulos ou dados brutos.
async function copilotSummary(request,env,url){
 if(!await copilotAuthorized(request,env,'read'))return jsonResponse({error:'Credencial de leitura inválida'},401);
 const days=Number(url.searchParams.get('days')||90);
 if(![0,7,30,90].includes(days)||[...url.searchParams.keys()].some(k=>k!=='days'))return jsonResponse({error:'Filtro inválido'},400);
 if(!env.DB)return jsonResponse({error:'Banco indisponível'},503);
 const now=Date.now();
 const rows=await env.DB.prepare('SELECT e.* FROM event_log e WHERE NOT EXISTS (SELECT 1 FROM event_log n WHERE n.source=e.source AND n.event_key=e.event_key AND n.revision>e.revision) ORDER BY e.occurred_at DESC LIMIT 5001').all();
 const events=rows.results.slice(0,5000).map(r=>({key:r.event_key,revision:r.revision,type:r.type,occurredAt:r.occurred_at,collectedAt:r.collected_at,data:JSON.parse(r.payload)}));
 const view=makeView(events,now,{days});
 const metrics=Object.fromEntries(Object.entries(view.metrics).map(([key,m])=>[key,{n:m.n,den:m.den,rate:m.rate}]));
 const queue=view.operations.projects.flatMap(p=>p.plan.map(m=>({projectId:p.projectId,key:m.key,code:m.code,state:m.state,dueAt:m.dueAt})))
  .filter(m=>['devido','elegivel','aguardando_segundo','remarcado','bloqueado','tentativa','confirmacao_pendente'].includes(m.state))
  .sort((a,b)=>a.dueAt.localeCompare(b.dueAt));
 const batches=(await env.DB.prepare('SELECT batch_id,received_at,completeness,result FROM ingest_batches ORDER BY received_at DESC LIMIT 30').all()).results.map(b=>{
  const r=JSON.parse(b.result);return {id:b.batch_id,at:b.received_at,completeness:b.completeness,received:r.received,accepted:r.results.filter(x=>['criado','corrigido'].includes(x.status)).length,duplicates:r.results.filter(x=>x.status==='duplicado').length,rejected:r.results.filter(x=>x.status==='rejeitado').length};
 });
 const last=await env.DB.prepare("SELECT received_at FROM ingest_batches WHERE completeness='completa' AND NOT EXISTS (SELECT 1 FROM json_each(ingest_batches.result,'$.results') WHERE json_extract(value,'$.status')='rejeitado') ORDER BY received_at DESC LIMIT 1").first();
 await audit(env.DB,'service:copilot:read','consulta_resumo');
 return jsonResponse({schema:1,days,metrics,followup:view.followup,total:view.total,queue:queue.slice(0,100),queueTruncated:queue.length>100,batches,lastSyncAt:last?.received_at||null,truncated:rows.results.length>5000});
}
async function dashboard(request,env,url){
 const user=await identity(request,env);
 if(!user)return jsonResponse({error:'Acesso privado necessário'},401);
 if(url.searchParams.has('mode')&&url.searchParams.get('mode')!=='live')return jsonResponse({error:'Modo de consulta inválido'},400);
 const days=Number(url.searchParams.get('days')||30);
 if(![0,7,30,90].includes(days))return jsonResponse({error:'Período inválido'},400);
 const filters={days,category:url.searchParams.get('category')||'',origin:url.searchParams.get('origin')||'',affinity:url.searchParams.get('affinity')||''};
 const now=Date.now();
 if(!env.DB)return jsonResponse({error:'Banco indisponível'},503);
 await audit(env.DB,user,'consulta_painel');
 const rows=await env.DB.prepare('SELECT e.* FROM event_log e WHERE NOT EXISTS (SELECT 1 FROM event_log n WHERE n.source=e.source AND n.event_key=e.event_key AND n.revision>e.revision) ORDER BY e.occurred_at DESC LIMIT 5001').all();
 const truncated=rows.results.length>5000;
 const events=rows.results.slice(0,5000).map(r=>({key:r.event_key,revision:r.revision,type:r.type,occurredAt:r.occurred_at,collectedAt:r.collected_at,data:JSON.parse(r.payload),...(r.evidence_ref?{evidence:r.evidence_ref}:{})}));
 const batches=(await env.DB.prepare('SELECT * FROM ingest_batches ORDER BY received_at DESC LIMIT 30').all()).results;
 const view=makeView(events,now,filters);
 view.batches=batches.map(b=>{const r=JSON.parse(b.result);return {source:b.source,id:b.batch_id,at:b.received_at,completeness:b.completeness,collectedAt:r.collectedAt||null,reason:r.reason||null,checkpoint:r.checkpoint||null,received:r.received,accepted:r.results.filter(x=>['criado','corrigido'].includes(x.status)).length,duplicates:r.results.filter(x=>x.status==='duplicado').length,rejected:r.results.filter(x=>x.status==='rejeitado').length}});
 const lastSync=await env.DB.prepare("SELECT received_at FROM ingest_batches WHERE completeness='completa' AND NOT EXISTS (SELECT 1 FROM json_each(ingest_batches.result,'$.results') WHERE json_extract(value,'$.status')='rejeitado') ORDER BY received_at DESC LIMIT 1").first();
 return jsonResponse({...view,mode:'live',truncated,filters,lastSyncAt:lastSync?.received_at||null,hasCollection:events.length>0||batches.length>0});
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(!env.DB && env.DATA)env={...env,DB:new ObjectD1(env.DATA)};
  try{
   if(url.pathname.startsWith('/auth/'))return await authRoute(request,env,url.pathname);
   if(url.pathname==='/api/copilot/summary')return request.method==='GET'?await copilotSummary(request,env,url):jsonResponse({error:'Método não permitido'},405);
   if(url.pathname==='/api/ingest')return request.method==='POST'?await ingest(request,env):jsonResponse({error:'Método não permitido'},405);
   if(url.pathname==='/api/dashboard')return request.method==='GET'?await dashboard(request,env,url):jsonResponse({error:'Método não permitido'},405);
   if(url.pathname==='/api/session')return jsonResponse({authenticated:!!(await identity(request,env)),externalLogin:oidcConfigured(env),keyLogin:keyConfigured(env)});
   if(request.method!=='GET'&&request.method!=='HEAD')return jsonResponse({error:'Método não permitido'},405);
   const path=url.pathname==='/'?'/index.html':url.pathname;
   if(!Object.hasOwn(ASSETS,path))return new Response('Página não encontrada',{status:404,headers:SECURITY});
   const ext=path.split('.').pop();const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',svg:'image/svg+xml',ttf:'font/ttf'};
   const bytes=Uint8Array.from(atob(ASSETS[path]),c=>c.charCodeAt(0));
   return new Response(request.method==='HEAD'?null:bytes,{headers:{...SECURITY,'content-type':types[ext]||'application/octet-stream'}});
  }catch{return jsonResponse({error:'Não foi possível concluir a operação. Tente novamente.'},500)}
 }
};
export { validateEvent, makeView, planMilestones, ingest };
