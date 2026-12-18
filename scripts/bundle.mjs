import { readFile, writeFile, readdir } from 'node:fs/promises';
const assets = {};
async function walk(dir, prefix='') {
  for (const ent of await readdir(dir, {withFileTypes:true})) {
    const rel = prefix + ent.name;
    if (ent.isDirectory()) await walk(dir+'/'+ent.name, rel+'/');
    else if(rel.endsWith('.ttf.b64')) assets['/'+rel.slice(0,-4)] = Buffer.from((await readFile(dir+'/'+ent.name,'utf8')).trim(),'base64').toString('base64');
    else assets['/'+rel] = (await readFile(dir+'/'+ent.name)).toString('base64');
  }
}
await walk('client');
const migrations = [];
for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()){
  migrations.push((await readFile('drizzle/'+file,'utf8')).split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean));
}
const atomic = await readFile('src/atomic-ingest.js','utf8');
const transport = await readFile('src/kv-transport.js','utf8');
const storage = await readFile('src/storage.js','utf8');
const model = await readFile('src/model.js','utf8');
const auth = await readFile('src/auth.js','utf8');
const worker = await readFile('src/worker.js','utf8');
await writeFile('dist/server/index.js', 'const ASSETS = '+JSON.stringify(assets)+';\nconst SQL_MIGRATIONS = '+JSON.stringify(migrations)+';\n'+atomic+'\n'+storage+'\n'+model+'\n'+auth+'\n'+transport+'\n'+worker);
