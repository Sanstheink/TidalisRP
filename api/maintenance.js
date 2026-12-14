import { timingSafeEqual } from 'node:crypto';
import { ensure, one, sql } from '../server/db.mjs';
import { flush } from '../server/store.mjs';
import { now } from '../server/auth.mjs';
export default async function maintenance(req, res) {
  const given = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from('Bearer ' + (process.env.CRON_SECRET || ''));
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    res.writeHead(401);
    res.end();
    return;
  }
  try {
    await ensure();
    for (const table of ['sessions', 'tokens', 'oauth_states', 'limits']) {
      await sql('DELETE FROM ' + table + ' WHERE expires < ?', [now()]);
    }
    if (process.env.DATABASE_URL && (await one("SELECT to_regclass('tidalis.supabase_staff_sessions') AS name")).name)
      await sql('DELETE FROM tidalis.supabase_staff_sessions WHERE expires < ?', [now()]);
    await flush();
    res.writeHead(204);
    res.end();
  } catch {
    res.writeHead(503);
    res.end();
  }
}
