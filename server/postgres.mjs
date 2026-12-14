import postgres from 'postgres';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
const transactions = new AsyncLocalStorage();
let client;
function pool() {
  if (client) return client;
  const url = new URL(process.env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw Object.assign(new Error('Expected PostgreSQL connection URI'), {code:'INVALID_DB_PROTOCOL'});
  }
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  client = postgres(url.toString(), {
    max: 2, prepare: false, connect_timeout: 8, idle_timeout: 15,
    ssl: local ? false : {rejectUnauthorized:true, ...(process.env.SUPABASE_CA_CERT ? {ca:process.env.SUPABASE_CA_CERT.replaceAll('\\n','\n')} : {})},
    types: {count:{to:20,from:[20],parse:Number,serialize:String}},
    onnotice() {}
  });
  return client;
}
export async function transaction(fn, seasonLock = false) {
  if (!process.env.DATABASE_URL || transactions.getStore()) return fn();
  return pool().begin(async tx => {
    await tx.unsafe('SET LOCAL search_path TO tidalis, pg_catalog');
    if (seasonLock) await tx.unsafe('SELECT pg_advisory_xact_lock(941320,2)');
    return transactions.run(tx, fn);
  });
}
export function postgresQuery(statement, args) {
  return transaction(async () => {
    let index = 0;
    const query = statement.replaceAll('?', () => '$' + (++index));
    const result = await transactions.getStore().unsafe(query, args);
    return {rows: [...result], changes: result.count};
  });
}
export async function migrate(seed) {
  let stage = 'database-connect';
  await transaction(async () => {
    const tx = transactions.getStore();
    const migrations = ['202612040001_tidalis','202612050001_discord','202612100001_policies','202612100002_staff','20261211022344_homepage_sections','20261213224752_supabase_staff_access'];
    const [registry] = await tx.unsafe("SELECT to_regclass('tidalis.migrations') AS name");
    if (registry.name) {
      const applied = await tx.unsafe('SELECT version FROM tidalis.migrations');
      const versions = new Set(applied.map(row => row.version));
      if (migrations.every(name => versions.has(name.split('_')[0]))) return;
    }
    stage = 'migration-registry';
    await tx.unsafe('SELECT pg_advisory_xact_lock(941320,1)');
    await tx.unsafe('CREATE SCHEMA IF NOT EXISTS tidalis');
    await tx.unsafe('CREATE TABLE IF NOT EXISTS tidalis.migrations(version text PRIMARY KEY)');
    for (const migration of migrations) {
      const version = migration.split('_')[0];
      const applied = await tx.unsafe('SELECT version FROM tidalis.migrations WHERE version=$1',[version]);
      if (applied.length) continue;
      stage = 'migration-file-' + version;
      const schema = readFileSync(new URL('../supabase/migrations/' + migration + '.sql',import.meta.url),'utf8');
      stage = 'migration-apply-' + version;
      if (version !== '20261213224752' || (await tx.unsafe("SELECT to_regclass('auth.audit_log_entries') AS name"))[0].name)
        await tx.unsafe(schema).simple();
      if (version === '202612040001') {
        stage = 'database-seed';
        await seed();
      }
      if (version === '202612100002' && process.env.ADMIN_EMAIL?.trim()) {
        await tx.unsafe('INSERT INTO tidalis.admin_users(user_id) SELECT id FROM tidalis.users WHERE verified=1 AND lower(email)=$1 ON CONFLICT DO NOTHING', [process.env.ADMIN_EMAIL.trim().toLowerCase()]);
      }
      stage = 'migration-registry';
      await tx.unsafe('INSERT INTO tidalis.migrations(version) VALUES($1)',[version]);
    }
  }).catch(error => {
    error.tidalisStage = stage;
    throw error;
  });
}
export async function closeDatabase() { if (client) await client.end(); }
