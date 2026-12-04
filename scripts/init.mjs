import { init } from '../server/db.mjs';
await init();
console.log('Database initialized.');
await (await import('../server/postgres.mjs')).closeDatabase();
