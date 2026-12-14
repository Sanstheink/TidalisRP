import { diagnosticCode } from '../server/diagnostics.mjs';
import { transaction } from '../server/postgres.mjs';
import { ensure } from '../server/db.mjs';
import { auth, account, base, fail, cookie, publicUser } from '../server/auth.mjs';
import { apiStore, flush } from '../server/store.mjs';
import {staffAccount} from '../server/supabase-staff.mjs';

const staffActions = new Set(['session','logout','admin','slip','review','quote','reply','refund-close',
  'application-review','season','catalog-edit','option','homepage-save','policy-save','community-save','retry']);
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const url = new URL(req.url, 'http://local'),
    action = url.searchParams.get('action') || 'state',
    callback = ['callback-google', 'callback-discord'].includes(action);
  let stage = 'request';
  try {
    if (req.method !== 'POST' && !(req.method === 'GET' && (['state','session','policies'].includes(action) || callback))) fail('วิธีการเรียกไม่ถูกต้อง', 405);
    let b = {};
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if (origin && (process.env.VERCEL || process.env.NODE_ENV === 'production' ? origin !== base() : new URL(origin).host !== req.headers.host)) fail('คำขอข้ามเว็บไซต์', 403);
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) fail('ต้องส่ง JSON', 415);
      if (req.body !== undefined) b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;else {
        let data = '';
        for await (const chunk of req) {
          data += chunk;
          if (data.length > 1200000) fail('ไฟล์ใหญ่เกินไป', 413);
        }
        b = JSON.parse(data || '{}');
      }
      if (!b || Array.isArray(b) || typeof b !== 'object') fail('คำขอไม่ถูกต้อง');
    }
    const staffToken = url.searchParams.get('scope') === 'staff' && staffActions.has(action) ? cookie(req, 'tidalis_staff') : '';
    if (action === 'session' && !staffToken && !cookie(req, 'realm_session')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({user:null}));
    }
    if (action === 'state' && req.method === 'GET') b.view = url.searchParams.get('view');
    if ((process.env.VERCEL || process.env.NODE_ENV === 'production') && !process.env.DATABASE_URL) {
      fail('เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาลองอีกครั้ง', 503);
    }
    stage = 'database-init';
    await ensure();
    stage = 'session';
    const u = (staffToken && await staffAccount(staffToken)) || await account(req);
    stage = action === 'state' ? 'read-state' : 'handle-action';
    const result = action === 'session' ? {user:publicUser(u)} : (await auth(action, req, res, b, u, url)) ?? (await transaction(() => apiStore(action, b, u), ['apply','application-review','season','order','quote','cancel','review'].includes(action)));
    if (result.redirect) {
      res.writeHead(303, {
        Location: result.redirect
      });
      res.end();
      return;
    }
    stage = 'send-jobs';
    if (req.method === 'POST' && ['signup','forgot','resend','profile','apply','application-review','review','retry'].includes(action)) {
      // The mutation is committed. Failed deliveries remain in the outbox for the next run.
      try { await flush(); } catch (error) {
        console.error('outbox unavailable', 'code=' + diagnosticCode(error));
        if (action === 'retry') fail('ยังตรวจคิวงานไม่ได้ กรุณาลองอีกครั้ง', 503);
      }
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(result));
  } catch (error) {
    const conflict = error.code === '23505' || /UNIQUE constraint|SQLITE_CONSTRAINT_UNIQUE/.test(error.message);
    const status = error.status || (conflict ? 409 : 500);
    const msg = error.status ? error.message : conflict ? 'รายการนี้ถูกใช้หรือมีอยู่แล้ว กรุณาตรวจสอบอีกครั้ง' : 'ระบบยังไม่พร้อม กรุณาลองอีกครั้ง';
    if (status === 500) console.error('store error', 'stage=' + (error.tidalisStage || stage), 'code=' + diagnosticCode(error));
    if (callback) {
      res.writeHead(303, {
        Location: (error.staffLogin ? '/admin/login' : '/login') + '#error=' + encodeURIComponent(msg)
      });
      res.end();
      return;
    }
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8'
    });
    res.end(JSON.stringify({
      error: msg
    }));
  }
}
