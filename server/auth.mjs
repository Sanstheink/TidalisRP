import {loginDestination} from '../public/routes.js';
import { randomBytes, randomUUID, createHash, scrypt as rawScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { sql, one } from './db.mjs';
import {startStaffSession, endStaffSession} from './supabase-staff.mjs';
const scrypt = promisify(rawScrypt);
export const now = () => Math.floor(Date.now() / 1000),
  id = () => randomUUID(),
  token = () => randomBytes(32).toString('hex'),
  hash = s => createHash('sha256').update(s).digest('hex');
export const termsVersion = '1';
export function fail(message, status = 400) {
  throw Object.assign(Error(message), {
    status
  });
}
export function field(s, min = 1, max = 120) {
  if (typeof s !== 'string' || s.trim().length < min || s.trim().length > max) fail('กรุณาตรวจข้อมูลที่กรอก');
  return s.trim();
}
export function emailField(s) {
  const v = field(s, 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail('กรุณากรอกอีเมลให้ถูกต้อง');
  return v;
}
export const publicUser = u => u ? {
  id: u.id,
  email: u.email,
  verified: !!u.verified,
  username: u.username,
  discord_name: u.discord_name,
  linked: !!u.discord_id,
  ic: u.ic,
  oc: u.oc,
  age: u.age,
  terms: u.terms === termsVersion,
  admin: isAdmin(u),
  staffOnly: !!u.supabase_staff
} : null;
export const isAdmin = u => !!(u?.verified && u.staff_access);
export const base = () => {
  // The public production origin must match both the browser and the registered OAuth redirects.
  if (process.env.VERCEL_ENV === 'production') return 'https://www.tidalis.site';
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL) return new URL('https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL)).origin;
  if (process.env.NODE_ENV === 'production') fail('ยังไม่ได้ตั้งค่าโดเมนร้าน', 503);
  return 'http://localhost:3000';
};
export const cookie = (req, name) => String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(name + '='))?.slice(name.length + 1) || '';
function setCookie(res, name, value, ttl) {
  const existing = res.getHeader('Set-Cookie') || [];
  res.setHeader('Set-Cookie', [...(Array.isArray(existing) ? existing : [existing]), name + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + ttl + (process.env.VERCEL || base().startsWith('https:') ? '; Secure' : '')]);
}
async function session(res, uid) {
  const key = token();
  await sql('INSERT INTO sessions VALUES(?,?,?)', [hash(key), uid, now() + 86400 * 14]);
  setCookie(res, 'realm_session', key, 86400 * 14);
}
const selectAccount = 'SELECT users.*, EXISTS(SELECT 1 FROM admin_users WHERE user_id=users.id) AS staff_access FROM users';
export async function account(req) {
  const key = cookie(req, 'realm_session');
  if (!key) return null;
  return one(selectAccount + ' JOIN sessions ON sessions.uid=users.id WHERE token=? AND expires>?', [hash(key), now()]);
}
async function passwordHash(p) {
  if (typeof p !== 'string' || p.length < 10 || p.length > 128) fail('ใช้รหัสผ่าน 10–128 ตัวอักษร');
  const salt = token().slice(0, 32);
  return salt + ':' + (await scrypt(p, salt, 64)).toString('hex');
}
async function passwordMatches(p, stored) {
  if (typeof p !== 'string' || p.length > 128) return false;
  const [salt, v] = (stored || '0:' + '0'.repeat(128)).split(':');
  return timingSafeEqual(Buffer.from(v, 'hex'), await scrypt(p, salt, 64));
}
export async function enqueue(type, payload, key = id()) {
  await sql('INSERT INTO outbox(id,type,payload) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING', [key, type, JSON.stringify(payload)]);
}
async function mailToken(u, purpose) {
  const v = token();
  await sql('INSERT INTO tokens VALUES(?,?,?,?)', [hash(v), u.id, purpose, now() + 3600]);
  await enqueue('mail', {
    to: u.email,
    subject: purpose === 'verify' ? 'ยืนยันอีเมล Tidalis Group' : 'ตั้งรหัสผ่าน Tidalis Group',
    text: 'เปิดลิงก์นี้ภายใน 1 ชั่วโมง\n' + base() + (purpose === 'verify' ? '/verify-email' : '/reset-password') + '#token=' + v
  });
}
export async function limit(req, action, max) {
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0];
  const bucket = hash(ip + ':' + action + ':' + Math.floor(now() / 900));
  const rec = await one('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=limits.hits+1 RETURNING hits', [bucket, now() + 900]);
  if (rec.hits > max) fail('ลองใหม่อีกครั้งใน 15 นาที', 429);
}
const providers = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile'
  },
  discord: {
    authorize: 'https://discord.com/oauth2/authorize',
    token: 'https://discord.com/api/oauth2/token',
    profile: 'https://discord.com/api/v10/users/@me',
    scope: 'identify'
  }
};
async function oauthStart(req, res, b, u) {
  const p = b.provider;
  if (!Object.hasOwn(providers, p)) fail('ผู้ให้บริการไม่ถูกต้อง');
  const mode = b.mode;
  if (!['login', 'admin-login', 'signup', 'link'].includes(mode)) fail('คำขอไม่ถูกต้อง');
  if (mode === 'link' && (!u || p !== 'discord')) fail('กรุณาเข้าสู่ระบบ', 401);
  if (mode === 'signup' && b.accepted !== true) fail('กรุณายอมรับข้อกำหนดก่อนสมัคร');
  const key = process.env[p.toUpperCase() + '_CLIENT_ID'];
  if (!key || !process.env[p.toUpperCase() + '_CLIENT_SECRET']) fail('ช่องทางนี้ยังไม่ได้เชื่อมต่อ กรุณาใช้อีเมล', 503);
  const state = token(),
    browser = token();
  const storedMode = b.next && ['login','admin-login'].includes(mode) ? mode + '|' + loginDestination(mode, b.next) : mode;
  await sql('INSERT INTO oauth_states VALUES(?,?,?,?,?,?)', [hash(state), p, storedMode, u?.id || null, hash(browser), now() + 600]);
  setCookie(res, 'realm_oauth', browser, 600);
  const params = new URLSearchParams({
    client_id: key,
    redirect_uri: base() + '/api/store?action=callback-' + p,
    response_type: 'code',
    scope: providers[p].scope,
    state
  });
  return {
    url: providers[p].authorize + '?' + params
  };
}
async function callback(req, res, p, url, u) {
  const st = await one('DELETE FROM oauth_states WHERE state=? AND browser=? AND provider=? AND expires>? RETURNING *', [hash(url.searchParams.get('state') || ''), hash(cookie(req, 'realm_oauth')), p, now()]);
  if (!st) fail('ลิงก์เข้าสู่ระบบหมดอายุ กรุณาลองอีกครั้ง');
  const [mode, next] = st.mode.split('|');
  st.mode = mode;
  st.next = next;
  try {
    return await finishCallback(res, p, url, u, st);
  } catch (error) {
    if (st.mode === 'admin-login') error.staffLogin = true;
    throw error;
  }
}
async function finishCallback(res, p, url, u, st) {
  const redirect_uri = base() + '/api/store?action=callback-' + p,
    conf = providers[p];
  const t = await fetch(conf.token, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: url.searchParams.get('code') || '',
      redirect_uri,
      client_id: process.env[p.toUpperCase() + '_CLIENT_ID'],
      client_secret: process.env[p.toUpperCase() + '_CLIENT_SECRET']
    }),
    signal: AbortSignal.timeout(8000)
  });
  if (!t.ok) fail('ยืนยันบัญชีกับผู้ให้บริการไม่สำเร็จ');
  const {
    access_token
  } = await t.json();
  const pr = await fetch(conf.profile, {
    headers: {
      Authorization: 'Bearer ' + access_token
    },
    signal: AbortSignal.timeout(8000)
  });
  if (!pr.ok) fail('อ่านบัญชีผู้ใช้ไม่สำเร็จ');
  const profile = await pr.json(),
    sub = String(p === 'discord' ? profile.id : profile.sub);
  if (!sub || sub === 'undefined') fail('บัญชีไม่ถูกต้อง');
  const col = p === 'discord' ? 'discord_id' : 'google_id';
  let user = await one(selectAccount + ' WHERE ' + col + '=?', [sub]);
  if (st.mode === 'admin-login' && !isAdmin(user)) fail('บัญชีนี้เข้าใช้งานหลังบ้านไม่ได้', 403);
  if (st.mode === 'link') {
    if (!u || u.id !== st.uid || user && user.id !== u.id || u.discord_id && u.discord_id !== sub) fail('ไม่สามารถเชื่อมบัญชีนี้ได้');
    await sql('UPDATE users SET discord_id=?,discord_name=? WHERE id=?', [sub, profile.username, u.id]);
    return '/orders';
  }
  if (!user) {
    if (st.mode !== 'signup') fail('ยังไม่มีบัญชี กรุณาเลือกสมัครบัญชีก่อน');
    const uid = id(),
      mail = p === 'google' && profile.email_verified === true ? emailField(profile.email) : null;
    if (mail && (await one('SELECT id FROM users WHERE email=?', [mail]))) fail('อีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบด้วยวิธีเดิม');
    await sql('INSERT INTO users(id,' + col + ',email,verified,discord_name,terms,accepted_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP)', [uid, sub, mail, mail ? 1 : 0, p === 'discord' ? profile.username : null, termsVersion]);
    user = {
      id: uid
    };
  }
  await session(res, user.id);
  return loginDestination(st.mode, st.next);
}
export async function auth(action, req, res, b, u, url) {
  if (action.startsWith('callback-') && ['discord', 'google'].includes(action.slice(9))) return {
    redirect: await callback(req, res, action.slice(9), url, u)
  };
  if (action === 'oauth') return oauthStart(req, res, b, u);
  if (action === 'signup') {
    await limit(req, 'signup', 15);
    if (b.accepted !== true) fail('กรุณายอมรับข้อกำหนดก่อนสมัคร');
    const email = emailField(b.email),
      name = field(b.username, 2, 40),
      discord = field(b.discord, 1, 60);
    if (b.password !== b.confirm) fail('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    const pass = await passwordHash(b.password),
      uid = id();
    await sql('INSERT INTO users(id,email,username,password,discord_name,terms,accepted_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP)', [uid, email, name, pass, discord, termsVersion]);
    await mailToken({
      id: uid,
      email
    }, 'verify');
    await session(res, uid);
    return {
      ok: true
    };
  }
  if (action === 'login' || action === 'admin-login') {
    await limit(req, 'login', 35);
    const identifier = field(b.email, 1, 254);
    if (action === 'admin-login' && b.provider === 'supabase') {
      const staff = await startStaffSession(emailField(identifier), b.password);
      setCookie(res, 'tidalis_staff', staff.token, staff.maxAge);
      return {ok:true};
    }
    const user = await one(selectAccount + ' WHERE email=?', [identifier.toLowerCase()]);
    if (!(await passwordMatches(b.password, user?.password)) || !user?.password) fail('อีเมลหรือรหัสผ่านไม่ถูกต้อง', 401);
    if (action === 'admin-login' && !isAdmin(user)) fail('บัญชีนี้เข้าใช้งานหลังบ้านไม่ได้', 403);
    await session(res, user.id);
    return {
      ok: true
    };
  }
  if (action === 'logout') {
    if (url.searchParams.get('scope') === 'staff' && cookie(req,'tidalis_staff')) {
      await endStaffSession(cookie(req,'tidalis_staff'));
      setCookie(res,'tidalis_staff','',0);
      if (u?.supabase_staff || !isAdmin(u)) return {ok:true};
    }
    await sql('DELETE FROM sessions WHERE token=?', [hash(cookie(req, 'realm_session'))]);
    setCookie(res, 'realm_session', '', 0);
    return {
      ok: true
    };
  }
  if (action === 'forgot') {
    await limit(req, 'forgot', 8);
    const user = await one('SELECT * FROM users WHERE email=? AND verified=1', [emailField(b.email)]);
    if (user) await mailToken(user, 'reset');
    return {
      ok: true
    };
  }
  if (action === 'resend') {
    if (!u?.email) fail('กรุณากรอกอีเมลก่อน');
    await limit(req, 'resend', 6);
    if (!u.verified) await mailToken(u, 'verify');
    return {
      ok: true
    };
  }
  if (action === 'verify' || action === 'reset') {
    const pass = action === 'reset' ? await passwordHash(b.password) : null;
    const data = await one('DELETE FROM tokens WHERE token=? AND expires>? AND purpose=? RETURNING uid', [hash(field(b.token, 64, 64)), now(), action]);
    if (!data) fail('ลิงก์หมดอายุหรือถูกใช้แล้ว');
    if (action === 'verify') await sql('UPDATE users SET verified=1 WHERE id=?', [data.uid]);else await sql('UPDATE users SET password=? WHERE id=?', [pass, data.uid]);
    return {
      ok: true
    };
  }
  if (action === 'profile') {
    if (!u) fail('กรุณาเข้าสู่ระบบ', 401);
    const age = Number(b.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) fail('กรุณากรอกอายุจริง');
    const email = u.email || emailField(b.email),
      discord = u.discord_id ? u.discord_name : field(b.discord, 1, 60);
    await sql('UPDATE users SET username=?,email=?,discord_name=?,ic=?,oc=?,age=? WHERE id=?', [field(b.username, 2, 40), email, discord, field(b.ic, 1, 70), field(b.oc, 1, 70), age, u.id]);
    if (!u.email) await mailToken({
      id: u.id,
      email
    }, 'verify');
    return {
      ok: true
    };
  }
  return null;
}
