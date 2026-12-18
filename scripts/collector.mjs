// Transporte para o Copiloto. Recebe um lote JSON por stdin e nunca envia mensagens à 99Freelas.
const endpoint=process.env.LMX_INGEST_URL,token=process.env.LMX_INGEST_TOKEN;
if(!endpoint||!token)throw Error('Configure LMX_INGEST_URL e LMX_INGEST_TOKEN no ambiente seguro do coletor.');
const url=new URL(endpoint);
const localTest=process.argv.includes('--test-local')&&url.protocol==='http:'&&url.hostname==='127.0.0.1';
if((url.protocol!=='https:'&&!localTest)||url.pathname!=='/api/ingest'||url.username||url.password||url.search)throw Error('Endpoint HTTPS inválido.');
const chunks=[];let length=0;
for await(const chunk of process.stdin){length+=chunk.length;if(length>128000)throw Error('Lote excede o limite.');chunks.push(chunk)}
const body=Buffer.concat(chunks).toString('utf8'),batch=JSON.parse(body);
if(batch.schema!==1||!batch.batchId||!Array.isArray(batch.events)||batch.events.length>80)throw Error('Lote inválido.');
for(let attempt=0;attempt<4;attempt++){
 let r;
 try{r=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body,redirect:'error',signal:AbortSignal.timeout(20000)})}catch(e){if(attempt===3)throw Error('Falha de transporte. Reutilize o mesmo lote e identificador.');}
 if(r?.ok){const result=await r.json();process.stdout.write(JSON.stringify(result)+'\n');if(result.results.some(x=>x.status==='rejeitado'))process.exitCode=2;break}
 if(r&&![429,500,502,503,504].includes(r.status))throw Error('Ingestão recusada, HTTP '+r.status+'.');
 if(attempt===3)throw Error('Tentativas esgotadas. Reutilize o mesmo lote e identificador.');
 await new Promise(resolve=>setTimeout(resolve,500*2**attempt));
}
