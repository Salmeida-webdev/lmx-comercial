// Adapter used only inside the Worker. The Durable Object has no public route.
class ObjectD1 {
 constructor(namespace){this.stub=namespace.get(namespace.idFromName('lmx-comercial-producao-v1'))}
 async send(op,statements){
  const r=await this.stub.fetch('https://storage.internal/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op,statements})});
  if(!r.ok)throw Error('storage');return await r.json();
 }
 prepare(sql){
  const statement={sql,values:[]},db=this;
  return {statement,bind(...values){statement.values=values;return this},
   async first(){return (await db.send('query',[statement]))[0]??null},
   async all(){return {results:await db.send('query',[statement])}},
   async run(){await db.send('query',[statement]);return {success:true}}};
 }
 async batch(statements){return this.send('batch',statements.map(s=>s.statement))}
 async commitIngest(body,digest,candidates){
  const r=await this.stub.fetch('https://storage.internal/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'ingest',body,digest,candidates})});
  if(!r.ok)throw Error('storage');return await r.json();
 }
}
export class LmxStorage {
 constructor(ctx){
  this.ctx=ctx;const sql=ctx.storage.sql;
  ctx.storage.transactionSync(()=>{
   sql.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)');
   for(let i=0;i<SQL_MIGRATIONS.length;i++){
    if(sql.exec('SELECT version FROM schema_migrations WHERE version = ?',i+1).toArray().length)continue;
    for(const statement of SQL_MIGRATIONS[i])sql.exec(statement);
    sql.exec('INSERT INTO schema_migrations (version) VALUES (?)',i+1);
   }
  });
 }
 async fetch(request){
  if(request.method!=='POST')return new Response(null,{status:405});
  try{
   const payload=await request.json();
   const {op,statements}=payload;
   if(op==='ingest'){
    if(!payload.body||!Array.isArray(payload.candidates)||payload.candidates.length>80)return new Response(null,{status:400});
    return Response.json(this.ctx.storage.transactionSync(()=>commitSqlIngest(this.ctx.storage.sql,payload.body,payload.digest,payload.candidates)));
   }
   if(!['query','batch'].includes(op)||!Array.isArray(statements)||statements.length>100)return new Response(null,{status:400});
   const execute=()=>statements.map(({sql,values})=>this.ctx.storage.sql.exec(sql,...values).toArray());
   const result=op==='batch'?this.ctx.storage.transactionSync(execute):execute();
   return Response.json(op==='query'?result[0]:result);
  }catch{return new Response(null,{status:500})}
 }
}
