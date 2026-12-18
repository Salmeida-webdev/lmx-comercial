// Cliente de serviço. Credenciais são injetadas pelo ambiente seguro do executor.
const [command]=process.argv.slice(2);
if(!['read','write'].includes(command))throw Error('Use read ou write.');
const testing=process.argv.includes('--test-local');
const origin=testing?process.env.LMX_COPILOT_TEST_ORIGIN:'https://lmxcomercial.netlify.app';
if(!origin)throw Error('Origem não configurada.');
const url=new URL(origin);
if(testing?(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!=='/'||url.username||url.password||url.search||url.hash):url.origin!=='https://lmxcomercial.netlify.app')throw Error('Origem inválida.');
const token=process.env[command==='read'?'LMX_COPILOT_READ_TOKEN':'LMX_COPILOT_WRITE_TOKEN'];
if(!token||token.length<32)throw Error('Credencial de serviço ausente ou inválida.');
const headers={authorization:'Bearer '+token};
let body;
if(command==='write'){
 const chunks=[];let size=0;
 for await(const c of process.stdin){size+=c.length;if(size>128000)throw Error('Lote excede o limite.');chunks.push(c)}
 body=Buffer.concat(chunks).toString('utf8');
 const batch=JSON.parse(body);
 if(batch.schema!==1||batch.source!=='99freelas'||!Array.isArray(batch.events)||batch.events.length>80)throw Error('Lote inválido.');
 headers['content-type']='application/json';
}
const response=await fetch(new URL(command==='read'?'/api/copilot/summary':'/api/ingest',url),{method:command==='read'?'GET':'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});
if(!response.ok)throw Error('Serviço recusou a operação, HTTP '+response.status+'.');
const result=await response.json();
process.stdout.write(JSON.stringify(result)+'\n');
if(command==='write'&&result.results.some(r=>r.status==='rejeitado'))process.exitCode=2;
