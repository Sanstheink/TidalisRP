// Stand-in for the managed auth schema, only inside the disposable local PostgreSQL test DB.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import postgres from 'postgres';

export async function verifySupabaseStaff(call, player, t) {
  const db = postgres(process.env.TIDALIS_TEST_DATABASE_URL,{max:1,onnotice(){}});
  t.after(() => db.end());
  await db.unsafe(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE supabase_auth_admin;
    CREATE SCHEMA auth AUTHORIZATION supabase_auth_admin;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid REFERENCES auth.users,not_after timestamptz);
    CREATE TABLE auth.mfa_factors(user_id uuid REFERENCES auth.users,status text);
    CREATE TABLE auth.audit_log_entries(payload jsonb);
    GRANT INSERT ON auth.audit_log_entries TO supabase_auth_admin;
  `).simple();
  const migration = await readFile(new URL('../supabase/migrations/20261213224752_supabase_staff_access.sql',import.meta.url),'utf8');
  await db.unsafe(migration).simple();
  const uid=randomUUID(), sid=randomUUID(), email='player@example.test';
  await db`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES(${uid},${email},now())`;
  await db`INSERT INTO auth.sessions(id,user_id) VALUES(${sid},${uid})`;
  async function record(actor, traits) {
    await db.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE supabase_auth_admin');
      await tx`INSERT INTO auth.audit_log_entries VALUES(${tx.json({action:'user_signedup',actor_id:actor,actor_username:actor===uid?email:'service_role',traits})})`;
    });
  }
  const prevFetch=globalThis.fetch;
  globalThis.fetch=async (url,options) => {
    if (!String(url).endsWith('/auth/v1/token?grant_type=password')) return prevFetch(url,options);
    const input=JSON.parse(options.body);
    if (input.email!==email || input.password!=='supabase-test-password') return Response.json({error:'invalid_credentials'},{status:400});
    const claims={sub:uid,session_id:sid,exp:Math.floor(Date.now()/1000)+3600};
    return Response.json({access_token:'header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.sig',user:{id:uid,user_metadata:{tidalis_admin:true}}});
  };
  t.after(()=>{globalThis.fetch=prevFetch;});
  const jar={...player}, form={email,password:'supabase-test-password',provider:'supabase'};
  const login=()=>call('admin-login&scope=staff',form,jar);
  const panel=()=>call('admin&scope=staff',{tab:'overview'},jar);
  await record(uid,{provider:'email',user_id:uid});
  assert.equal((await login()).status,403);
  assert(!jar.tidalis_staff);
  await record('00000000-0000-0000-0000-000000000000',{provider:'email',user_id:uid});
  assert.equal((await call('admin-login&scope=staff',{...form,password:'wrong'},jar)).status,401);
  assert.equal((await login()).status,200);
  assert.equal((await panel()).status,200);
  assert.equal((await call('session',undefined,jar)).body.user.admin,false);
  assert.equal((await call('session&scope=staff',undefined,jar)).body.user.staffOnly,true);
  assert.equal((await call('admin',{},player)).status,403);
  await db`UPDATE auth.users SET banned_until=now()+interval '1 hour' WHERE id=${uid}`;
  assert.equal((await panel()).status,403);
  await db`UPDATE auth.users SET banned_until=NULL WHERE id=${uid}`;
  await db`INSERT INTO auth.mfa_factors VALUES(${uid},'verified')`;
  assert.equal((await panel()).status,403);
  await db`DELETE FROM auth.mfa_factors WHERE user_id=${uid}`;
  const saved={...jar};
  assert.equal((await call('logout&scope=staff',{},jar)).status,200);
  assert.equal((await call('admin&scope=staff',{},saved)).status,403);
  assert((await call('session',undefined,jar)).body.user);
  assert.equal((await login()).status,200);
  await db`DELETE FROM tidalis.supabase_admins WHERE user_id=${uid}`;
  assert.equal((await panel()).status,403);
  assert.equal((await login()).status,403);
  await db`INSERT INTO tidalis.supabase_admins VALUES(${uid})`;
  assert.equal((await panel()).status,403);
  assert.equal((await login()).status,200);
  await db`DELETE FROM auth.sessions WHERE id=${sid}`;
  assert.equal((await panel()).status,403);
}
