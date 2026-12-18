import { DatabaseSync } from 'node:sqlite';
export class LocalD1 {
 constructor(path=':memory:'){this.db=new DatabaseSync(path)}
 migrate(sql){for(const s of sql.split('--> statement-breakpoint'))if(s.trim())this.db.exec(s)}
 prepare(sql){const db=this.db;let values=[];return {
  bind(...v){values=v;return this},
  async first(){return db.prepare(sql).get(...values)??null},
  async all(){return {results:db.prepare(sql).all(...values)}},
  async run(){return db.prepare(sql).run(...values)}
 }}
 async batch(statements){this.db.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());this.db.exec('COMMIT');return out}catch(e){this.db.exec('ROLLBACK');throw e}}
}
