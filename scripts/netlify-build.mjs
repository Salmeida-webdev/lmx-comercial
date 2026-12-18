import {cp,mkdir,writeFile,readFile,readdir,unlink,rm} from 'node:fs/promises';
const origin=process.env.WORKER_ORIGIN||'https://lmx-comercial-api.aresta-mobilidade.workers.dev';
if(!/^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(origin))throw Error('Origem HTTPS inválida');
await rm('netlify-dist',{recursive:true,force:true});
await mkdir('netlify-dist',{recursive:true});
await cp('client','netlify-dist',{recursive:true});
await writeFile('netlify-dist/_redirects','/api/* '+origin+'/api/:splat 200!\n/auth/* '+origin+'/auth/:splat 200!\n');
await writeFile('netlify-dist/_headers',[
 '/*',
 "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
 '  X-Content-Type-Options: nosniff',
 '  X-Frame-Options: DENY',
 '  Referrer-Policy: same-origin',
 '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
 '/assets/*',
 '  Cache-Control: public, max-age=86400',
 '/app.js',
 '  Cache-Control: public, max-age=300',
 '/app.css',
 '  Cache-Control: public, max-age=300',
 ''
].join('\n'));
for(const name of await readdir('netlify-dist/assets')){
 if(!name.endsWith('.ttf.b64'))continue;
 const path='netlify-dist/assets/'+name;
 await writeFile(path.slice(0,-4),Buffer.from((await readFile(path,'utf8')).trim(),'base64'));
 await unlink(path);
}
