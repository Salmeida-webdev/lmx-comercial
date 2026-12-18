// Sessões assinadas e OIDC opcional. A identidade de desenvolvimento exige configuração explícita.
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unb64(v){return Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
const encodeText=s=>new TextEncoder().encode(s);
const decodeText=b=>new TextDecoder().decode(b);
function cookieValue(req,name){return (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)}
async function sessionKey(secret){return crypto.subtle.importKey('raw',encodeText(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function signCookie(obj,secret){const data=b64url(encodeText(JSON.stringify(obj)));const sig=await crypto.subtle.sign('HMAC',await sessionKey(secret),encodeText(data));return data+'.'+b64url(sig)}
async function readCookie(req,name,secret){
 if(!secret)return null;const val=cookieValue(req,name);if(!val)return null;
 try{const [data,sig,...rest]=val.split('.');if(rest.length||!await crypto.subtle.verify('HMAC',await sessionKey(secret),unb64(sig),encodeText(data)))return null;const obj=JSON.parse(decodeText(unb64(data)));return obj.exp>Date.now()/1000?obj:null}catch{return null}
}
function keyConfigured(env){return /^[a-f0-9]{64}$/.test(env.LOGIN_KEY_SHA256||'')&&env.SESSION_SECRET?.length>=32&&/^https:\/\/[^/]+$/.test(env.APP_ORIGIN||'')}
function oidcConfigured(env){return !!(env.OIDC_ISSUER&&env.OIDC_CLIENT_ID&&env.OIDC_CLIENT_SECRET&&env.SESSION_SECRET?.length>=32&&env.OIDC_ALLOWED_SUB&&env.APP_ORIGIN?.startsWith('https://'))}
async function identity(request,env){
 const host=new URL(request.url).hostname;
 if(env.DEV_AUTH_ENABLED==='true'&&host===env.DEV_TRUSTED_HOST){
  const user=request.headers.get('oai-authenticated-user-id');if(user&&env.DEV_ALLOWED_USER_ID&&user===env.DEV_ALLOWED_USER_ID)return user;
 }
 if(!keyConfigured(env)&&!oidcConfigured(env))return null;
 const session=await readCookie(request,'__Host-lmx-session',env.SESSION_SECRET);
 if(keyConfigured(env)&&session?.auth==='key'&&session.sub==='owner')return 'owner';
 return oidcConfigured(env)&&session?.auth==='oidc'&&session.sub===env.OIDC_ALLOWED_SUB?session.sub:null;
}
async function oidcMetadata(env){
 const issuer=env.OIDC_ISSUER.replace(/\/$/,'');if(!issuer.startsWith('https://'))throw Error('issuer');
 const r=await fetch(issuer+'/.well-known/openid-configuration');if(!r.ok)throw Error('discovery');
 const m=await r.json();if(m.issuer!==issuer||![m.authorization_endpoint,m.token_endpoint,m.jwks_uri].every(v=>typeof v==='string'&&v.startsWith('https://')))throw Error('metadata');return m;
}
async function verifyIdToken(token,meta,env,nonce){
 const [head,body,sig]=token.split('.');const h=JSON.parse(decodeText(unb64(head))),p=JSON.parse(decodeText(unb64(body)));
 if(h.alg!=='RS256'||!h.kid||p.iss!==meta.issuer||!(Array.isArray(p.aud)?p.aud.includes(env.OIDC_CLIENT_ID):p.aud===env.OIDC_CLIENT_ID)||p.exp<=Date.now()/1000||p.nonce!==nonce||p.sub!==env.OIDC_ALLOWED_SUB)throw Error('claims');
 const r=await fetch(meta.jwks_uri);if(!r.ok)throw Error('jwks');const jwks=await r.json();const key=jwks.keys.find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig'));
 if(!key)throw Error('key');const pub=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,unb64(sig),encodeText(head+'.'+body)))throw Error('signature');return p;
}
function authRedirect(location,cookies=[]){
 const headers=new Headers({...SECURITY,location});for(const c of cookies)headers.append('set-cookie',c);return new Response(null,{status:302,headers});
}
const cookieHeader=(name,value,age)=>name+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
async function authRoute(request,env,path){
 if(path==='/auth/key'){
  if(!keyConfigured(env)||!env.DB)return jsonResponse({error:'Acesso privado não configurado'},503);
  if(request.method!=='POST'||request.headers.get('origin')!==env.APP_ORIGIN)return jsonResponse({error:'Origem inválida'},403);
  const minute=Math.floor(Date.now()/60000),bucket='login:'+minute;
  await env.DB.prepare('DELETE FROM ingest_rate WHERE expires_at < ?').bind(new Date().toISOString()).run();
  const limit=await env.DB.prepare('INSERT INTO ingest_rate (bucket,count,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,new Date((minute+2)*60000).toISOString()).first();
  if(limit.count>15)return jsonResponse({error:'Muitas tentativas. Aguarde um minuto.'},429);
  const reader=request.body?.getReader();let size=0,chunks=[];
  if(!reader)return jsonResponse({error:'Credencial ausente'},400);
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();return jsonResponse({error:'Corpo muito grande'},413)}chunks.push(value)}
  let key;try{const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}key=JSON.parse(decodeText(bytes)).key}catch{return jsonResponse({error:'JSON inválido'},400)}
  const digest=await hash(typeof key==='string'?key:'');let difference=0;
  for(let i=0;i<64;i++)difference|=digest.charCodeAt(i)^env.LOGIN_KEY_SHA256.charCodeAt(i);
  if(difference)return jsonResponse({error:'Credencial inválida'},401);
  const session=await signCookie({sub:'owner',auth:'key',exp:Math.floor(Date.now()/1000)+28800},env.SESSION_SECRET);
  const response=jsonResponse({authenticated:true});response.headers.append('set-cookie',cookieHeader('__Host-lmx-session',session,28800));return response;
 }
 if(path==='/auth/logout'){
  if(request.method!=='POST'||request.headers.get('origin')!==env.APP_ORIGIN)return jsonResponse({error:'Origem inválida'},403);
  const response=jsonResponse({authenticated:false});response.headers.append('set-cookie',cookieHeader('__Host-lmx-session','',0));return response;
 }
 if(!oidcConfigured(env))return jsonResponse({error:'Login externo não configurado'},503);
 const origin=new URL(env.APP_ORIGIN).origin, callback=origin+'/auth/callback';
 if(path==='/auth/logout'){
  if(request.method!=='POST'||request.headers.get('origin')!==origin)return jsonResponse({error:'Origem inválida'},403);
  return authRedirect(origin,[cookieHeader('__Host-lmx-session','',0)]);
 }
 if(request.method!=='GET')return jsonResponse({error:'Método inválido'},405);
 if(path==='/auth/login'){
  const meta=await oidcMetadata(env),random=()=>b64url(crypto.getRandomValues(new Uint8Array(32)));
  const state=random(),nonce=random(),verifier=random(),challenge=b64url(await crypto.subtle.digest('SHA-256',encodeText(verifier)));
  const tx=await signCookie({state,nonce,verifier,exp:Math.floor(Date.now()/1000)+600},env.SESSION_SECRET);
  const url=new URL(meta.authorization_endpoint);for(const [k,v] of Object.entries({response_type:'code',client_id:env.OIDC_CLIENT_ID,redirect_uri:callback,scope:'openid',state,nonce,code_challenge:challenge,code_challenge_method:'S256'}))url.searchParams.set(k,v);
  return authRedirect(url.toString(),[cookieHeader('__Host-lmx-tx',tx,600)]);
 }
 if(path==='/auth/callback'){
  const url=new URL(request.url),tx=await readCookie(request,'__Host-lmx-tx',env.SESSION_SECRET);
  if(!tx||url.searchParams.get('state')!==tx.state||!url.searchParams.get('code'))return jsonResponse({error:'Sessão de login inválida'},401);
  const meta=await oidcMetadata(env),r=await fetch(meta.token_endpoint,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code:url.searchParams.get('code'),redirect_uri:callback,client_id:env.OIDC_CLIENT_ID,client_secret:env.OIDC_CLIENT_SECRET,code_verifier:tx.verifier})});
  if(!r.ok)return jsonResponse({error:'Falha na autenticação'},401);
  const tokens=await r.json();let claims;try{claims=await verifyIdToken(tokens.id_token,meta,env,tx.nonce)}catch{return jsonResponse({error:'Identidade inválida'},401)}
  const session=await signCookie({sub:claims.sub,auth:'oidc',exp:Math.floor(Date.now()/1000)+28800},env.SESSION_SECRET);
  return authRedirect(origin,[cookieHeader('__Host-lmx-session',session,28800),cookieHeader('__Host-lmx-tx','',0)]);
 }
 return jsonResponse({error:'Rota não encontrada'},404);
}
