import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { LocalD1 } from './local-db.mjs';
execFileSync('bash',['scripts/build.sh'],{stdio:'inherit'});
const {default:worker}=await import('../dist/server/index.js');
mkdirSync('.local',{recursive:true});
const fresh=!existsSync('.local/preview.sqlite');
const DB=new LocalD1('.local/preview.sqlite');
if(fresh)DB.migrate(readFileSync('drizzle/0000_initial.sql','utf8'));
if(!DB.db.prepare("PRAGMA table_info(event_log)").all().some(c=>c.name==='evidence_ref'))DB.migrate(readFileSync('drizzle/0001_collection_evidence.sql','utf8'));
createServer(async(req,res)=>{
 try{
  if(['/__qa/mobile','/__qa/mobile/360','/__qa/mobile/390'].includes(req.url)){
   const width=req.url.endsWith('/360')?360:390;
   res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
   res.end('<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revisão local em 390 px</title><body style="margin:0;background:#d9dde7;display:flex;justify-content:center;min-height:100vh"><iframe title="Painel em ' + width + ' px" src="/" style="width:'+width+'px;height:95vh;margin:12px;border:1px solid #a5aab7;border-radius:15px;background:white"></iframe></body></html>');return;
  }
  const chunks=[];for await(const c of req)chunks.push(c);
  const headers=new Headers(req.headers);
  headers.set('oai-authenticated-user-id','local-preview');
  const request=new Request('http://localhost'+req.url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
  const response=await worker.fetch(request,{DB,DEV_AUTH_ENABLED:'true',DEV_TRUSTED_HOST:'localhost',DEV_ALLOWED_USER_ID:'local-preview'},{});
  const responseHeaders=Object.fromEntries(response.headers);
  // Somente na prévia local, permite o quadro de teste da mesma origem.
  responseHeaders['x-frame-options']='SAMEORIGIN';
  responseHeaders['content-security-policy']=responseHeaders['content-security-policy']?.replace("frame-ancestors 'none'","frame-ancestors 'self'");
  res.writeHead(response.status,responseHeaders);res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Falha local')}
}).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Preview local iniciado'));
