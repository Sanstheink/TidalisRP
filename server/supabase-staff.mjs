import { randomBytes, createHash } from 'node:crypto';
import { one, sql } from './db.mjs';
const hostedUrl = 'https://tlyellbjcifscxqadhvb.supabase.co';
const hostedKey = 'sb_publishable__H_duWQXePFl60aXMoLcDw_ttkwopPE';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest = value => createHash('sha256').update(value).digest('hex');
const eligible = `u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
  AND (u.banned_until IS NULL OR u.banned_until <= CURRENT_TIMESTAMP)
  AND (s.not_after IS NULL OR s.not_after > CURRENT_TIMESTAMP)
  AND NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=u.id AND f.status='verified')`;
function reject(status, message) { throw Object.assign(new Error(message), {status}); }

export async function startStaffSession(email, password) {
  if (!process.env.DATABASE_URL) reject(503, 'ยังไม่ได้เชื่อม Supabase Auth');
  if (typeof password !== 'string' || !password || password.length > 1024) reject(401,'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  const url = process.env.SUPABASE_URL || hostedUrl;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || (url === hostedUrl ? hostedKey : '');
  if (!key || !url.startsWith('https://')) reject(503, 'กรุณาตรวจการตั้งค่า Supabase Auth');
  let response;
  try {
    response = await fetch(new URL('/auth/v1/token?grant_type=password', url), {
      method:'POST', redirect:'error', headers:{apikey:key,'Content-Type':'application/json'},
      body:JSON.stringify({email,password}), signal:AbortSignal.timeout(7000)
    });
  } catch { reject(503,'ติดต่อ Supabase Auth ไม่สำเร็จ กรุณาลองอีกครั้ง'); }
  if (response.status === 429) reject(429,'เข้าสู่ระบบถี่เกินไป กรุณาลองอีกครั้งภายหลัง');
  if (response.status >= 500) reject(503,'Supabase Auth ยังไม่พร้อม');
  if (!response.ok) reject(401,'อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือยังไม่ได้ยืนยันอีเมล');
  const result = await response.json();
  // Only read the token issued by this HTTPS password exchange. Never accept a caller's JWT.
  const claims = JSON.parse(Buffer.from(result.access_token.split('.')[1], 'base64url').toString());
  if (!uuid.test(claims.sub) || claims.sub !== result.user?.id || !uuid.test(claims.session_id) || !Number.isSafeInteger(claims.exp))
    reject(503,'Supabase Auth ส่งข้อมูลเซสชันไม่ครบ');
  if (result.user.factors?.some(f => f.status === 'verified')) reject(403,'บัญชีนี้เปิด MFA และต้องใช้ช่องทางที่รองรับการยืนยันสองขั้นตอน');
  const maxAge = Math.min(3600, claims.exp - Math.floor(Date.now()/1000));
  if (maxAge < 1) reject(401,'เซสชันหมดอายุ');
  const token = randomBytes(32).toString('hex');
  const created = await one(`INSERT INTO tidalis.supabase_staff_sessions(token_hash,user_id,auth_session_id,expires)
    SELECT ?,u.id,s.id,? FROM tidalis.supabase_admins a JOIN auth.users u ON u.id=a.user_id
    JOIN auth.sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND ${eligible} RETURNING user_id`,
    [digest(token), Math.floor(Date.now()/1000) + maxAge, claims.sub, claims.session_id]);
  if (!created) reject(403,'บัญชีนี้ยังไม่มีสิทธิ์แอดมินใน Tidalis');
  return {token,maxAge};
}
export async function staffAccount(token) {
  if (!/^[0-9a-f]{64}$/.test(token) || !process.env.DATABASE_URL) return null;
  return one(`SELECT 'supabase:' || u.id::text AS id,u.email,1 AS verified,1 AS staff_access,true AS supabase_staff
    FROM tidalis.supabase_staff_sessions w JOIN tidalis.supabase_admins a ON a.user_id=w.user_id
    JOIN auth.users u ON u.id=a.user_id JOIN auth.sessions s ON s.id=w.auth_session_id AND s.user_id=u.id
    WHERE w.token_hash=? AND w.expires>? AND ${eligible}`, [digest(token), Math.floor(Date.now()/1000)]);
}
export async function endStaffSession(token) {
  if (process.env.DATABASE_URL && /^[0-9a-f]{64}$/.test(token))
    await sql('DELETE FROM tidalis.supabase_staff_sessions WHERE token_hash=?', [digest(token)]);
}
