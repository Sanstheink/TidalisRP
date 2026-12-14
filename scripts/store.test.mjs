import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { one, rows, sql } from '../server/db.mjs';
import handler from '../api/store.js';
import { staffOnly } from '../server/discord.mjs';
for (const k of ['DATABASE_URL', 'VERCEL', 'NODE_ENV']) delete process.env[k];
Object.assign(process.env, {
  LOCAL_DB: ':memory:',
  ADMIN_EMAIL: 'staff@example.test',
  APP_URL: 'http://localhost:3000',
  MAIL_FROM: 'store@example.test',
  RESEND_API_KEY: 'fixture',
  DISCORD_BOT_TOKEN: 'fixture',
  DISCORD_GUILD_ID: '1',
  DISCORD_PASS_ROLE_ID: '2',
  DISCORD_SKIN_ROLE_ID: '3',
  DISCORD_STAFF_ROLE_ID: '4',
  DISCORD_CHARACTER_CHANNEL_ID: '5',
  GOOGLE_CLIENT_ID: 'fixture',
  GOOGLE_CLIENT_SECRET: 'fixture',
  DISCORD_CLIENT_ID: 'fixture',
  DISCORD_CLIENT_SECRET: 'fixture',
  BANGKOK_QR_URL: 'https://fixtures.invalid/b.png',
  THUNG_NGERN_QR_URL: 'https://fixtures.invalid/t.png'
});
// Test only against a fresh, dedicated database. The ordinary suite uses in-memory SQLite.
if (process.env.TIDALIS_TEST_DATABASE_URL) {
  const url = new URL(process.env.TIDALIS_TEST_DATABASE_URL);
  assert(['localhost','127.0.0.1'].includes(url.hostname) && url.pathname === '/tidalis_test');
  process.env.DATABASE_URL = url.href;
}
const sent = [],
  roles = [];
const messages = [];
const staffChannel = {id:'5', guild_id:'1', type:0, permission_overwrites:[
  {type:0,id:'1',deny:'1024',allow:'0'}, {type:0,id:'4',deny:'0',allow:'1024'},
  {type:1,id:'fixture',deny:'0',allow:'1024'}
]};
let privateChannel = false;
const original = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (url === 'https://api.resend.com/emails') {
    sent.push(JSON.parse(opts.body));
    return Response.json({
      id: 'example'
    });
  }
  if (url === 'https://discord.com/api/v10/channels/5') {
    return Response.json(privateChannel ? staffChannel : {...staffChannel,permission_overwrites:[]});
  }
  if (url === 'https://discord.com/api/v10/channels/5/messages') {
    assert.equal(opts.method,'POST');
    messages.push(JSON.parse(opts.body));
    return Response.json({id:'sent'});
  }
  if (url.startsWith('https://discord.com/api/v10/guilds/')) {
    assert.equal(opts.method,'PUT');
    roles.push(url);
    return new Response(null, {
      status: 204
    });
  }
  if (url.includes('/token')) return Response.json({
    access_token: 'fixture-token'
  });
  if (url.includes('openidconnect')) return Response.json({
    sub: 'google-fixture',
    email: 'google@example.test',
    email_verified: true
  });
  if (url.endsWith('/users/@me')) return Response.json({
    id: '987654321',
    username: 'player-discord'
  });
  throw Error('Unexpected external call');
};
after(async () => {
  await (await import('../server/postgres.mjs')).closeDatabase();
  globalThis.fetch = original;
});
const player = {},
  staff = {},
  other = {};
function call(action, body, jar = {}, extra = {}) {
  return (async () => {
    const req = Readable.from([]);
    Object.assign(req, {
      url: '/api/store?action=' + action,
      method: body === undefined ? 'GET' : 'POST',
      body,
      headers: {
        'content-type': 'application/json',
        host: 'localhost:3000',
        cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '),
        ...extra
      }
    });
    const headers = {};
    let raw = '';
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        headers[k] = v;
      },
      getHeader(k) {
        return headers[k];
      },
      writeHead(n, h = {}) {
        this.statusCode = n;
        Object.assign(headers, h);
      },
      end(s = '') {
        raw = s;
      }
    };
    await handler(req, res);
    for (const c of headers['Set-Cookie'] || []) {
      const [key, v] = c.split(';')[0].split('=');
      jar[key] = v;
    }
    return {
      status: res.statusCode,
      body: raw ? JSON.parse(raw) : {},
      location: headers.Location
    };
  })();
}
async function ok(action, body, jar = {}) {
  const r = await call(action, body, jar);
  assert.equal(r.status, 200, action + ': ' + JSON.stringify(r.body));
  return r.body;
}
const signup = name => ({
  username: name,
  email: name + '@example.test',
  password: 'test-only-password',
  confirm: 'test-only-password',
  discord: name,
  accepted: true
});
const latest = (to, action) => sent.filter(m => m.to.includes(to) && m.text.includes((action === 'verify' ? '/verify-email' : '/reset-password') + '#token=')).at(-1)?.text.split('=').at(-1);
const order = (product, more = {}) => ({
  product,
  options: [],
  nonce: randomUUID(),
  ...more
});
const slip = n => 'data:image/png;base64,' + Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('local-fixture-' + n)]).toString('base64');
let uid, pass, skin, app, caseid;
test('Realm Market application and commerce lifecycle', async t => {
  await t.test('public catalog and server-side consent', async () => {
    const s = await ok('state');
    for (const key of ['catalog','options','used','methods']) assert.equal(s[key], undefined);
    assert.equal((await call('signup', {
      ...signup('p'),
      accepted: false
    })).status, 400);
    assert.equal((await call('login', {}, player, {
      origin: 'https://elsewhere.invalid'
    })).status, 403);
  });
  await t.test('signup, hashed password, verify email and submit a seasonal application', async () => {
    await ok('signup', signup('player'), player);
    uid = (await ok('state', undefined, player)).user.id;
    assert.notEqual((await one('SELECT password FROM users WHERE id=?', [uid])).password, signup('player').password);
    await ok('profile', {
      username: 'player',
      discord: 'player',
      ic: 'Moss',
      oc: 'Blue',
      age: 17
    }, player);
    assert.equal((await call('apply', {}, player)).status, 400);
    await ok('verify', {
      token: latest('player@example.test', 'verify')
    }, player);
    await ok('apply', {character_details:'นักทำแผนที่ @everyone'}, player);
    app = (await ok('state', undefined, player)).application;
    assert.equal(app.status, 'pending');
    assert.equal(messages.length,0);
    assert.equal((await one("SELECT status FROM outbox WHERE type='character'")).status,'pending');
    assert.equal((await call('apply', {}, player)).status, 409);
    assert.equal((await call('order', order('pass'), player)).status, 403);
  });
  await t.test('only verified staff may approve; acceptance queues result email', async () => {
    await ok('signup', signup('staff'), staff);
    const {user} = await ok('state', undefined, staff);
    await sql('INSERT INTO admin_users(user_id) VALUES(?)', [user.id]);
    assert.equal((await call('admin', {}, staff)).status, 403);
    const denied = {};
    assert.equal((await call('admin-login', signup('staff'), denied)).status, 403);
    assert.equal(denied.realm_session, undefined);
    assert.equal((await call('admin-login', signup('player'), denied)).status, 403);
    assert.equal(denied.realm_session, undefined);
    await ok('verify', {
      token: latest('staff@example.test', 'verify')
    }, staff);
    assert.equal((await call('admin', {}, player)).status, 403);
    const staffSession = {};
    await ok('admin-login', signup('staff'), staffSession);
    assert.equal((await ok('session', undefined, staffSession)).user.admin, true);
    const unsafe = [
      {...staffChannel,id:'other'}, {...staffChannel,guild_id:'other'}, {...staffChannel,type:11},
      {...staffChannel,permission_overwrites:staffChannel.permission_overwrites.slice(1)},
      ...[0,1].map(type => ({...staffChannel,permission_overwrites:[
        ...staffChannel.permission_overwrites,{type,id:'public',allow:'1024',deny:'0'}]}))
    ];
    for (const channel of unsafe) assert.equal(staffOnly(channel,process.env),false);
    privateChannel = true;
    await ok('retry',{},staff);
    await ok('retry',{},staff);
    assert.equal(messages.length,1);
    assert.match(messages[0].content,/Moss/);
    assert.match(messages[0].content,/นักทำแผนที่ @everyone/);
    assert(!messages[0].content.includes('Blue') && !messages[0].content.includes('example.test'));
    assert.deepEqual(messages[0].allowed_mentions,{parse:[]});
    assert.equal((await one("SELECT status FROM outbox WHERE type='character'")).status,'done');
    await ok('application-review', {
      id: app.id,
      status: 'approved',
      note: 'Welcome'
    }, staff);
    assert(sent.some(x => x.subject.includes('ผลการสมัคร') && x.to[0] === 'player@example.test'));
  });
  await t.test('published content requires staff, preserves concurrent edits, and can be hidden', async () => {
    const data = {id:'notice', title:'ข่าว', body:'ข้อความทดสอบ', revision:0};
    assert.equal((await call('community-save', data)).status,401);
    assert.equal((await call('community-save', data, player)).status,403);
    assert.equal((await call('community-save', {...data,title:''}, staff)).status,400);
    const writes = await Promise.all([call('community-save',data,staff),call('community-save',data,staff)]);
    assert.deepEqual(writes.map(x => x.status).sort(),[200,409]);
    assert.equal((await ok('state')).community.find(x => x.key === 'notice').title,data.title);
    await ok('community-save', {id:'founders',body:' One  \n\n Two ',revision:0},staff);
    assert.equal((await ok('state')).community.find(x => x.key === 'founders').body,'One\nTwo');
    await ok('community-save', {...data,title:'',body:'',revision:1},staff);
    assert.equal((await call('community-save',{...data,revision:1},staff)).status,409);
    assert.equal((await ok('state')).community.find(x => x.key === 'notice').title,'');
    assert.equal((await call('community-save',{...data,id:'unknown'},staff)).status,400);
  });
  await t.test('homepage reads saved copy and rejects stale or unauthorized edits', async () => {
    const text = {id:'hero', title:'ข่าวจากกลุ่ม', body:'บันทึกจากหลังบ้าน', revision:1};
    assert.equal((await call('homepage-save',text)).status,401);
    assert.equal((await call('homepage-save',text,player)).status,403);
    assert.equal((await call('homepage-save',{...text,body:' '},staff)).status,400);
    await ok('homepage-save',text,staff);
    assert.equal((await call('homepage-save',text,staff)).status,409);
    const guest = await ok('state&view=group');
    assert.equal(guest.sections.find(row => row.id === 'hero').body,text.body);
    assert.equal(guest.user,null);
    assert.equal(guest.workload,undefined);
    const office = await ok('admin',{tab:'site'},staff);
    assert.deepEqual(guest.sections,office.sections);
    assert.deepEqual(guest.community,office.community);
  });
  await t.test('all nine staff tabs render their own authorized payload', async () => {
    const {admin} = await import('../public/admin.js');
    for (const tab of ['overview','applications','orders','refunds','season','catalog','policies','site','jobs']) {
      const payload = await ok('admin',{tab},staff);
      assert.match(admin(payload,tab),new RegExp('href="/admin/'+tab+'" aria-current="page"'));
      assert.equal((await call('admin',{tab},player)).status,403);
    }
  });
  await t.test('production without a database never reports a sample season', async () => {
    const previousDb = process.env.DATABASE_URL;
    const previousEnv = process.env.VERCEL;
    try {
      delete process.env.DATABASE_URL;
      process.env.VERCEL = '1';
      const result = await call('state&view=group');
      assert.equal(result.status,503);
      assert.equal(result.body.season,undefined);
    } finally {
      if (previousDb) process.env.DATABASE_URL = previousDb;
      if (previousEnv === undefined) delete process.env.VERCEL; else process.env.VERCEL = previousEnv;
    }
  });
  if (process.env.TIDALIS_TEST_DATABASE_URL) {
    await t.test('Supabase staff provisioning, identity isolation and revocation', async t => {
      const {verifySupabaseStaff} = await import('./supabase-staff.fixture.mjs');
      await verifySupabaseStaff(call,player,t);
    });
  }
  await t.test('checkout is idempotent and ownership is enforced', async () => {
    const b = order('pass');
    pass = (await ok('order', b, player)).id;
    assert.equal((await ok('order', b, player)).id, pass);
    assert.equal((await call('order', order('pass'), player)).status, 409);
    assert.equal((await call('proof', {
      id: pass,
      method: 'bangkok',
      reference: 'T1111',
      slip: slip(1)
    }, staff)).status, 409);
    await ok('proof', {
      id: pass,
      method: 'bangkok',
      reference: 'T1111',
      slip: slip(1)
    }, player);
    assert.equal((await call('slip', {
      id: pass
    }, player)).status, 403);
    assert((await ok('slip', {
      id: pass
    }, staff)).image.startsWith('data:image/'));
  });
  await t.test('first approved payment and retried review create just one role job', async () => {
    assert.equal((await ok('admin',{},staff)).workload.payments,1);
    await ok('review', {
      id: pass,
      decision: 'approve'
    }, staff);
    assert.equal((await call('review', {
      id: pass,
      decision: 'approve'
    }, staff)).status, 409);
    assert.equal((await rows("SELECT id FROM outbox WHERE type='payment-role'")).length, 1);
    assert.equal((await ok('state', undefined, player)).hasPass, true);
  });
  await t.test('policy publishing is restricted and detects simultaneous edits', async () => {
    const narrow = await ok('admin', {tab:'policies'}, staff);
    assert.equal(narrow.policies.length, 2);
    assert.deepEqual(narrow.applications, []);
    assert.equal(narrow.workload, null);
    const document = (await ok('policies')).documents.find(doc => doc.id === 'terms');
    const edit = {...document, body:'เงื่อนไขที่แอดมินเผยแพร่'};
    assert.equal((await call('policy-save',edit)).status,401);
    assert.equal((await call('policy-save',edit,player)).status,403);
    await ok('policy-save',edit,staff);
    assert.equal((await call('policy-save',edit,staff)).status,409);
    assert.equal((await ok('policies')).documents.find(doc => doc.id === 'terms').body, edit.body);
    const uid = (await ok('session',undefined,staff)).user.id;
    await sql('DELETE FROM admin_users WHERE user_id=?',[uid]);
    assert.equal((await call('admin',{},staff)).status,403);
    await sql('INSERT INTO admin_users(user_id) VALUES(?)',[uid]);
  });
  await t.test('production OAuth uses the www origin for both providers and modes', async t => {
    const previous = process.env.VERCEL_ENV;
    t.after(() => {
      if (previous === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previous;
    });
    process.env.VERCEL_ENV = 'production';
    const origin = 'https://www.tidalis.site';
    const headers = {host: 'www.tidalis.site', origin};
    for (const provider of ['google', 'discord']) {
      for (const mode of ['signup', 'login', 'admin-login']) {
        const start = await call('oauth', {provider, mode, accepted:true}, {}, headers);
        assert.equal(start.status, 200);
        assert.equal(new URL(start.body.url).searchParams.get('redirect_uri'),
          origin + '/api/store?action=callback-' + provider);
      }
    }
    const denied = await call('oauth', {provider:'discord', mode:'signup', accepted:false}, {}, headers);
    assert.equal(denied.status, 400);
    const previousVercel = process.env.VERCEL;
    try {
      process.env.VERCEL = '1';
      const foreign = await call('oauth', {provider:'google',mode:'login'}, {}, {...headers,origin:'https://another.example'});
      assert.equal(foreign.status, 403);
      if (!process.env.DATABASE_URL) {
        const allowed = await call('oauth', {provider:'google',mode:'login'}, {}, headers);
        assert.equal(allowed.status, 503); // Origin accepted; isolated test has no production database.
      }
    } finally {
      if (previousVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = previousVercel;
    }
  });
  await t.test('Google signup, Discord linking and state consumed once', async () => {
    const social = {};
    const start = await ok('oauth', {
      provider: 'google',
      mode: 'signup',
      accepted: true
    }, social);
    const state = new URL(start.url).searchParams.get('state');
    const cb = 'callback-google&code=fixture&state=' + state;
    assert.equal((await call(cb, undefined, social)).location, '/register');
    assert.match((await call(cb, undefined, social)).location, /#error=/);
    assert.equal((await ok('state', undefined, social)).user.email, 'google@example.test');
    const d = await ok('oauth', {
      provider: 'discord',
      mode: 'link'
    }, player);
    const q = 'callback-discord&code=fixture&state=' + new URL(d.url).searchParams.get('state');
    assert.equal((await call(q, undefined, other)).location.includes('#error'), true);
    assert.equal((await call(q, undefined, player)).location, '/orders');
    await sql("UPDATE outbox SET lease_until=0 WHERE type='payment-role'");
    await ok('retry', {}, staff);
    assert.deepEqual(roles,['https://discord.com/api/v10/guilds/1/members/987654321/roles/2']);
  });
  await t.test('staff OAuth checks verified membership before issuing a session', async () => {
    const uid = (await one('SELECT id FROM users WHERE google_id=?', ['google-fixture'])).id;
    async function login(jar) {
      const start = await ok('oauth', {provider:'google', mode:'admin-login'}, jar);
      const state = new URL(start.url).searchParams.get('state');
      return call('callback-google&code=fixture&state=' + state, undefined, jar);
    }
    const denied = {};
    assert.match((await login(denied)).location, /^\/admin\/login#error=/);
    assert.equal(denied.realm_session, undefined);
    await sql('INSERT INTO admin_users(user_id) VALUES(?)', [uid]);
    try {
      const allowed = {};
      assert.equal((await login(allowed)).location, '/admin/overview');
      assert.equal((await ok('session', undefined, allowed)).user.admin, true);
    } finally {
      await sql('DELETE FROM admin_users WHERE user_id=?', [uid]);
    }
  });
  await t.test('skin options priced server-side; duplicate transaction or slip denied; delivery works', async () => {
    skin = (await ok('order', order('skin', {
      file: 'https://fixtures.invalid/skin',
      options: ['eyes', 'hair'],
      total: 1
    }), player)).id;
    assert.equal((await one('SELECT total FROM orders WHERE id=?', [skin])).total, 180);
    assert.equal((await call('proof', {
      id: skin,
      method: 'thung',
      reference: 'T1111',
      slip: slip(2)
    }, player)).status, 409);
    assert.equal((await call('proof', {
      id: skin,
      method: 'thung',
      reference: 'T2222',
      slip: slip(1)
    }, player)).status, 409);
    await ok('proof', {
      id: skin,
      method: 'thung',
      reference: 'T2222',
      slip: slip(2)
    }, player);
    await ok('review', {
      id: skin,
      decision: 'approve'
    }, staff);
    await ok('review', {
      id: skin,
      decision: 'deliver',
      note: 'เสร็จแล้ว'
    }, staff);
    assert.deepEqual(roles.map(x => x.split('/').at(-1)),['2','3']);
    const mine = (await ok('orders',{},player)).paymentRoles;
    assert.deepEqual(mine.map(x => x.id).sort(),['paid-pass-'+uid,'paid-skin-'+uid]);
    assert(mine.every(r => r.status === 'done'));
  });
  await t.test('manual refund discussion and bounded resolution', async () => {
    await ok('refund-open', {
      id: skin,
      message: 'ขอปรึกษาทีมงาน'
    }, player);
    caseid = (await ok('orders', {}, player)).refunds[0].id;
    await ok('reply', {
      id: caseid,
      message: 'รับเรื่องแล้ว'
    }, staff);
    assert.equal((await call('refund-close', {
      id: caseid,
      amount: 999,
      note: 'fixture'
    }, staff)).status, 409);
    await ok('refund-close', {
      id: caseid,
      amount: 100,
      note: 'ตกลงคืน 100 บาท'
    }, staff);
    assert.equal((await ok('orders', {}, player)).refunds[0].amount, 100);
  });
  await t.test('two concurrent seasonal slots, cancellation releases unpaid slot and paid slots persist', async () => {
    const special = await ok('order', order('special', {
      file: 'https://fixtures.invalid/skin',
      note: '1024 px'
    }), player);
    const testids = [special.id];
    for (const n of ['second', 'third']) {
      const v = randomUUID();
      await sql('INSERT INTO users(id,username) VALUES(?,?)',[n,n]);
      await sql("INSERT INTO orders(id,uid,season,product,total,selection,status,nonce) VALUES(?,?,1,'special',300,'[]','requested',?)", [v, n, v]);
      testids.push(v);
    }
    const results = await Promise.all(testids.map(v => call('quote', {
      id: v,
      total: 450,
      note: '24h'
    }, staff)));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 200, 409]);
    assert.equal((await ok('state', undefined, player)).used, 2);
    assert.deepEqual((await ok('admin',{},staff)).slots.map(s => s.slot),[1,2]);
    const held = await rows("SELECT id,uid FROM orders WHERE slot IS NOT NULL ORDER BY slot");
    const mine = held.find(o => o.uid === uid);
    assert(mine);
    await ok('proof', {
      id: mine.id,
      method: 'bangkok',
      reference: 'SPEC1',
      slip: slip(3)
    }, player);
    await ok('review', {
      id: mine.id,
      decision: 'approve'
    }, staff);
    await ok('review', {
      id: mine.id,
      decision: 'deliver'
    }, staff);
    assert.equal((await ok('state', undefined, player)).used, 2);
    await sql("UPDATE orders SET expires=1 WHERE status='awaiting'");
    assert.equal((await ok('state', undefined, player)).used, 1);
  });
  await t.test('partner quote, new season, no mid-season admission', async () => {
    const q = await ok('order', order('partner', {
      note: 'ออกแบบสกิน'
    }), player);
    await ok('quote', {
      id: q.id,
      total: 500,
      note: 'รวมไฟล์'
    }, staff);
    assert.equal((await one('SELECT total FROM orders WHERE id=?', [q.id])).total, 500);
    await ok('season', {
      status: 'playing'
    }, staff);
    assert.equal((await call('apply', {}, player)).status, 409);
    await ok('season', {
      status: 'closed'
    }, staff);
    await ok('season', {
      status: 'new',
      name: 'Season 02'
    }, staff);
    const s = await ok('state', undefined, player);
    assert.equal(s.hasPass, false);
    assert.equal(s.used, 0);
    assert.equal(s.season.status, 'draft');
    assert.equal(roles.length,2);
    const customers = [['partnerBuyer','partner'],['specialBuyer','special']];
    for (const [buyer,product] of customers) {
      await sql('INSERT INTO users(id,username) VALUES(?,?)',[buyer,buyer]);
      await sql("INSERT INTO orders(id,uid,season,product,total,selection,status,nonce) VALUES(?,?,1,?,100,'[]','awaiting',?)",[buyer,buyer,product,buyer]);
      await sql("UPDATE orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE id=?",[buyer]);
    }
    const jobs = await rows("SELECT id FROM outbox WHERE type='payment-role' ORDER BY id");
    assert.deepEqual(jobs.map(j=>j.id).sort(),['paid-pass-'+uid,'paid-skin-'+uid,'paid-skin-specialBuyer'].sort());
  });
  await t.test('password reset revokes sessions and works once', async () => {
    await ok('forgot', {
      email: 'player@example.test'
    });
    const key = latest('player@example.test', 'reset');
    await ok('reset', {
      token: key,
      password: 'new-test-password'
    });
    assert.equal((await ok('state', undefined, player)).user, null);
    assert.equal((await call('reset', {
      token: key,
      password: 'new-test-password'
    })).status, 400);
    await ok('login', {
      email: 'player@example.test',
      password: 'new-test-password'
    }, player);
  });
  await t.test('empty production content can be managed without publishing a season automatically', async () => {
    await sql('DELETE FROM seasons');
    await sql("DELETE FROM homepage_sections WHERE id='project'");
    const {admin} = await import('../public/admin.js');
    for (const tab of ['overview','applications','season','site']) {
      const view = admin(await ok('admin',{tab},staff),tab);
      if (tab === 'season') assert.match(view,/name="seasonId" value="0"/);
      if (tab === 'site') assert.match(view,/data-id="project"/);
    }
    const copy = {id:'project', title:'Tidalis RP', body:'ข้อมูลโปรเจกต์', revision:0};
    await ok('homepage-save',copy,staff);
    assert.equal((await call('homepage-save',copy,staff)).status,409);
    assert.equal((await ok('state&view=group')).season ?? null,null);
    const max = (await one('SELECT max(season) AS id FROM orders')).id;
    await ok('season',{status:'new', seasonId:0, name:'Season QA'},staff);
    const season = (await ok('state&view=group')).season;
    assert.ok(season.id > max);
    assert.equal(season.status,'draft');
  });
  await t.test('addressable routes preserve old bookmarks and restrict sign-in destinations', async () => {
    const {adminRoutes,legacyDestination,loginDestination} = await import('../public/routes.js');
    for (const [path, key] of adminRoutes) {
      assert.equal(legacyDestination('/admin',key),path);
      assert.equal(loginDestination('admin-login',path),path);
    }
    assert.equal(loginDestination('admin-login','https://example.org/'),'/admin/overview');
    assert.equal(loginDestination('login','/admin/jobs'),'/register');
    assert.equal(legacyDestination('/account','reset=abc'),'/reset-password#token=abc');
    assert.equal(legacyDestination('/market','catalog'),'/market/catalog');
  });

});
