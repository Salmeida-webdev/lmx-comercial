const paths={
 grid:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
 home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 chart:'<path d="M3 20h18M6 16v-5m6 5V5m6 11V8"/>',
 file:'<path d="M6 3h9l5 5v13H6z"/><path d="M14 3v6h6M9 13h8m-8 4h6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 sync:'<path d="M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5m-4 7a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/>',
 wallet:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M3 9V6l13-3v3m5 8h-6v4h6"/>',
 box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5m-9 5v9"/>',
 bulb:'<path d="M8 15a7 7 0 1 1 8 0l-1 3H9zM9 21h6"/>',
 report:'<path d="M5 3h14v18H5zM8 16v-4m4 4V8m4 8v-6"/>',
 filter:'<path d="M3 6h18M6 12h12m-8 6h4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 message:'<path d="M4 4h16v13H9l-5 4zM8 9h8m-8 4h5"/>',
 trend:'<path d="m3 17 6-6 4 4 8-10m-6 0h6v6"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 shield:'<path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 12 3 3 5-6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v1"/>',
 alert:'<path d="m12 3 10 18H2zM12 9v5m0 3v1"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 x:'<path d="m6 6 12 12M18 6 6 18"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5m-18 5 9 5 9-5"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'
};
function icon(name,extra=''){return '<svg class="ico '+extra+'" viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||paths.info)+'</svg>'}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s), fmt=n=>new Intl.NumberFormat('pt-BR').format(n), pct=n=>n==null?'Sem dados':fmt(n)+'%';
const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'short',year:'numeric'});
const shortFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'short'});
const timeFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const date=v=>v&&Number.isFinite(Date.parse(v))?dateFmt.format(new Date(v)):'Não medido';
const short=v=>v&&Number.isFinite(Date.parse(v))?shortFmt.format(new Date(v)):'—';
const when=v=>v&&Number.isFinite(Date.parse(v))?timeFmt.format(new Date(v)):'Não medido';
const navGroups=[
 ['Operação',[['hoje','Hoje','home'],['visao','Visão geral','chart'],['propostas','Propostas','file'],['followups','Follow-ups','clock']]],
 ['Inteligência',[['perfil','Perfil','user'],['sincronizacao','Sincronização','sync'],['financeiro','Financeiro','wallet'],['entregas','Entregas','box'],['inteligencia','Análises','bulb'],['relatorios','Relatórios','report']]]
];
const titles=Object.fromEntries(navGroups.flatMap(g=>g[1].map(a=>[a[0],a[1]])));
const labels={busca:'Busca',convite:'Convite',outro:'Outro',alta:'Alta',media:'Média',baixa:'Baixa',sem_classificacao:'Sem classificação',previsto:'Previsto',devido:'Devido',aguardando_segundo:'Aguardando Segundo',elegivel:'Elegível',dispensado:'Dispensado',remarcado:'Remarcado',cancelado:'Cancelado',bloqueado:'Bloqueado',tentativa:'Tentativa registrada',confirmacao_pendente:'Confirmação pendente',confirmado:'Envio confirmado',aberto:'Aberto',encerrado:'Encerrado',completa:'Completa',parcial:'Parcial',falha:'Falha'};
const label=v=>labels[v]||v||'Não medido';
const metricKeys=['response','advance','accept','guarantee'];
const metricInfo=[['message',''],['trend','teal'],['check','warm'],['shield','dark']];
const pageInfo={
 propostas:['Propostas','Consulte projetos, versões e eventos em ordem cronológica.','propostas'],
 followups:['Follow-ups','Acompanhe os marcos, decisões e confirmações de cada conversa.','followups'],
 perfil:['Perfil profissional','Retratos verificáveis da presença e das versões do perfil.','perfil'],
 sincronizacao:['Sincronização','Saúde da coleta, cobertura e resultados dos lotes recebidos.','sync'],
 financeiro:['Financeiro','Valores, custos e esforço com origem verificável.','financeiro'],
 entregas:['Entregas','Prazos, alterações e qualidade das entregas observadas.','entregas'],
 inteligencia:['Análises','Compare recortes com cobertura e limites de interpretação.','analises'],
 relatorios:['Relatórios','Exporte os indicadores do recorte com suas definições e fontes.','relatorios']
};
let state={page:titles[location.hash.slice(1)]?location.hash.slice(1):'hoje',days:90,category:'',origin:'',affinity:'',chart:'weekly',query:'',status:'',queue:'',filtersOpen:false,data:null,session:null};
let requestId=0,toastTimer;
function toast(msg){const el=$('.toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000)}
function nav(){
 $('#nav').innerHTML=navGroups.map(([group,items])=>'<div class="nav-group">'+group+'</div>'+items.map(([id,name,ic])=>'<button class="nav-item '+(state.page===id?'active':'')+'" data-page="'+id+'" '+(state.page===id?'aria-current="page"':'')+'>'+icon(ic)+name+'</button>').join('')).join('');
}
function closeMenu(){$('#sidebar').classList.remove('open');$('#scrim').hidden=true;$('#menuToggle').setAttribute('aria-expanded','false')}
function go(page,queue=''){
 if(!titles[page])return;
 state.page=page;state.query='';state.status='';state.queue=queue;closeMenu();
 if(location.hash!=='#'+page)history.pushState(null,'','#'+page);
 render();window.scrollTo({top:0,behavior:'instant'});$('#content').focus({preventScroll:true});
}
function modeLabel(){
 $('#modeButton').innerHTML=icon('lock')+(state.session?.authenticated?'Sair':'Área privada');
 $('#modeButton').hidden=!state.session?.authenticated;
}
function clearPrivate(){
 state.data=null;++requestId;
 if($('#dialog').open)$('#dialog').close();
 $('#dialogContent').innerHTML='';
 document.querySelectorAll('body > .print-sheet').forEach(el=>el.remove());
 closeMenu();document.body.classList.add('signed-out');$('#nav').innerHTML='';modeLabel();
}
function loginScreen(){
 clearPrivate();const session=state.session||{};
 $('#content').innerHTML='<section class="access-card"><img src="/assets/logo.svg" alt="LMX"><div class="eyebrow">Workspace LMX</div><h1>Área privada</h1><p>Entre para acessar o painel comercial.</p>'+
 (session.keyLogin?'<form id="keyLogin" class="login-form"><label for="accessKey">Chave de acesso</label><input id="accessKey" type="password" autocomplete="current-password" required maxlength="256"><button class="btn" type="submit">Entrar na área privada</button><p id="loginError" role="alert"></p></form>':
 session.externalLogin?'<a class="btn" href="/auth/login">Entrar com a conta autorizada</a>':'<p>O acesso privado está indisponível. Tente novamente.</p><button class="btn outline" data-action="bootstrap">Tentar novamente</button>')+'</section>';
}
function unavailable(){
 clearPrivate();
 $('#content').innerHTML='<div class="empty">'+icon('alert')+'<b>Dados indisponíveis</b><p>Não foi possível consultar o serviço ou o banco. Tente novamente.</p><button class="btn outline" data-action="bootstrap">Tentar novamente</button></div>';
}
async function bootstrap(){
 const id=++requestId;state.data=null;document.body.classList.add('signed-out');
 $('#content').innerHTML='<div class="loading">Verificando acesso…</div>';
 try{
  const r=await fetch('/api/session',{cache:'no-store'});if(!r.ok)throw Error();
  const session=await r.json();if(id!==requestId)return;state.session=session;
  if(!session.authenticated){loginScreen();return}
  document.body.classList.remove('signed-out');await load();
 }catch{if(id===requestId)unavailable()}
}
async function load(){
 if(!state.session?.authenticated){loginScreen();return}
 const id=++requestId;modeLabel();
 const q=new URLSearchParams({days:String(state.days),category:state.category,origin:state.origin,affinity:state.affinity});
 try{
  const r=await fetch('/api/dashboard?'+q,{cache:'no-store'});if(id!==requestId)return;
  if(r.status===401){state.session={...state.session,authenticated:false};loginScreen();return}
  if(!r.ok)throw Error();const d=await r.json();if(id!==requestId)return;
  state.data=d;document.body.classList.remove('signed-out');render();
 }catch{if(id===requestId)unavailable()}
}
function notice(text,warn=false){return '<div class="notice '+(warn?'warn':'')+'">'+icon(warn?'alert':'info')+'<span>'+text+'</span></div>'}
function selectField(id,options,value,ic){return '<label class="field">'+(ic?icon(ic):'')+'<select aria-label="'+esc(id)+'" data-filter="'+esc(id)+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(value)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'}
function toolbar(){
 const cats=state.data?.options.categories||[];
 return '<div class="toolbar">'+selectField('Período',[['7','Últimos 7 dias'],['30','Últimos 30 dias'],['90','Últimos 90 dias'],['0','Todo o histórico']],state.days,'calendar')+
 '<button class="btn outline" data-action="filters" aria-expanded="'+state.filtersOpen+'">'+icon('filter')+'Filtros'+(state.category||state.origin||state.affinity?' •':'')+'</button></div>';
}
function filterPanel(){
 return '<div class="filter-panel" '+(state.filtersOpen?'':'hidden')+'>'+selectField('Categoria',[['','Todas as categorias'],...cats().map(c=>[c,c])],state.category)+selectField('Origem',[['','Todas as origens'],...['busca','convite','outro'].map(c=>[c,label(c)])],state.origin)+selectField('Aderência',[['','Todas as aderências'],...['alta','media','baixa','sem_classificacao'].map(c=>[c,label(c)])],state.affinity)+'<button class="link-btn" data-action="clear">Limpar filtros</button></div>';
}
function cats(){return state.data?.options.categories||[]}
function section(title,sub='',action=''){return '<div class="section-head"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+action+'</div>'}
function spark(i,d){
 if(!d.total)return '';
 const key=metricKeys[i], m=d.metrics[key], windowDays=i<2?7:30, now=Date.parse(d.updatedAt), ids=new Set(m.ids);
 const mature=d.projects.filter(p=>p.coverage==='completa'&&Date.parse(p.firstProposal)+windowDays*86400000<=now&&Date.parse(p.observedThrough||'')>=Date.parse(p.firstProposal)+windowDays*86400000);
 const values=Array.from({length:6},(_,j)=>{
  const end=now-(5-j)*7*86400000, start=end-7*86400000;
  const cohort=mature.filter(p=>Date.parse(p.firstProposal)>start&&Date.parse(p.firstProposal)<=end);
  return cohort.length?cohort.filter(p=>ids.has(p.projectId)).length/cohort.length:null;
 });
 const valid=values.map((v,j)=>v==null?null:[2+j*11,24-v*21]).filter(Boolean);
 const color=['#3046c8','#278368','#c65a3d','#52647c'][i];
 return '<svg class="spark" viewBox="0 0 62 28" aria-hidden="true">'+(valid.length>1?'<polyline points="'+valid.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>':'<path d="M2 20h58" stroke="'+color+'" stroke-opacity=".35" stroke-width="2" stroke-dasharray="3 4"/>')+'</svg>';
}
function kpis(d){return '<div class="kpi-grid">'+metricKeys.map((k,i)=>{
 const m=d.metrics[k], [ic,tone]=metricInfo[i];
 return '<button class="kpi" data-metric="'+k+'"><div class="kpi-top"><span class="metric-icon '+tone+'">'+icon(ic)+'</span>'+spark(i,d)+'</div><span class="kpi-value">'+pct(m.rate)+'</span><span class="kpi-label">'+esc(m.label)+'</span><span class="kpi-meta">'+fmt(m.n)+' de '+fmt(m.den)+' observáveis</span></button>';
 }).join('')+'</div>'}
function queues(d){
 const projects=d.operations.projects;
 const waiting=projects.filter(p=>{
  const msgs=p.events.filter(e=>e.type==='message'&&e.data.kind!=='notificacao');
  const client=msgs.filter(e=>e.data.role==='cliente'&&['resposta','recusa','resposta_substancial'].includes(e.data.kind)).at(-1);
  const manual=msgs.filter(e=>e.data.role==='segundo'&&['resposta_substancial','mensagem'].includes(e.data.kind)).at(-1);
  return !['encerrado','pausado'].includes(p.status)&&client&&(!manual||manual.occurredAt<client.occurredAt);
 }).map(p=>({id:p.projectId,title:p.title||p.projectId,reason:'Resposta do cliente aguardando Segundo',checked:p.observedThrough,owner:'Segundo',next:'Revisar a conversa e responder manualmente',at:p.events.filter(e=>e.type==='message'&&e.data.role==='cliente').at(-1)?.occurredAt,kind:'project'}));
 const ms=projects.flatMap(p=>p.plan);
 const item=m=>({id:m.key,title:m.title||m.projectId,reason:m.reason,checked:m.verifiedAt,owner:m.verifier||'Segundo',next:m.state==='remarcado'?'Conferir o retorno no horário combinado':'Avaliar contexto e registrar a decisão',at:m.dueAt,kind:'milestone'});
 const due=ms.filter(m=>['devido','elegivel','confirmacao_pendente','bloqueado','tentativa'].includes(m.state)).map(item);
 const agreed=ms.filter(m=>m.state==='remarcado').map(item);
 const fails=d.batches.filter(b=>b.completeness!=='completa'||b.rejected>0).map(b=>({id:b.id,title:b.source,reason:b.reason||'Cobertura parcial ou rejeição de registros',checked:b.at,owner:'Copiloto',next:'Conferir a lacuna e repetir somente a gravação quando aplicável',at:b.at,kind:'sync'}));
 const sort=items=>items.sort((a,b)=>(Date.parse(a.at)||0)-(Date.parse(b.at)||0));
 return [
 {id:'waiting',name:'Clientes esperando você',ic:'message',items:sort(waiting)},
 {id:'due',name:'Follow-ups para avaliar',ic:'clock',items:sort(due)},
 {id:'agreed',name:'Retornos combinados',ic:'calendar',items:sort(agreed)},
 {id:'fails',name:'Falhas de acesso, coleta ou confirmação',ic:'alert',items:sort(fails)}
 ];
}
function queueItem(i){
 const attr=i.kind==='project'?'data-project':i.kind==='milestone'?'data-milestone':'data-page';
 return '<button class="queue-entry" '+attr+'="'+esc(i.kind==='sync'?'sincronizacao':i.id)+'"><b>'+esc(i.title)+'</b><span>'+esc(i.reason)+'</span><small>Conferência '+esc(when(i.checked))+' · '+esc(i.owner)+'</small><small>'+esc(i.next)+(i.at?' · '+esc(when(i.at)):'')+'</small></button>';
}
function queuePanel(d){
 return section('Prioridades de hoje','Fila operacional de todo o histórico disponível.')+
 '<div class="ops-grid">'+queues(d).map(q=>'<section class="panel ops-card"><div class="panel-head"><h2>'+icon(q.ic)+esc(q.name)+'</h2><b class="queue-count">'+q.items.length+'</b></div>'+
 (q.items.length?q.items.slice(0,2).map(queueItem).join(''):'<p class="panel-sub">Nenhuma pendência observada.</p>')+
 (q.items.length>2?'<button class="link-btn" data-queue="'+q.id+'">Ver todos</button>':'')+'</section>').join('')+'</div>';
}
function chart(d){
 if(!d.total)return '<section class="panel"><h2>Evolução de propostas</h2><p class="panel-sub">Aguardando dados para o gráfico.</p></section>';
 let arr=d.series;
 if(state.chart==='weekly'){
  const groups=[];for(let i=0;i<arr.length;i+=7)groups.push({date:arr[i].date,count:arr.slice(i,i+7).reduce((s,x)=>s+x.count,0)});arr=groups;
 }
 const w=540,h=192,l=33,r=12,top=15,b=32,plot=h-top-b,step=(w-l-r)/Math.max(arr.length,1);
 const max=Math.max(2,...arr.map(x=>x.count)),ceil=Math.ceil(max/2)*2;
 let grid='';for(let i=0;i<=4;i++){const y=top+plot*i/4;grid+='<line x1="'+l+'" x2="'+(w-r)+'" y1="'+y+'" y2="'+y+'" stroke="#e1e2e0"/><text x="'+(l-8)+'" y="'+(y+4)+'" text-anchor="end" fill="#627085" font-size="11">'+fmt(ceil*(4-i)/4)+'</text>'}
 const bars=arr.map((a,i)=>{const x=l+step*i+step*.18,barh=a.count/ceil*plot,y=top+plot-barh;return '<g tabindex="0" role="button" aria-label="'+esc(short(a.date)+': '+a.count+' propostas')+'" data-point="'+i+'"><rect x="'+(l+step*i)+'" y="'+top+'" width="'+step+'" height="'+plot+'" fill="transparent"/><rect x="'+x+'" y="'+y+'" width="'+Math.max(2,step*.64)+'" height="'+Math.max(1,barh)+'" rx="'+Math.min(5,step*.2)+'" fill="url(#bar)"/><title>'+esc(short(a.date)+': '+a.count+' propostas')+'</title></g>'}).join('');
 const marks=arr.map((a,i)=>i%Math.max(1,Math.ceil(arr.length/5))===0?'<text x="'+(l+step*i+step/2)+'" y="'+(h-8)+'" text-anchor="middle" fill="#627085" font-size="11">'+esc(short(a.date))+'</text>':'').join('');
 return '<section class="panel"><div class="panel-head"><div><h2>Evolução de propostas</h2><p class="panel-sub">Volume pela data do primeiro envio</p></div><div class="segmented"><button data-chart="daily" class="'+(state.chart==='daily'?'selected':'')+'">Dia</button><button data-chart="weekly" class="'+(state.chart==='weekly'?'selected':'')+'">Semana</button></div></div><div class="chart-wrap"><svg viewBox="0 0 '+w+' '+h+'" aria-label="Gráfico de propostas por período"><defs><linearGradient id="bar" x2="0" y2="1"><stop stop-color="#6077eb"/><stop offset="1" stop-color="#3046c8"/></linearGradient></defs>'+grid+bars+marks+'</svg><div class="chart-tooltip"></div></div><div class="chart-caption"><i class="legend-dot"></i>Propostas únicas · '+fmt(d.total)+' no recorte</div></section>';
}
function funnel(d){
 return '<section class="panel"><div class="panel-head"><div><h2>Funil comercial</h2><p class="panel-sub">Projetos únicos observados</p></div><button class="link-btn" data-page="visao">Detalhes</button></div>'+
 [['Propostas',d.total,'#3046c8'],['Respostas',d.projects.filter(p=>p.events.some(e=>e.type==='message'&&e.data.role==='cliente'&&['resposta','recusa','resposta_substancial'].includes(e.data.kind))).length,'#6278e4'],['Aceites',d.projects.filter(p=>p.events.some(e=>e.type==='accept')).length,'#8b9af0'],['Garantias',d.projects.filter(p=>p.events.some(e=>e.type==='guarantee')).length,'#c65a3d']].map(([n,v,c])=>'<div class="funnel-row"><span>'+n+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.min(100,d.total?v/d.total*100:0)+'%;background:'+c+'"></div></div><b>'+v+'</b></div>').join('')+'</section>';
}
function profilePanel(d){
 const p=d.profile[0]?.data;
 return '<section class="panel"><div class="panel-head"><div><h2>Retrato do perfil</h2><p class="panel-sub">'+(p?'Coletado em '+date(d.profile[0].collectedAt):'Sem retrato coletado')+'</p></div><button class="link-btn" data-page="perfil">Detalhes</button></div><div class="profile-metrics">'+[['Nota',p?.rating],['Concluídos',p?.completed],['Visualizações',p?.views]].map(([l,v])=>'<div class="mini-stat"><strong>'+(v==null?'—':fmt(v))+'</strong><small>'+l+'</small></div>').join('')+'</div></section>';
}
function hero(){return '<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="line"></span> CENTRAL COMERCIAL · 99FREELAS</div><h1>Seu painel comercial</h1><p>Uma visão clara das propostas, conversas e resultados da LMX.</p><div class="hero-actions"><button class="btn light" data-page="propostas">'+icon('file')+'Explorar propostas</button><button class="btn ghost" data-page="followups">'+icon('clock')+'Ver follow-ups</button></div></div><img class="hero-art" src="/assets/hero.svg" alt=""></section>'}
function dashboard(d){
 return (state.page==='hoje'?'<header class="plain-heading"><div class="eyebrow">Central comercial · 99Freelas</div><h1>Hoje</h1><p>Prioridades e acompanhamento da LMX.</p></header>'+queuePanel(d):
 '<header class="plain-heading"><div class="eyebrow">Indicadores comerciais</div><h1>Visão geral</h1><p>Conversão e evolução por coorte de propostas.</p></header>')+
 section('Indicadores de conversão','Taxas por coorte com janelas completas e observáveis.',toolbar())+filterPanel()+kpis(d)+
 '<div class="secondary-metrics">'+['advanceResponse','acceptGuarantee'].map(k=>'<button class="mini-stat" data-metric="'+k+'"><strong>'+pct(d.metrics[k].rate)+'</strong><small>'+esc(d.metrics[k].label)+' · '+d.metrics[k].n+'/'+d.metrics[k].den+'</small></button>').join('')+'</div><p class="panel-sub">'+fmt(d.responseProjects)+' projetos com resposta humana observada no recorte.</p>'+
 '<div class="dashboard-grid">'+chart(d)+'</div><div class="lower-grid">'+funnel(d)+profilePanel(d)+'</div>'+
 notice('Última sincronização: '+(d.lastSyncAt?esc(when(d.lastSyncAt)):'Nunca sincronizado')+(d.truncated?' · A leitura atingiu o limite de registros.':''));
}
function heading(id){const [title,desc]=pageInfo[id];return '<header class="plain-heading"><div class="eyebrow">Workspace LMX</div><h1>'+title+'</h1><p>'+desc+'</p></header>'}
function tag(s,tone='neutral',ic=''){return '<span class="tag '+tone+'">'+(ic?icon(ic):'')+esc(label(s))+'</span>'}
function empty(text){return '<div class="empty">'+icon('info')+'<b>Sem registros disponíveis</b>'+esc(text)+'</div>'}
function proposals(d){
 const rows=d.projects.filter(p=>(!state.query||[p.title,p.projectId,p.category].some(x=>String(x).toLowerCase().includes(state.query.toLowerCase())))&&(!state.status||p.status===state.status));
 return heading('propostas')+section('Projetos e propostas',fmt(rows.length)+(rows.length===1?' projeto no recorte':' projetos no recorte'),toolbar())+filterPanel()+
 '<div class="toolbar" style="margin-bottom:12px"><label class="field">'+icon('search')+'<input id="search" placeholder="Pesquisar referência ou categoria" value="'+esc(state.query)+'" aria-label="Pesquisar propostas"></label>'+selectField('Estado',[['','Todos os estados'],['aberto','Aberto'],['encerrado','Encerrado']],state.status)+'</div>'+
 '<div class="records" id="recordList">'+(rows.length?rows.map(p=>'<button class="record" data-project="'+esc(p.projectId)+'"><div class="record-top">'+tag(p.category,'')+tag(p.status,p.status==='aberto'?'green':'neutral')+'</div><h3>'+esc(p.title||p.projectId)+'</h3><p>'+esc(p.projectId)+' · '+esc(label(p.origin))+'</p><div class="record-foot"><span>'+icon('calendar')+' '+date(p.firstProposal)+'</span><span>Ver linha do tempo</span></div></button>').join(''):empty('Ajuste os filtros ou aguarde a coleta.'))+'</div>';
}
function followups(d){
 let ms=d.milestones;
 if(state.queue==='due')ms=ms.filter(m=>['devido','elegivel','confirmacao_pendente'].includes(m.state));
 if(state.queue==='agreed')ms=ms.filter(m=>m.state==='remarcado');
 if(state.status)ms=ms.filter(m=>m.state===state.status);
 return heading('followups')+'<div class="stat-grid">'+[['review','Cobertura de revisão'],['send','Cobertura de envio'],['response','Resposta posterior']].map(([k,l])=>{const m=d.followup[k];return stat(l,pct(m.rate),m.n+' / '+m.den)}).join('')+'</div>'+notice('Resposta posterior usa a primeira resposta atribuível em até 24 horas ou até o contato seguinte. A associação não demonstra causalidade.')+section('Marcos de acompanhamento','Fila de avaliação, sem envio de mensagens.',toolbar())+filterPanel()+
 (state.queue?'<button class="link-btn" data-action="allqueue">Mostrar todos os marcos</button>':'')+
 '<div class="toolbar">'+selectField('Estado',[['','Todos os estados'],...['previsto','devido','aguardando_segundo','elegivel','dispensado','remarcado','cancelado','bloqueado','tentativa','confirmacao_pendente','confirmado'].map(s=>[s,label(s)])],state.status)+'</div>'+
 '<div class="records">'+(ms.length?ms.sort((a,b)=>a.dueAt.localeCompare(b.dueAt)).map(m=>'<button class="record" data-milestone="'+esc(m.key)+'"><div class="record-top">'+tag(m.code,'')+tag(m.state,['devido','confirmacao_pendente'].includes(m.state)?'warm':'neutral','clock')+'</div><h3>'+esc(m.title||m.projectId)+'</h3><p>'+esc(m.reason)+'</p><div class="record-foot"><span>Previsto '+when(m.dueAt)+'</span><span>Ver decisão</span></div></button>').join(''):empty('Nenhum marco coletado para este recorte.'))+'</div>';
}
function profile(d){
 return heading('perfil')+section('Retratos do perfil','Cada coleta preserva o rótulo e o período informado.')+
 (d.profile.length?'<div class="records">'+d.profile.map(e=>{const p=e.data;return '<section class="panel"><div class="panel-head"><div><h2>'+esc(p.profileVersion||'Retrato')+'</h2><p class="panel-sub">'+when(e.collectedAt)+'</p></div>'+tag(p.medal||'Retrato','')+'</div><div class="profile-metrics">'+[['Nota',p.rating],['Avaliações',p.reviews],['Recomendações',p.recommendations],['Concluídos',p.completed],[p.viewsLabel||'Visualizações',p.views],['Convites',p.invites]].map(([l,v])=>'<div class="mini-stat"><strong>'+(v==null?'—':fmt(v))+'</strong><small>'+esc(l)+'</small></div>').join('')+'</div>'+notice(p.viewsPeriod?'Período informado: '+esc(p.viewsPeriod):'Contador sem período informado. Exibido como retrato datado.')+'</section>'}).join('')+'</div>':empty('Aguardando um retrato verificável do perfil.'));
}
function sync(d){
 return heading('sincronizacao')+section('Saúde da coleta','Resultados dos últimos lotes recebidos.')+
 '<div class="stat-grid"><div class="mini-stat"><strong>'+d.batches.length+'</strong><small>Lotes recentes</small></div><div class="mini-stat"><strong>'+(d.batches[0]?when(d.batches[0].at):'—')+'</strong><small>Última tentativa</small></div><div class="mini-stat"><strong>'+d.batches.reduce((s,b)=>s+b.rejected,0)+'</strong><small>Rejeitados</small></div></div>'+notice('Último sucesso completo: '+(d.lastSyncAt?esc(when(d.lastSyncAt)):'Nunca sincronizado'))+
 '<div class="records">'+(d.batches.length?d.batches.map(b=>'<section class="record"><div class="record-top">'+tag(b.completeness,b.completeness==='completa'?'green':'warm')+tag(b.source,'')+'</div><h3>'+esc(b.id)+'</h3><p>'+when(b.at)+'</p><div class="profile-metrics">'+[['Aceitos',b.accepted],['Duplicados',b.duplicates],['Rejeitados',b.rejected]].map(([l,n])=>'<div class="mini-stat"><strong>'+n+'</strong><small>'+l+'</small></div>').join('')+'</div></section>').join(''):empty('Nenhum lote recebido. A integração autenticada precisa ser validada.'))+'</div>'+
 notice('Uma tentativa não confirma coleta completa. Verifique o resultado de cada lote.');
}
function stat(labelText,value,sub=''){
 return '<div class="mini-stat"><strong>'+esc(value)+'</strong><small>'+esc(labelText)+'</small>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
}
function finance(d){
 const f=d.allEvents.filter(e=>e.type==='finance').map(e=>e.data);
 const currencies=[...new Set(f.map(e=>e.currency).filter(Boolean))];
 const money=(v,c)=>v==null?'Não medido':new Intl.NumberFormat('pt-BR',{style:'currency',currency:c}).format(v);
 const sum=(rows,field)=>rows.length&&rows.every(x=>typeof x[field]==='number')?rows.reduce((n,x)=>n+x[field],0):null;
 return heading('financeiro')+section('Valores e esforço','Moedas e naturezas mantidas separadas.')+
 (currencies.length?'<div class="stack">'+currencies.map(c=>{
  const rows=f.filter(x=>x.currency===c),g=rows.filter(x=>x.kind==='garantia'),credits=rows.filter(x=>x.kind==='credito'),costs=rows.filter(x=>x.kind==='custo');
  const total=sum(g,'amount'),credit=sum(credits,'amount'),cost=sum(costs,'cost');
  const hours=sum(f.filter(x=>x.kind==='hora'&&x.activity==='comercial'),'hours');
  const debits=[...new Set(f.filter(x=>x.kind==='debito_conexao'&&x.debitId).map(x=>x.debitId))];
  const kinds=[...new Set(rows.map(x=>x.kind))];
  return '<section class="panel"><div class="panel-head"><h2>'+esc(c)+'</h2>'+tag('Fonte observada','green','check')+'</div><div class="stat-grid">'+
  stat('Ticket por garantia',total!=null&&g.length?money(total/g.length,c):'Não medido')+
  stat('Crédito recebido',money(credit,c))+
  stat('Margem de contribuição',credit!=null&&cost!=null?money(credit-cost,c):'Não medido',credit&&cost!=null?pct(Math.round((credit-cost)/credit*1000)/10):'')+
  stat('Horas comerciais',hours==null?'Não medido':fmt(hours)+' h')+
  stat('Valor por hora comercial',total!=null&&hours?money(total/hours,c):'Não medido')+
  stat('Conexões por garantia',debits.length&&g.length?fmt(debits.length/g.length):'Não medido')+
  '</div><div class="timeline">'+kinds.map(k=>'<div class="timeline-item"><b>'+esc(({garantia:'Garantia',credito:'Crédito',custo:'Custo direto',oferta:'Oferta',aceite:'Aceite'})[k]||k)+'</b><small>'+rows.filter(x=>x.kind===k).length+' registros</small></div>').join('')+'</div></section>';
 }).join('')+'</div>':empty('Valores, despesas e horas ainda não foram medidos por uma fonte autorizada.'))+
 notice('As razões dependem da cobertura dos registros. Valores líquidos esperados e créditos precisam ser identificados pela fonte.');
}
function deliveries(d){
 const rows=d.allEvents.filter(e=>e.type==='delivery').map(e=>e.data);
 const complete=rows.filter(x=>x.kind==='entregue'&&x.deliveredAt);
 const ontime=field=>{const valid=complete.filter(x=>x[field]);return valid.length?fmt(100*valid.filter(x=>Date.parse(x.deliveredAt)<=Date.parse(x[field])).length/valid.length)+'%':'Não medido'};
 return heading('entregas')+section('Prazos e qualidade','Registros de entrega e remarcação.')+
 '<div class="stat-grid">'+stat('No prazo original',ontime('originalDue'))+stat('No prazo vigente',ontime('currentDue'))+stat('Entregas observadas',fmt(complete.length))+'</div>'+
 (rows.length?'<div class="records">'+rows.map(e=>'<section class="record">'+tag(e.kind||'Entrega','')+'<h3>'+esc(e.projectId)+'</h3><p>Prazo original: '+date(e.originalDue)+'</p><p>Prazo vigente: '+date(e.currentDue)+'</p><p>Entrega: '+date(e.deliveredAt)+'</p><p>'+esc(e.reason||'')+'</p></section>').join('')+'</div>':empty('Nenhuma entrega verificada foi coletada.'))+
 notice('Os prazos originais e vigentes são preservados separadamente.');
}
function intelligence(d){
 const cats=d.options.categories,now=Date.parse(d.updatedAt);
 const groups=[['Alta','alta'],['Média','media'],['Baixa','baixa'],['Sem classificação','sem_classificacao']];
 const compare=(name,projects)=>{
  const mature=projects.filter(p=>p.coverage==='completa'&&Date.parse(p.firstProposal)+7*86400000<=now&&Date.parse(p.observedThrough||'')>=Date.parse(p.firstProposal)+7*86400000);
  const responses=mature.filter(p=>p.events.some(e=>e.type==='message'&&e.data.role==='cliente'&&['resposta','recusa','resposta_substancial'].includes(e.data.kind)&&Date.parse(e.occurredAt)<=Date.parse(p.firstProposal)+7*86400000)).length;
  return '<div class="funnel-row"><span>'+esc(name)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+(mature.length?100*responses/mature.length:0)+'%"></div></div><b>'+ (mature.length?Math.round(100*responses/mature.length)+'%':'—')+'</b></div><p class="panel-sub">'+responses+' respostas em '+mature.length+' propostas maduras · '+projects.length+' propostas</p>';
 };
 const times=d.projects.map(p=>{const msgs=p.events.filter(e=>e.type==='message'&&['cliente','segundo'].includes(e.data.role));const first=msgs.find(e=>e.data.role==='cliente');const answer=first&&msgs.find(e=>e.data.role==='segundo'&&e.occurredAt>first.occurredAt);return answer?(Date.parse(answer.occurredAt)-Date.parse(first.occurredAt))/3600000:null}).filter(x=>x!=null).sort((a,b)=>a-b);
 const median=times.length>=5?fmt(Math.round((times[Math.floor((times.length-1)/2)]+times[Math.ceil((times.length-1)/2)])/2*10)/10)+' h':'Não medido';
 const p90=times.length>=5?fmt(Math.round(times[Math.ceil(times.length*.9)-1]*10)/10)+' h':'Não medido';
 return heading('inteligencia')+section('Comparação de recortes','Resposta em 7 dias por grupo observável.',toolbar())+filterPanel()+
 '<div class="lower-grid"><section class="panel"><h2>Por aderência</h2>'+groups.map(([n,k])=>compare(n,d.projects.filter(p=>p.affinity===k))).join('')+'</section>'+
 '<section class="panel"><h2>Por categoria</h2>'+cats.map(c=>compare(c,d.projects.filter(p=>p.category===c))).join('')+'</section></div>'+
 '<section class="panel" style="margin-top:15px"><h2>Tempo de resposta manual</h2><div class="stat-grid">'+stat('Mediana',median)+stat('Percentil 90',p90)+stat('Observações',fmt(times.length))+'</div></section>'+
 notice('Classificações retrospectivas precisam de identificação. Diferenças observadas não demonstram causalidade.');
}
function reportRows(d){
 const rows=[['Fonte','99Freelas'],['Última sincronização',d.lastSyncAt||'Nunca sincronizado'],['Período',state.days||'Histórico'],['Categoria',state.category||'Todas'],['Origem',state.origin||'Todas'],['Aderência',state.affinity||'Todas'],[],['Indicador','Numerador','Denominador','Taxa (%)','Definição','Exclusões']];
 for(const m of Object.values(d.metrics))rows.push([m.label,m.n,m.den,m.rate??'Sem dados',m.definition,Object.entries(m.exclusions||{}).map(([k,v])=>k+': '+v).join(' / ')]);
 return rows;
}
function reports(d){
 return heading('relatorios')+section('Relatório do recorte','Exportação privada dos indicadores agregados.',toolbar())+filterPanel()+kpis(d)+
 '<div class="lower-grid"><section class="panel"><h2>Exportar indicadores</h2><p class="panel-sub">Inclui período, filtros, cobertura e data de referência.</p><div class="toolbar" style="margin-top:14px"><button class="btn" data-action="csv">'+icon('download')+'CSV</button><button class="btn outline" data-action="print">'+icon('report')+'Imprimir / PDF</button></div></section>'+profilePanel(d)+'</div>'+
 notice('A exportação contém apenas indicadores agregados. Conversas integrais não são exportadas.');
}
function render(){
 nav();modeLabel();if(!state.data)return;
 const d=state.data;
 const content=state.page==='hoje'||state.page==='visao'?dashboard(d):state.page==='propostas'?proposals(d):state.page==='followups'?followups(d):state.page==='perfil'?profile(d):state.page==='sincronizacao'?sync(d):state.page==='financeiro'?finance(d):state.page==='entregas'?deliveries(d):state.page==='inteligencia'?intelligence(d):reports(d);
 $('#content').innerHTML=(!d.hasCollection?'<div class="collection-banner" role="status">'+icon('sync')+'<div><b>Aguardando primeira coleta</b><p>Nunca sincronizado · Os indicadores serão preenchidos após uma coleta autorizada.</p></div></div>':'')+content;
}
function modal(title,body){
 $('#dialogContent').innerHTML='<div class="dialog-head"><h2>'+esc(title)+'</h2><button class="close" data-action="close" aria-label="Fechar">'+icon('x')+'</button></div>'+body;
 if(!$('#dialog').open)$('#dialog').showModal();
}
function metricModal(k){
 const d=state.data,m=d.metrics[k];
 const exclusions=Object.entries(m.exclusions||{}).filter(([,n])=>n).map(([k,n])=>esc(({janela_incompleta:'Janela incompleta',cobertura_parcial:'Cobertura parcial',nao_medido:'Não medido',atualizacao_atrasada:'Atualização atrasada'})[k]||k)+' · '+n).join('<br>');
 modal(m.label,'<div class="stat-grid">'+stat('Taxa',pct(m.rate))+stat('Numerador',m.n)+stat('Denominador',m.den)+'</div><p>'+esc(m.definition)+'</p>'+
 notice('Fonte 99Freelas · Referência '+esc(when(m.referenceAt)))+
 (exclusions?'<p>Exclusões por motivo<br>'+exclusions+'</p>':'')+
 '<div class="stack">'+d.projects.filter(p=>(m.ids||[]).includes(p.projectId)).map(p=>'<button class="record" data-project="'+esc(p.projectId)+'"><b>'+esc(p.title||p.projectId)+'</b><p>'+date(p.firstProposal)+'</p></button>').join('')+'</div>');
}
function projectModal(id){
 const p=state.data.operations.projects.find(x=>x.projectId===id);if(!p)return;
 const names={project:'Projeto observado',proposal:'Proposta enviada',message:'Evento de conversa',advance:'Avanço',accept:'Aceite',guarantee:'Garantia',close:'Encerramento',milestone:'Marco de follow-up',attempt:'Tentativa'};
 modal(p.title||p.projectId,'<div class="toolbar" style="margin-top:10px">'+tag(p.category,'')+tag(p.origin,'')+tag(p.affinity,'')+'</div><div class="timeline">'+p.events.map(e=>'<div class="timeline-item"><b>'+esc(names[e.type]||e.type)+'</b><small>'+when(e.occurredAt)+' · '+esc(e.data.role||e.data.code||e.data.kind||'Evento')+' · 99Freelas · revisão '+(e.revision||1)+'</small>'+(e.evidence?'<small>Evidência '+esc(e.evidence)+'</small>':'')+(e.data.reason?'<p>'+esc(e.data.reason)+'</p>':'')+'</div>').join('')+'</div>');
}
function roundAt(v){
 if(!v)return null;
 const at=Date.parse(v);if(!Number.isFinite(at))return null;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(at));
 const part=t=>day.find(p=>p.type===t).value;
 let round=Date.parse(part('year')+'-'+part('month')+'-'+part('day')+'T22:30:00Z');
 if(round<at)round+=86400000;
 return new Date(round).toISOString();
}
function milestoneModal(k){
 const m=state.data.operations.projects.flatMap(p=>p.plan).find(x=>x.key===k);if(!m)return;
 modal(m.code+' · '+label(m.state),'<p><b>'+esc(m.title||m.projectId)+'</b></p><div class="timeline">'+[['Motivo',m.reason],['Referência',when(m.referenceAt)],['Vencimento do marco',when(m.dueAt)],['Rodada prevista',when(roundAt(m.dueAt))],['Horário combinado',m.rescheduledAt?when(m.rescheduledAt):'Sem acordo registrado'],['Verificação',when(m.verifiedAt)],['Regra',m.ruleVersion],['Verificador',m.verifier||(m.derived?'Regra calculada':'Não medido')]].map(([a,b])=>'<div class="timeline-item"><b>'+a+'</b><small>'+esc(b)+'</small></div>').join('')+'</div>'+notice((m.derived?'Previsão calculada. ':'Decisão registrada. ')+'A decisão de envio pertence à rotina autorizada na plataforma.'));
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='keyLogin')return;e.preventDefault();
 const form=e.target,button=form.querySelector('button'),error=$('#loginError');button.disabled=true;error.textContent='';
 try{
  const r=await fetch('/auth/key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:$('#accessKey').value})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao entrar');
  state.session={...state.session,authenticated:true};state.data=null;document.body.classList.remove('signed-out');await load();
 }catch(err){error.textContent=err.message}finally{button.disabled=false;form.reset()}
});

async function logout(){
 clearPrivate();state.session={...state.session,authenticated:false};
 $('#content').innerHTML='<div class="loading">Encerrando sessão…</div>';
 try{const r=await fetch('/auth/logout',{method:'POST'});if(!r.ok)throw Error();loginScreen()}
 catch{$('#content').innerHTML='<div class="empty"><b>Não foi possível encerrar a sessão</b><p>Confirme a saída antes de deixar o dispositivo.</p><button class="btn outline" data-action="logout">Tentar sair novamente</button></div>'}
}
function exportCsv(){
 const d=state.data;if(!d)return;
 const rows=reportRows(d);
 const csv='\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='LMX-indicadores.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('CSV preparado');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,[data-point]');if(!b)return;
 if(b.dataset.page){if($('#dialog').open)$('#dialog').close();go(b.dataset.page);return}
 if(b.dataset.queue){
  const q=queues(state.data).find(x=>x.id===b.dataset.queue);if(q)modal(q.name,'<div class="stack">'+q.items.map(queueItem).join('')+'</div>');return;
 }
 if(b.dataset.metric){metricModal(b.dataset.metric);return}
 if(b.dataset.project){projectModal(b.dataset.project);return}
 if(b.dataset.milestone){milestoneModal(b.dataset.milestone);return}
 if(b.dataset.chart){state.chart=b.dataset.chart;render();return}
 if(b.id==='menuToggle'){const open=!$('#sidebar').classList.contains('open');$('#sidebar').classList.toggle('open',open);$('#scrim').hidden=!open;b.setAttribute('aria-expanded',String(open));return}
 if(b.id==='modeButton'){logout();return}
 switch(b.dataset.action){
  case 'close':$('#dialog').close();break;
  case 'filters':state.filtersOpen=!state.filtersOpen;render();break;
  case 'clear':state.category='';state.origin='';state.affinity='';load();break;
  case 'allqueue':state.queue='';state.status='';render();break;
  case 'retry':load();break;
  case 'bootstrap':bootstrap();break;
  case 'logout':logout();break;
  case 'csv':exportCsv();break;
  case 'print':{
   const sheet=document.createElement('section');sheet.className='print-sheet';
   sheet.innerHTML='<h1>Relatório comercial LMX</h1>'+reportRows(state.data).map(row=>'<p>'+row.map(esc).join(' · ')+'</p>').join('');
   document.body.append(sheet);window.print();break;
  }
 }
});
document.addEventListener('change',e=>{
 const id=e.target.dataset.filter;if(!id)return;const v=e.target.value;
 if(id==='Estado'){state.status=v;render();return}
 if(id==='Período')state.days=Number(v);if(id==='Categoria')state.category=v;if(id==='Origem')state.origin=v;if(id==='Aderência')state.affinity=v;load();
});
document.addEventListener('input',e=>{
 if(e.target.id!=='search')return;state.query=e.target.value;
 const pos=e.target.selectionStart;render();const input=$('#search');input?.focus();input?.setSelectionRange(pos,pos);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();if((e.key==='Enter'||e.key===' ')&&e.target.hasAttribute('data-point')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
function pointTip(e){
 const el=e.target.closest('[data-point]');if(!el||!state.data)return;
 const wrap=el.closest('.chart-wrap'),tip=wrap?.querySelector('.chart-tooltip');if(!tip)return;
 let arr=state.data.series;if(state.chart==='weekly'){const groups=[];for(let i=0;i<arr.length;i+=7)groups.push({date:arr[i].date,count:arr.slice(i,i+7).reduce((s,x)=>s+x.count,0)});arr=groups}
 const a=arr[Number(el.dataset.point)];if(!a)return;
 tip.textContent=short(a.date)+' · '+a.count+' propostas';const rect=el.getBoundingClientRect(),box=wrap.getBoundingClientRect();tip.style.left=Math.max(0,Math.min(box.width-145,rect.left-box.left))+'px';tip.style.top='0px';tip.style.display='block';
}
document.addEventListener('pointerover',pointTip);document.addEventListener('focusin',pointTip);
document.addEventListener('pointerout',e=>{if(e.target.closest('.chart-wrap')){const t=e.target.closest('.chart-wrap').querySelector('.chart-tooltip');if(t)t.style.display='none'}});
document.addEventListener('focusout',e=>{if(e.target.closest('.chart-wrap')){const t=e.target.closest('.chart-wrap').querySelector('.chart-tooltip');if(t)t.style.display='none'}});
$('#scrim').addEventListener('click',closeMenu);
window.addEventListener('popstate',()=>{state.page=titles[location.hash.slice(1)]?location.hash.slice(1):'hoje';render()});
$('#workspaceIcon').innerHTML=icon('grid');$('#menuToggle').innerHTML=icon('menu');
bootstrap();

window.addEventListener('afterprint',()=>document.querySelectorAll('body > .print-sheet').forEach(el=>el.remove()));

window.addEventListener('pageshow',e=>{if(e.persisted){clearPrivate();bootstrap()}});
