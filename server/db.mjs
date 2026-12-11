import {postgresQuery, migrate} from './postgres.mjs';
import { defaultServices, defaultOptions } from './defaults.mjs';
import { triggers, discordMigration } from "./triggers.mjs";
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
let sqlite, ready;
export async function sql(query, args = []) {
  if (process.env.DATABASE_URL) return postgresQuery(query, args);
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') throw Error('Configure durable database');
  if (!sqlite) {
    const {
      DatabaseSync
    } = await import('node:sqlite');
    const path = process.env.LOCAL_DB || '.data/store.db';
    if (path !== ':memory:') mkdirSync(dirname(path), {
      recursive: true
    });
    sqlite = new DatabaseSync(path);
    sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
  }
  const stmt = sqlite.prepare(query);
  if (stmt.columns().length) return {
    rows: stmt.all(...args),
    changes: 0
  };
  return {
    rows: [],
    changes: Number(stmt.run(...args).changes)
  };
}
export const rows = async (q, a = []) => (await sql(q, a)).rows;
export const one = async (q, a = []) => (await rows(q, a))[0];
export async function init() {
  if (process.env.DATABASE_URL) return migrate(seed);
  for (const statement of schema.split(';').map(x => x.trim()).filter(Boolean)) await sql(statement);
  for (const trigger of triggers) await sql(trigger);
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    if (!sqlite.prepare("SELECT 1 FROM pragma_table_info('applications') WHERE name='character_details'").get()) sqlite.exec(discordMigration);
    sqlite.exec(readFileSync(new URL('../supabase/migrations/202612100001_policies.sql', import.meta.url), 'utf8').replaceAll('tidalis.policy_documents','policy_documents'));
    sqlite.exec(readFileSync(new URL('../supabase/migrations/20261211022344_homepage_sections.sql', import.meta.url),'utf8').replaceAll('tidalis.homepage_sections','homepage_sections'));
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
  await seed();
}
async function seed() {
  await sql("INSERT INTO seasons(id,name,status) VALUES(1,'Season 01',?) ON CONFLICT DO NOTHING", [process.env.VERCEL || process.env.NODE_ENV === 'production' ? 'draft' : 'open']);
  for (const {
    id,
    price
  } of defaultServices) await sql('INSERT INTO catalog(id,price) VALUES(?,?) ON CONFLICT DO NOTHING', [id, price]);
  for (const {
    id,
    label,
    price
  } of defaultOptions) await sql('INSERT INTO options(id,label,price) VALUES(?,?,?) ON CONFLICT DO NOTHING', [id, label, price]);
}
export async function ensure() {
  if (!ready) ready = init().catch(e => {
    ready = null;
    throw e;
  });
  await ready;
}
