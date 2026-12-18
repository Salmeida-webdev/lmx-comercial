import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {makeView} from '../dist/server/index.js';

function ui(){
 const elements=new Map(),events={},calls=[];let authenticated=false,failed=false;
 function element(){
  const classes=new Set();
  return {innerHTML:'',textContent:'',hidden:false,open:false,
   classList:{add:(...v)=>v.forEach(x=>classes.add(x)),remove:(...v)=>v.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),toggle(x){classes.has(x)?classes.delete(x):classes.add(x)}},
   setAttribute(){},focus(){},close(){this.open=false},showModal(){this.open=true},querySelector(){return element()},addEventListener(){}};
 }
 const document={body:element(),querySelector(s){if(!elements.has(s))elements.set(s,element());return elements.get(s)},querySelectorAll(){return []},addEventListener(n,f){events[n]=f}};
 const location={hash:''},window={scrollTo(){},addEventListener(){}},history={pushState(){}};
 const fetch=async path=>{
  calls.push(path);let status=200,data={};
  if(path==='/api/session')data={authenticated,keyLogin:true};
  else if(path==='/auth/key'){authenticated=true;data={authenticated:true}}
  else if(path==='/auth/logout'){authenticated=false;data={authenticated:false}}
  else if(path.startsWith('/api/dashboard')){if(failed)status=503;else if(!authenticated)status=401;else data={...makeView([],Date.now(),{days:90}),batches:[],hasCollection:false,lastSyncAt:null}}
  return {ok:status===200,status,json:async()=>data};
 };
 const ctx=vm.createContext({document,window,location,history,fetch,URLSearchParams,Intl,Date,Set,console,setTimeout,clearTimeout});
 vm.runInContext(readFileSync('client/app.js','utf8'),ctx);
 return {ctx,document,calls,events,failed:v=>failed=v,authenticate:()=>authenticated=true,flush:()=>new Promise(r=>setImmediate(r))};
}
test('interface inicia fechada, mostra estado vazio e limpa dados na saída e na falha',async()=>{
 const t=ui();await t.flush();
 assert.match(t.document.querySelector('#content').innerHTML,/Área privada/);
 assert.equal(t.calls.some(x=>x.startsWith('/api/dashboard')),false);
 t.authenticate();await vm.runInContext('bootstrap()',t.ctx);
 assert.match(t.document.querySelector('#content').innerHTML,/Aguardando primeira coleta/);
 assert.match(t.document.querySelector('#content').innerHTML,/Sem dados/);
 assert.match(t.document.querySelector('#content').innerHTML,/Nunca sincronizado/);
 vm.runInContext("go('relatorios')",t.ctx);
 assert.match(t.document.querySelector('#content').innerHTML,/CSV/);
 t.failed(true);await vm.runInContext('load()',t.ctx);
 assert.match(t.document.querySelector('#content').innerHTML,/Dados indisponíveis/);
 t.failed(false);await vm.runInContext('bootstrap()',t.ctx);
 await vm.runInContext('logout()',t.ctx);
 assert.match(t.document.querySelector('#content').innerHTML,/Área privada/);
 assert.equal(t.document.querySelector('#nav').innerHTML,'');
});
