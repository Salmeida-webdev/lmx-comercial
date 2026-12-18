const DAY = 86400000;
const TYPES = new Set(['project','proposal','message','advance','accept','guarantee','close','milestone','attempt','profile','finance','delivery','correction']);
const STATES = ['previsto','devido','aguardando_segundo','elegivel','dispensado','remarcado','cancelado','bloqueado','tentativa','confirmacao_pendente','confirmado'];
const ORIGINS = ['busca','convite','outro'];
const AFFINITY = ['alta','media','baixa','sem_classificacao'];
const FIELDS = {
 project:['projectId','category','origin','affinity','affinityMethod','publishedAt','observedThrough','coverage','title','status'],
 proposal:['projectId','textVersion','profileVersion','caseRef','amount','currency','deadline','kind'],
 message:['projectId','role','kind','conversationId','platformId'],
 advance:['projectId','kind'], accept:['projectId','amount','currency'], guarantee:['projectId','amount','currency'],
 close:['projectId','reason'], milestone:['projectId','cycle','code','referenceAt','dueAt','state','reason','ruleVersion','verifiedAt','verifier','evidenceRef','rescheduledAt'],
 attempt:['projectId','milestoneKey','state','platformId','verifier'],
 profile:['rating','reviews','recommendations','completed','rank','medal','invites','qualifiedInvites','proposalInvites','guaranteedInvites','views','viewsLabel','viewsPeriod','counterDefinition','profileVersion','change'],
 finance:['projectId','kind','amount','currency','hours','cost','activity','debitId'],
 delivery:['projectId','kind','originalDue','currentDue','deliveredAt','reason','hours','rating'],
 correction:['targetKey','revision','reason']
};
function isoDate(v) { return typeof v==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v) && Number.isFinite(Date.parse(v)); }
function validateEvent(e) {
 if (!e || typeof e!=='object' || Array.isArray(e) || !TYPES.has(e.type) || typeof e.key!=='string' || !/^[a-zA-Z0-9_.:/-]{1,150}$/.test(e.key) || !isoDate(e.occurredAt) || !isoDate(e.collectedAt) || Date.parse(e.occurredAt)>Date.parse(e.collectedAt)+60000 || !e.data || typeof e.data!=='object' || Array.isArray(e.data)) return 'envelope_invalido';
 if (Object.keys(e).some(k=>!['key','type','occurredAt','collectedAt','data','revision','evidence'].includes(k))) return 'campo_desconhecido';
 if (e.evidence!==undefined && (typeof e.evidence!=='string'||!(/^[a-zA-Z0-9_.:-]{1,120}$/).test(e.evidence))) return 'evidencia_invalida';
 if (e.revision!==undefined && (!Number.isInteger(e.revision)||e.revision<1||e.revision>1000)) return 'revisao_invalida';
 if (Object.keys(e.data).some(k=>!FIELDS[e.type].includes(k))) return 'campo_nao_permitido';
 for (const [k,v] of Object.entries(e.data)) {
  if (!(typeof v==='string' || typeof v==='number' && Number.isFinite(v)) || typeof v==='string' && v.length>180) return 'valor_invalido';
  if (['amount','hours','cost','rating','reviews','recommendations','completed','invites','qualifiedInvites','proposalInvites','guaranteedInvites','views'].includes(k) && (typeof v!=='number'||v<0)) return 'numero_invalido';
  if (['publishedAt','observedThrough','referenceAt','dueAt','verifiedAt','rescheduledAt','originalDue','currentDue','deliveredAt'].includes(k) && !isoDate(v)) return 'data_invalida';
  if (k==='currency' && !['BRL','USD','EUR'].includes(v)) return 'moeda_invalida';
 }
 const d=e.data;
 if (e.type!=='profile' && e.type!=='correction' && (typeof d.projectId!=='string'|| !/^[\w.-]{1,90}$/.test(d.projectId))) return 'projeto_invalido';
 if (e.type==='project' && (!ORIGINS.includes(d.origin)||!AFFINITY.includes(d.affinity)||!['completa','parcial','nao_medida'].includes(d.coverage)||typeof d.category!=='string'|| !['aberto','encerrado','pausado'].includes(d.status)||d.coverage==='completa'&&!d.observedThrough)) return 'projeto_incompleto';
 if (e.type==='message' && !['cliente','segundo','copiloto','plataforma'].includes(d.role)) return 'autor_invalido';
 if (e.type==='attempt' && (!['tentativa','confirmacao_pendente','confirmado','bloqueado'].includes(d.state)||typeof d.milestoneKey!=='string'||d.state==='confirmado'&&!d.platformId)) return 'tentativa_invalida';
 if (e.type==='proposal' && d.amount!==undefined && !d.currency) return 'moeda_ausente';
 if (e.type==='milestone' && (!STATES.includes(d.state)||!['A','B'].includes(d.cycle)||!['D0','D1','D3','D7','R1','R2','R3','R7'].includes(d.code)||!d.dueAt||!d.reason||!d.ruleVersion)) return 'marco_invalido';
 if (e.type==='advance' && !['requisito_esclarecido','revisao_concreta','proximo_passo'].includes(d.kind)) return 'avanco_invalido';
 if (e.type==='message' && !['resposta','recusa','resposta_substancial','followup','complemento','mensagem','notificacao'].includes(d.kind)) return 'tipo_de_mensagem_invalido';
 if (e.type==='correction') return 'usar_nova_revisao_do_evento';
 return null;
}
// Calcula previsões de leitura. As decisões registradas têm prioridade e nunca são alteradas aqui.
function planMilestones(project,now){
 const events=[...project.events].sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
 const recorded=events.filter(e=>e.type==='milestone').map(e=>({...e.data,key:e.key,title:project.title,occurredAt:e.occurredAt}));
 const proposal=events.find(e=>e.type==='proposal');if(!proposal)return recorded;
 const messages=events.filter(e=>e.type==='message'&&['cliente','segundo','copiloto'].includes(e.data.role)&&e.data.kind!=='notificacao');
 const client=messages.filter(e=>e.data.role==='cliente'&&Date.parse(e.occurredAt)>=Date.parse(proposal.occurredAt));
 const complement=messages.filter(e=>e.data.role==='segundo'&&e.data.kind==='complemento').at(-1);
 const ref=complement?.occurredAt||proposal.occurredAt;
 const lastClient=client.at(-1);
 const manual=messages.filter(e=>e.data.role==='segundo'&&e.data.kind==='resposta_substancial'&&client.some(c=>Date.parse(c.occurredAt)<Date.parse(e.occurredAt))).at(-1);
 const waiting=!!lastClient&&(!manual||Date.parse(lastClient.occurredAt)>Date.parse(manual.occurredAt));
 const stopped=['encerrado','pausado'].includes(project.status);
 const cycles=[{cycle:'A',ref,codes:[['D1',1],['D3',3],['D7',7]]}];
 if(manual)cycles.push({cycle:'B',ref:manual.occurredAt,codes:[['R1',1],['R2',2],['R3',3],['R7',7]]});
 const planned=[];
 for(const c of cycles)for(const [code,days] of c.codes){
  if(recorded.some(m=>m.cycle===c.cycle&&m.code===code&&Date.parse(m.referenceAt)===Date.parse(c.ref)))continue;
  const due=new Date(Date.parse(c.ref)+days*DAY).toISOString();
  let state='previsto',reason='Aguardando a data prevista';
  if(stopped){state='cancelado';reason='Projeto encerrado ou pausado'}
  else if(c.cycle==='A'&&lastClient){state='cancelado';reason='Resposta humana encerrou o ciclo D'}
  else if(waiting){state='aguardando_segundo';reason='Cliente aguarda resposta manual'}
  else if(Date.parse(due)<=now){state='devido';reason='Avaliar contexto e informação nova'}
  planned.push({projectId:project.projectId,title:project.title,key:'calc:'+project.projectId+':'+c.cycle+':'+code+':'+c.ref,cycle:c.cycle,code,referenceAt:c.ref,dueAt:due,state,reason,ruleVersion:'2.0',derived:true});
 }
 // Mantém a decisão original disponível no histórico e sinaliza a situação atual.
 const current=recorded.map(m=>{
  if(['confirmado','cancelado','dispensado'].includes(m.state))return m;
  if(m.state==='remarcado'&&!stopped&&(!lastClient||Date.parse(lastClient.occurredAt)<=Date.parse(m.occurredAt)))return m;
  if(stopped||m.cycle==='A'&&lastClient)return {...m,recordedState:m.state,state:'cancelado',reason:stopped?'Projeto encerrado ou pausado':'Resposta humana encerrou o ciclo D'};
  if(waiting&&m.state!=='remarcado')return {...m,recordedState:m.state,state:'aguardando_segundo',reason:'Cliente aguarda resposta manual'};
  return m;
 });
 return [...current,...planned];
}
const metricDefinitions={
 response:'Primeira resposta humana em até 7 dias, incluindo recusa.',
 advance:'Requisito esclarecido, revisão concreta ou próximo passo em até 7 dias.',
 advanceResponse:'Avanço em 7 dias entre projetos com resposta humana em 7 dias.',
 accept:'Aceite registrado em até 30 dias do primeiro envio.',
 guarantee:'Pagamento garantido em até 30 dias do primeiro envio.',
 acceptGuarantee:'Garantia em até 7 dias após o aceite, entre aceites observáveis por 7 dias.'
};
function makeView(events,now,filters={}){
 const projects=new Map(),grouped=new Map(),ordered=[...events].sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
 for(const e of ordered){
  if(e.type==='project')projects.set(e.data.projectId,{...e.data});
  const id=e.data.projectId;if(id){if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(e)}
 }
 const all=[];
 for(const [id,p] of projects){
  const ev=grouped.get(id)||[],proposal=ev.find(e=>e.type==='proposal');if(!proposal)continue;
  all.push({...p,firstProposal:proposal.occurredAt,events:ev,amount:proposal.data.amount,currency:proposal.data.currency});
 }
 const days=Number(filters.days??30),start=days===0?-Infinity:now-days*DAY;
 const selected=all.filter(p=>Date.parse(p.firstProposal)>=start&&Date.parse(p.firstProposal)<=now&&(!filters.category||p.category===filters.category)&&(!filters.origin||p.origin===filters.origin)&&(!filters.affinity||p.affinity===filters.affinity));
 const metrics={};
 const isResponse=e=>e.type==='message'&&e.data.role==='cliente'&&['resposta','recusa','resposta_substancial'].includes(e.data.kind);
 const within=(e,start,end)=>Date.parse(e.occurredAt)>=start&&Date.parse(e.occurredAt)<=end;
 const rate=(n,den)=>den?Math.round(n/den*1000)/10:null;
 function summarize(key,label,eligible,matching,excluded={}){
  const ids=eligible.filter(matching).map(p=>p.projectId);
  metrics[key]={label,n:ids.length,den:eligible.length,rate:rate(ids.length,eligible.length),ids,excluded:Object.values(excluded).reduce((a,b)=>a+b,0),exclusions:excluded,definition:metricDefinitions[key],source:'99Freelas',referenceAt:new Date(now).toISOString()};
 }
 function cohort(window,base=selected,anchor=p=>Date.parse(p.firstProposal)){
  const excluded={janela_incompleta:0,cobertura_parcial:0,nao_medido:0,atualizacao_atrasada:0};
  const eligible=base.filter(p=>{
   const at=anchor(p);
   if(!Number.isFinite(at)){excluded.nao_medido++;return false}
   if(at+window*DAY>now){excluded.janela_incompleta++;return false}
   if(p.coverage==='nao_medida'||!p.observedThrough){excluded.nao_medido++;return false}
   if(p.coverage!=='completa'){excluded.cobertura_parcial++;return false}
   if(Date.parse(p.observedThrough)<at+window*DAY){excluded.atualizacao_atrasada++;return false}
   return true;
  });return {eligible,excluded};
 }
 const match=(p,fn,days)=>p.events.some(e=>fn(e)&&within(e,Date.parse(p.firstProposal),Date.parse(p.firstProposal)+days*DAY));
 const c7=cohort(7),c30=cohort(30);
 summarize('response','Resposta em 7 dias',c7.eligible,p=>match(p,isResponse,7),c7.excluded);
 summarize('advance','Avanço em 7 dias',c7.eligible,p=>match(p,e=>e.type==='advance',7),c7.excluded);
 const responded=c7.eligible.filter(p=>match(p,isResponse,7));
 summarize('advanceResponse','Avanço entre respostas',responded,p=>match(p,e=>e.type==='advance',7));
 summarize('accept','Aceite em 30 dias',c30.eligible,p=>match(p,e=>e.type==='accept',30),c30.excluded);
 summarize('guarantee','Garantia em 30 dias',c30.eligible,p=>match(p,e=>e.type==='guarantee',30),c30.excluded);
 const accepted=selected.filter(p=>p.events.some(e=>e.type==='accept'));
 const acceptAt=p=>Date.parse(p.events.find(e=>e.type==='accept').occurredAt);
 const ca=cohort(7,accepted,acceptAt);
 summarize('acceptGuarantee','Aceite para garantia',ca.eligible,p=>p.events.some(e=>e.type==='guarantee'&&within(e,acceptAt(p),acceptAt(p)+7*DAY)),ca.excluded);
 const milestones=selected.flatMap(p=>planMilestones(p,now));
 const reviewed=milestones.filter(m=>Date.parse(m.dueAt)<=now&&!['cancelado','previsto'].includes(m.state));
 const evaluated=reviewed.filter(m=>!m.derived&&!!m.verifiedAt&&!['devido','bloqueado','aguardando_segundo'].includes(m.state));
 const eligible=evaluated.filter(m=>['elegivel','tentativa','confirmacao_pendente','confirmado'].includes(m.state));
 const confirmed=eligible.filter(m=>m.state==='confirmado');
 const followup={review:{n:evaluated.length,den:reviewed.length,rate:rate(evaluated.length,reviewed.length)},send:{n:confirmed.length,den:eligible.length,rate:rate(confirmed.length,eligible.length)},response:{n:0,den:0,rate:null}};
 // Uma resposta pertence ao último envio confirmado anterior e somente a ele.
 for(const p of selected){
  const sends=confirmed.filter(m=>m.projectId===p.projectId).map(m=>{
   const attempt=p.events.find(e=>e.type==='attempt'&&e.data.milestoneKey===m.key&&e.data.state==='confirmado');
   const msg=attempt?.data.platformId?p.events.find(e=>e.type==='message'&&e.data.platformId===attempt.data.platformId&&e.data.kind==='followup'):null;
   return msg?{at:Date.parse(msg.occurredAt),key:m.key}:null;
  }).filter(Boolean).sort((a,b)=>a.at-b.at);
  for(let i=0;i<sends.length;i++){
   const nextContact=p.events.filter(e=>e.type==='message'&&e.data.kind!=='notificacao'&&Date.parse(e.occurredAt)>sends[i].at).map(e=>Date.parse(e.occurredAt))[0];
   const end=Math.min(sends[i].at+DAY,sends[i+1]?.at??Infinity,nextContact??Infinity);
   if(end>now||p.coverage!=='completa'||Date.parse(p.observedThrough||'')<end)continue;
   followup.response.den++;
   if(p.events.some(e=>isResponse(e)&&Date.parse(e.occurredAt)>sends[i].at&&Date.parse(e.occurredAt)<=end))followup.response.n++;
  }
 }
 followup.response.rate=rate(followup.response.n,followup.response.den);
 const operations={projects:all.map(p=>({...p,plan:planMilestones(p,now)}))};
 const profile=ordered.filter(e=>e.type==='profile').reverse();
 const seriesDays=days||Math.min(90,Math.max(1,...selected.map(p=>Math.ceil((now-Date.parse(p.firstProposal))/DAY)+1)));
 const series=Array.from({length:seriesDays},(_,i)=>{const date=new Date(now-(seriesDays-1-i)*DAY).toISOString().slice(0,10);return {date,count:selected.filter(p=>p.firstProposal.slice(0,10)===date).length}});
 return {projects:selected.sort((a,b)=>b.firstProposal.localeCompare(a.firstProposal)),total:selected.length,metrics,milestones,operations,followup,profile,series,
  responseProjects:selected.filter(p=>p.events.some(isResponse)).length,
  options:{categories:[...new Set(all.map(p=>p.category))].sort()},
  allEvents:ordered.filter(e=>['finance','delivery','attempt'].includes(e.type)&&selected.some(p=>p.projectId===e.data.projectId)),updatedAt:new Date(now).toISOString()};
}
