import {grantPaymentRole, sendCharacter} from './discord.mjs';
import { sql, one, rows } from './db.mjs';
import { id, fail, field, hash, now, publicUser, isAdmin, enqueue } from './auth.mjs';
const publicContent = () => rows('SELECT key,title,body,revision FROM community_content ORDER BY key');
const homepageSections = () => rows('SELECT id,title,body,revision FROM homepage_sections ORDER BY id');
const active = () => one("SELECT * FROM seasons ORDER BY id DESC LIMIT 1");
const requireUser = u => {
  if (!u) fail('กรุณาเข้าสู่ระบบ', 401);
};
const requireAdmin = u => {
  if (!isAdmin(u)) fail('เฉพาะแอดมิน', 403);
};
const money = v => {
  const n = Number(v);
  if (v == null || v === '' || !Number.isInteger(n) || n < 0 || n > 100000) fail('ยอดเงินไม่ถูกต้อง');
  return n;
};
const note = s => typeof s === 'string' ? s.trim().slice(0, 1500) : '';
const assetUrl = v => {
  if (!v) return '';
  try {
    const url = new URL(v);
    if (url.protocol === 'https:' && url.href.length < 2000) return url.href;
  } catch {}
  fail('กรุณาใช้ลิงก์ไฟล์ HTTPS');
};
const qr = () => Object.fromEntries(Object.entries({
  bangkok: process.env.BANGKOK_QR_URL,
  thung: process.env.THUNG_NGERN_QR_URL
}).filter(([, s]) => s && /^https:\/\//.test(s)));
const orderCols = 'id,uid,season,product,total,selection,file_url,request,status,created,method,reference,slot,expires,paid_at,delivered_at,review_note';
async function changed(query, args) {
  if (!(await sql(query, args)).changes) fail('รายการนี้เปลี่ยนสถานะแล้ว กรุณาโหลดใหม่', 409);
}
async function expire() {
  await sql("UPDATE orders SET status='cancelled',slot=NULL WHERE status='awaiting' AND expires IS NOT NULL AND expires<?", [now()]);
}
async function context(uid) {
  const s = await active();
  if (!s) return {season:null,application:null,hasPass:false};
  const application = uid ? await one('SELECT * FROM applications WHERE uid=? AND season=?', [uid, s.id]) : null;
  const pass = uid ? await one("SELECT id FROM orders WHERE uid=? AND season=? AND product='pass' AND paid_at IS NOT NULL", [uid, s.id]) : null;
  return {
    season: s,
    application,
    hasPass: !!pass
  };
}
export async function apiStore(action, b, u) {
  if (action === 'policies') return {documents: await rows('SELECT id,body,revision FROM policy_documents ORDER BY id'), user:publicUser(u)};
  if (action === 'state') {
    if (!u || b.view === 'group') {
      return {user:publicUser(u),season:await active(),community:await publicContent(),sections:await homepageSections()};
    }
    await expire();
    const ctx = await context(u?.id);
    return {
      ...ctx,
      user: publicUser(u),
      community: await publicContent(),
      catalog: await rows('SELECT * FROM catalog'),
      options: await rows('SELECT * FROM options WHERE enabled=1 ORDER BY rowid'),
      used: (await one('SELECT count(*) AS n FROM orders WHERE season=? AND slot IS NOT NULL', [ctx.season?.id ?? null])).n,
      methods: Object.keys(qr())
    };
  }
  requireUser(u);
  if (action === 'apply') {
    if (!u.ic || !u.oc || !u.age || !u.username || !u.discord_name) fail('กรุณากรอกโปรไฟล์ให้ครบ');
    if (!u.verified) fail('กรุณายืนยันอีเมลก่อนส่งใบสมัคร');
    if (!u.terms) fail('กรุณายอมรับข้อกำหนด');
    const s = await active();
    if (!s) fail('ยังไม่มีซีซันเปิดรับสมัคร',409);
    await changed("INSERT INTO applications(id,uid,season,ic,oc,age,character_details) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM seasons WHERE id=? AND status='open') ON CONFLICT(uid,season) DO NOTHING", [id(), u.id, s.id, u.ic, u.oc, u.age, field(b.character_details ?? '', 0, 1000), s.id]);
    return {
      ok: true
    };
  }
  if (action === 'orders') {
    await expire();
    return {
      orders: await rows('SELECT ' + orderCols + ' FROM orders WHERE uid=? ORDER BY rowid DESC', [u.id]),
      refunds: await rows('SELECT * FROM refunds WHERE uid=? ORDER BY rowid DESC', [u.id]),
      messages: await rows('SELECT m.* FROM messages m JOIN refunds r ON r.id=m.case_id WHERE r.uid=? ORDER BY m.id', [u.id]),
      qr: qr(),
      paymentRoles: await rows("SELECT id,status FROM outbox WHERE type='payment-role' AND id IN (?,?)", ['paid-pass-' + u.id, 'paid-skin-' + u.id])
    };
  }
  if (action === 'order') {
    await expire();
    const nonce = field(b.nonce, 10, 100),
      old = await one('SELECT id FROM orders WHERE uid=? AND nonce=?', [u.id, nonce]);
    if (old) return old;
    if (!u.verified || !u.terms) fail('กรุณายืนยันอีเมลและกรอกข้อมูลก่อน');
    const {
      season,
      application,
      hasPass
    } = await context(u.id);
    if (!season) fail('ยังไม่มีซีซันเปิดรับรายการ',409);
    const product = await one('SELECT * FROM catalog WHERE id=?', [field(b.product)]);
    if (!product) fail('ไม่พบบริการ', 404);
    if (!['open', 'playing'].includes(season.status)) fail('ซีซันนี้ยังไม่เปิดรับรายการ', 409);
    if (product.id === 'pass' && (application?.status !== 'approved' || season.status !== 'open' || hasPass)) fail('ชำระค่าเข้าได้เมื่อผ่านการสมัครและซีซันยังเปิดรับ', 403);
    if (product.id !== 'pass' && !hasPass) fail('บริการนี้สำหรับผู้ที่ชำระค่าเข้าในซีซันนี้แล้ว', 403);
    if (product.id === 'special' && (await one('SELECT count(*) AS n FROM orders WHERE season=? AND slot IS NOT NULL', [season.id])).n >= 2) fail('คิวซีซันนี้เต็มแล้ว', 409);
    if (!Array.isArray(b.options) || b.options.length > 50) fail('ตัวเลือกไม่ถูกต้อง');
    const ids = [...new Set(b.options)];
    const options = (await rows('SELECT * FROM options WHERE enabled=1')).filter(o => ids.includes(o.id));
    if (options.length !== ids.length || ids.length && product.id !== 'skin') fail('ออปชันไม่ถูกต้อง');
    const total = product.price + options.reduce((s, o) => s + o.price, 0);
    const file = assetUrl(b.file),
      desc = note(b.note);
    if (['skin', 'special'].includes(product.id) && !file) fail('กรุณาแนบลิงก์ไฟล์สกิน');
    if (['special', 'partner'].includes(product.id) && !desc) fail('กรุณาบอกรายละเอียดงาน');
    const orderid = id(),
      status = ['special', 'partner'].includes(product.id) ? 'requested' : 'awaiting';
    await changed("INSERT INTO orders(id,uid,season,product,total,selection,file_url,request,status,nonce) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM seasons WHERE id=? AND status IN ('open','playing') AND (?<>'pass' OR status='open'))", [orderid, u.id, season.id, product.id, total, JSON.stringify(options.map(({
      label,
      price
    }) => ({
      label,
      price
    }))), file, desc, status, nonce, season.id, product.id]);
    return {
      id: orderid
    };
  }
  if (action === 'proof') {
    await expire();
    if (!Object.hasOwn(qr(), b.method)) fail('ช่องทางรับเงินยังไม่พร้อม');
    const ref = field(b.reference, 4, 90).replace(/\s+/g, '').toUpperCase();
    const slip = String(b.slip || ''),
      m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(slip);
    if (!m || m[2].length > 1100000) fail('ใช้ภาพ PNG หรือ JPG ขนาดไม่เกิน 800 KB');
    const bytes = Buffer.from(m[2], 'base64');
    if (bytes.length < 12 || !(m[1] === 'png' ? bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)) fail('รูปสลิปไม่ถูกต้อง');
    await changed("UPDATE orders SET reference=?,method=?,slip=?,slip_hash=?,status='review',expires=NULL WHERE id=? AND uid=? AND status='awaiting'", [ref, b.method, slip, hash(bytes), b.id, u.id]);
    return {
      ok: true
    };
  }
  if (action === 'cancel') {
    await changed("UPDATE orders SET status='cancelled',slot=NULL WHERE id=? AND uid=? AND status IN ('requested','awaiting')", [b.id, u.id]);
    return {
      ok: true
    };
  }
  if (action === 'refund-open') {
    const order = await one('SELECT id FROM orders WHERE id=? AND uid=? AND paid_at IS NOT NULL', [b.id, u.id]);
    if (!order) fail('ไม่พบรายการที่ชำระแล้ว', 404);
    const reason = field(b.message, 1, 1500),
      caseid = id();
    await sql("INSERT INTO refunds(id,order_id,uid,first_message) VALUES(?,?,?,?)", [caseid, order.id, u.id, reason]);
    return {
      ok: true
    };
  }
  if (action === 'reply') {
    const c = await one('SELECT * FROM refunds WHERE id=?', [b.id]);
    if (!c || c.status !== 'open' || c.uid !== u.id && !isAdmin(u)) fail('ไม่พบคำร้องที่เปิดอยู่', 404);
    await sql('INSERT INTO messages(case_id,author,message) VALUES(?,?,?)', [c.id, isAdmin(u) ? 'admin' : 'player', field(b.message, 1, 1500)]);
    return {
      ok: true
    };
  }
  requireAdmin(u);
  if (action === 'homepage-save') {
    if (!['hero','project'].includes(b.id)) fail('ไม่พบส่วนของหน้าแรก', 404);
    const revision = Number(b.revision);
    if (b.revision == null || b.revision === '' || !Number.isSafeInteger(revision) || revision < 0) fail('รุ่นของเนื้อหาไม่ถูกต้อง');
    const title = field(b.title,1,100), body = field(b.body,1,1500);
    if (revision === 0) {
      await changed('INSERT INTO homepage_sections(id,title,body) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING',[b.id,title,body]);
    } else {
      await changed('UPDATE homepage_sections SET title=?,body=?,revision=revision+1 WHERE id=? AND revision=?',[title,body,b.id,revision]);
    }
    return {ok:true,revision:revision+1};
  }
  if (action === 'policy-save') {
    if (!['terms', 'privacy'].includes(b.id)) fail('ไม่พบเอกสาร', 404);
    const body = field(b.body, 1, 50000);
    const revision = Number(b.revision);
    if (!Number.isSafeInteger(revision) || revision < 1) fail('รุ่นของเอกสารไม่ถูกต้อง');
    await changed('UPDATE policy_documents SET body=?,revision=revision+1 WHERE id=? AND revision=?', [body,b.id,revision]);
    return {ok:true, revision:revision+1};
  }
  if (action === 'community-save') {
    const key = b.id;
    if (!['notice', 'founders', 'staff', 'admins'].includes(key)) fail('เลือกเนื้อหาไม่ถูกต้อง');
    const revision = Number(b.revision);
    if (b.revision == null || b.revision === '' || !Number.isSafeInteger(revision) || revision < 0) fail('รุ่นของเนื้อหาไม่ถูกต้อง');
    if (typeof b.body !== 'string' || b.body.length > 1500) fail('ข้อความยาวได้สูงสุด 1,500 ตัวอักษร');
    let body = b.body.trim();
    let title = '';
    if (key === 'notice') {
      if (typeof b.title !== 'string' || b.title.length > 100) fail('หัวข้อยาวได้สูงสุด 100 ตัวอักษร');
      title = b.title.trim();
      if (Boolean(body) !== Boolean(title)) fail('กรอกทั้งหัวข้อและข้อความ หรือล้างทั้งสองช่องเพื่อซ่อนประกาศ');
    } else {
      const names = body.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
      if (names.some(name => name.length > 80)) fail('รายชื่อแต่ละบรรทัดยาวได้สูงสุด 80 ตัวอักษร');
      body = names.join('\n');
    }
    if (revision === 0) {
      await changed('INSERT INTO community_content(key,title,body) VALUES(?,?,?) ON CONFLICT(key) DO NOTHING', [key,title,body]);
    } else {
      await changed('UPDATE community_content SET title=?,body=?,revision=revision+1 WHERE key=? AND revision=?', [title,body,key,revision]);
    }
    return {ok: true, revision: revision + 1};
  }
  if (action === 'admin') {
    const knownTabs = ['overview','season','catalog','policies','applications','orders','refunds','site','jobs'];
    const tab = knownTabs.includes(b.tab) ? b.tab : 'overview';
    const wants = (...tabs) => !b.tab || tabs.includes(tab);
    if (wants('overview','orders','season')) await expire();
    return {
      user: publicUser(u),
      season: await active(),
      catalog: wants('catalog') ? await rows('SELECT id,price,details FROM catalog ORDER BY id') : [],
      community: wants('site') ? await publicContent() : [],
      sections: wants('site') ? await homepageSections() : [],
      policies: wants('policies') ? await rows('SELECT id,body,revision FROM policy_documents ORDER BY id') : [],
      workload: wants('overview') ? await one(`SELECT
        (SELECT count(*) FROM applications WHERE status='pending' AND season=(SELECT max(id) FROM seasons)) AS applications,
        (SELECT count(*) FROM orders WHERE status='review') AS payments,
        (SELECT count(*) FROM refunds WHERE status='open') AS refunds`) : null,
      slots: wants('overview','season') ? await rows('SELECT o.slot,o.id,o.status,u.username FROM orders o JOIN users u ON u.id=o.uid WHERE o.season=(SELECT max(id) FROM seasons) AND o.slot IS NOT NULL ORDER BY o.slot') : [],
      applications: wants('applications') ? await rows("SELECT a.*,u.email,u.discord_name FROM applications a JOIN users u ON u.id=a.uid ORDER BY (a.status='pending') DESC,a.rowid DESC LIMIT 200") : [],
      orders: wants('orders') ? await rows('SELECT ' + orderCols + ', (SELECT username FROM users WHERE users.id=orders.uid) AS username FROM orders ORDER BY (status=\'review\') DESC, rowid DESC LIMIT 200') : [],
      refunds: wants('refunds') ? await rows('SELECT * FROM refunds ORDER BY rowid DESC LIMIT 200') : [],
      messages: wants('refunds') ? await rows('SELECT * FROM messages ORDER BY id DESC LIMIT 500') : [],
      options: wants('catalog') ? await rows('SELECT * FROM options') : [],
      pending: wants('jobs') ? await rows("SELECT id,type,status FROM outbox WHERE status<>'done' LIMIT 100") : []
    };
  }
  if (action === 'slip') {
    const r = await one('SELECT slip FROM orders WHERE id=?', [b.id]);
    if (!r?.slip) fail('ไม่พบสลิป', 404);
    return {
      image: r.slip
    };
  }
  if (action === 'application-review') {
    if (!['approved', 'rejected'].includes(b.status)) fail('ผลไม่ถูกต้อง');
    await changed("UPDATE applications SET status=?,note=? WHERE id=? AND status='pending' AND season IN (SELECT id FROM seasons WHERE status='open')", [b.status, note(b.note), b.id]);
    return {
      ok: true
    };
  }
  if (action === 'season') {
    const s = await active();
    if (b.seasonId != null && Number(b.seasonId) !== (s?.id ?? 0)) fail('เปลี่ยนซีซันแล้ว กรุณาโหลดข้อมูลใหม่',409);
    if (b.status === 'new') {
      if (s && s.status !== 'closed') fail('ปิดซีซันเดิมก่อน');
      await sql(`INSERT INTO seasons(id,name,status) SELECT coalesce(max(used_id),0)+1,?, 'draft'
        FROM (SELECT id AS used_id FROM seasons UNION ALL SELECT season FROM applications UNION ALL SELECT season FROM orders) previous`,
        [field(b.name, 2, 60)]);
    } else {
      if (!s) fail('กรุณาสร้างซีซันก่อน',409);
      if (!{
        draft: ['open'],
        open: ['playing', 'closed'],
        playing: ['closed'],
        closed: []
      }[s.status].includes(b.status)) fail('เปลี่ยนสถานะซีซันไม่ได้');
      await changed('UPDATE seasons SET status=? WHERE id=? AND status=?', [b.status, s.id, s.status]);
    }
    return {
      ok: true
    };
  }
  if (action === 'catalog-edit') {
    await changed('UPDATE catalog SET price=?,details=? WHERE id=?', [money(b.price), note(b.details), b.id]);
    return {
      ok: true
    };
  }
  if (action === 'option') {
    if (b.id && !(await one('SELECT id FROM options WHERE id=?', [b.id]))) fail('ไม่พบตัวเลือก');
    await sql('INSERT INTO options(id,label,price,enabled) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label,price=excluded.price,enabled=excluded.enabled', [b.id || id(), field(b.label, 1, 80), money(b.price), b.enabled ? 1 : 0]);
    return {
      ok: true
    };
  }
  if (action === 'quote') {
    await expire();
    const o = await one("SELECT * FROM orders WHERE id=? AND status='requested'", [b.id]);
    if (!o) fail('ไม่พบคำขอ', 404);
    const extra = o.product === 'special' ? ",slot=(SELECT min(n) FROM (SELECT 1 AS n UNION ALL SELECT 2) AS candidates WHERE n NOT IN (SELECT slot FROM orders WHERE season=orders_outer.season AND slot IS NOT NULL))" : "";
    const guard = o.product === 'special' ? ' AND (SELECT count(*) FROM orders WHERE season=orders_outer.season AND slot IS NOT NULL)<2' : '';
    await changed("UPDATE orders AS orders_outer SET total=?,status='awaiting',review_note=?,expires=?" + extra + " WHERE id=? AND status='requested' AND season IN (SELECT id FROM seasons WHERE status IN ('open','playing'))" + guard, [money(b.total), note(b.note), now() + 86400, b.id]);
    return {
      ok: true
    };
  }
  if (action === 'review') {
    if (b.decision === 'approve') await changed("UPDATE orders SET status=CASE product WHEN 'pass' THEN 'delivered' ELSE 'paid' END,paid_at=CURRENT_TIMESTAMP,delivered_at=CASE product WHEN 'pass' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND status='review'", [b.id]);else if (b.decision === 'deliver') await changed("UPDATE orders SET status='delivered',delivered_at=CURRENT_TIMESTAMP,review_note=? WHERE id=? AND status='paid'", [note(b.note), b.id]);else if (b.decision === 'reject') await changed("UPDATE orders SET status='rejected',review_note=?,slot=NULL WHERE id=? AND status IN ('review','requested')", [field(b.note, 1, 1000), b.id]);else fail('สถานะไม่ถูกต้อง');
    return {
      ok: true
    };
  }
  if (action === 'refund-close') {
    const amt = money(b.amount);
    await changed("UPDATE refunds SET amount=?,status='closed',resolution=? WHERE id=? AND status='open' AND ?<=(SELECT total FROM orders WHERE orders.id=refunds.order_id)", [amt, field(b.note, 1, 1000), b.id, amt]);
    return {
      ok: true
    };
  }
  if (action === 'retry') {
    await sql("UPDATE outbox SET lease_until=0 WHERE status='pending' AND lease_until<=?", [now() + 30]);
    return {
      ok: true
    };
  }
  ;
  fail('ไม่พบคำสั่ง', 404);
}
export async function flush() {
  const jobs = await rows("SELECT * FROM outbox WHERE status='pending' AND lease_until<=? ORDER BY lease_until,rowid LIMIT 6", [now()]);
  await Promise.all(jobs.map(async job => {
    if (!(await sql("UPDATE outbox SET lease_until=? WHERE id=? AND status='pending' AND lease_until<=?", [now() + 60, job.id, now()])).changes) return;
    try {
      const p = JSON.parse(job.payload);
      if (job.type === 'mail') {
        if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) throw Error('not configured');
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
            'Content-Type': 'application/json',
            'Idempotency-Key': job.id
          },
          body: JSON.stringify({
            from: process.env.MAIL_FROM,
            to: [p.to],
            subject: p.subject,
            text: p.text
          }),
          signal: AbortSignal.timeout(5000)
        });
        if (!resp.ok) throw Error('mail');
      } else if (job.type === 'payment-role') {
        const user = await one('SELECT discord_id FROM users WHERE id=?',[p.uid]);
        await grantPaymentRole(user?.discord_id,p.kind);
      } else if (job.type === 'character') {
        const character = await one(`SELECT a.id,a.ic,a.character_details,s.name AS season_name,u.discord_name
          FROM applications a JOIN seasons s ON s.id=a.season JOIN users u ON u.id=a.uid WHERE a.id=?`, [p.application]);
        await sendCharacter(character,job.id);
      } else {
        throw Error('Unknown outbox job');
      }
      await sql("UPDATE outbox SET status='done',payload='{}' WHERE id=?", [job.id]);
    } catch {
      await sql('UPDATE outbox SET lease_until=? WHERE id=?', [now() + 30, job.id]);
    }
  }));
}
