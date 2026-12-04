import { timingSafeEqual } from 'node:crypto';
import { ensure, sql } from '../server/db.mjs';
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
    await flush();
    res.writeHead(204);
    res.end();
  } catch {
    res.writeHead(503);
    res.end();
  }
}
