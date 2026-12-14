import { items, I, esc, btn, baht, label, input, txt, form, submit, box, back, policyLinks, statuses, price } from './ui.js';
const authPage = (title, body) => `<div class="page wrap narrow">${back()}<div class="panel form"><div class="auth-head"><h1>${title}</h1></div>${body}</div></div>`;
const consent = `<label class="check"><input id="accepted" name="accepted" type="checkbox" required><span>ฉันได้อ่านและยอมรับ${policyLinks} หากอายุต่ำกว่า 20 ปี ฉันได้รับอนุญาตจากผู้ปกครองแล้ว</span></label>`;
const socials = mode => {
  const label = mode === 'signup' ? 'สมัครด้วย' : 'เข้าสู่ระบบด้วย';
  return `<div class="socials"><button class="btn secondary" type="button" data-oauth="google" data-mode="${mode}"><span aria-hidden="true" class="google-letter">G</span> ${label} Google</button><button class="btn secondary" type="button" data-oauth="discord" data-mode="${mode}">${I('disc')} ${label} Discord</button></div>`;
};
export function staffLogin(user) {
  const credentials = '<label>ประเภทบัญชีแอดมิน<select name="provider"><option value="tidalis">บัญชี Tidalis</option><option value="supabase">บัญชีจาก Supabase</option></select></label>' +
    input('อีเมลแอดมิน', 'email', 'email', '', 'required autocomplete="username"') +
    input('รหัสผ่าน', 'password', 'password', '', 'required autocomplete="current-password"') +
    '<a href="/forgot-password" class="textlink compact">ลืมรหัสผ่านบัญชี Tidalis</a>';
  const notice = user ? `บัญชี ${esc(user.username || user.email)} ไม่มีสิทธิ์เข้าหลังบ้าน กรุณาใช้บัญชีแอดมิน` :
    'ใช้บัญชีที่ได้รับสิทธิ์จาก Tidalis Group เพื่อจัดการโปรเจกต์';
  return `<div class="account-layout staff-login"><aside class="account-scene" aria-hidden="true"><img src="/assets/city-aerial.webp" alt=""><span>Tidalis<br><em>Group</em></span></aside>
    <section class="account-pane"><a class="textlink" href="/login">กลับไปหน้าผู้เล่น</a><h1>เข้าสู่ระบบแอดมิน</h1><p class="account-note">${notice}</p>
    ${form('admin-login', socials('admin-login') + '<div class="or">หรือใช้อีเมล</div>' + credentials + submit('เข้าสู่หลังบ้าน'))}</section></div>`;
}

function playerProfile(u) {
  const links = btn('ใบสมัครของฉัน', '/register', 'secondary') + btn('ออเดอร์ของฉัน', '/orders', 'secondary') +
    (u.admin ? btn('หลังบ้านแอดมิน', '/admin/overview', 'secondary') : '');
  return `<div class="profile-wrap wrap"><header class="profile-cover">
    <div class="profile-intro"><img src="/assets/tidalis-tp.svg" alt="" width="52" height="52"><div><p>โปรไฟล์ผู้เล่น</p><h1>${esc(u.username || u.ic || 'บัญชีของฉัน')}</h1></div></div></header>
    <div class="profile-layout"><section class="profile-card"><h2>แก้ไขโปรไฟล์</h2>${profileForm(u)}</section>
    <aside class="profile-sidebar"><section class="profile-card"><h2>สถานะบัญชี</h2><dl><dt>อีเมล</dt><dd>${u.verified ? 'ยืนยันแล้ว' : 'รอการยืนยัน'}</dd><dt>Discord</dt><dd>${u.linked ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้เชื่อมต่อ'}</dd></dl>
    ${u.email && !u.verified ? '<button class="btn secondary" data-resend>ส่งอีเมลยืนยันอีกครั้ง</button>' : ''}</section>
    <nav class="profile-card" aria-label="จัดการบัญชี"><h2>บัญชีของฉัน</h2>${links}<button class="btn subtle" data-logout>ออกจากระบบ</button></nav></aside></div></div>`;
}
export function accountPage(S, mode, token = '') {
  const u = S.user;
  if (['reset','verify'].includes(mode) && !/^[a-f0-9]{64}$/.test(token)) return authPage('ลิงก์ไม่สมบูรณ์', mode === 'reset' ? btn('ขอลิงก์ตั้งรหัสผ่านใหม่','/forgot-password') : btn('ไปที่โปรไฟล์เพื่อขออีเมลยืนยัน','/profile'));
  if (mode === 'verify') return authPage('ยืนยันอีเมลของคุณ', form('verify', submit('ยืนยันอีเมล'), `data-token="${esc(token)}"`));
  if (mode === 'reset') return authPage('ตั้งรหัสผ่านใหม่', form('reset', input('รหัสผ่านใหม่ (อย่างน้อย 10 ตัวอักษร)', 'password', 'password', '', 'required minlength="10" maxlength="128" autocomplete="new-password"') + input('ยืนยันรหัสผ่าน', 'confirm', 'password') + submit('บันทึกรหัสผ่าน'), `data-token="${esc(token)}"`));
  if (mode === 'forgot') return authPage('ลืมรหัสผ่าน', form('forgot', input('อีเมลที่ลงทะเบียน', 'email', 'email') + submit('ส่งลิงก์ตั้งรหัสผ่าน')) + btn('กลับไปเข้าสู่ระบบ', '/login', 'subtle'));
  if (mode === 'profile' && u) return playerProfile(u);
  if (u) return authPage('เข้าสู่ระบบแล้ว', btn('ไปที่ใบสมัคร', '/register') + btn('ออเดอร์ของฉัน', '/orders', 'secondary'));
  const signup = mode === 'signup' || mode === 'singup';
  const fields = signup ? input('ชื่อผู้ใช้', 'username', 'text', '', 'required maxlength="40" minlength="2" autocomplete="nickname"') + input('อีเมล', 'email', 'email', '', 'required autocomplete="email"') + input('ชื่อ Discord', 'discord', 'text', '', 'required maxlength="60"') + `<div class="grid2">${input('รหัสผ่าน (10 ตัวขึ้นไป)', 'password', 'password', '', 'required minlength="10" maxlength="128" autocomplete="new-password"')}${input('ยืนยันรหัสผ่าน', 'confirm', 'password', '', 'required autocomplete="new-password"')}</div>` : input('ชื่อผู้ใช้ (อีเมล)', 'email', 'email', '', 'required autocomplete="username"') + input('รหัสผ่าน', 'password', 'password', '', 'required autocomplete="current-password"') + '<a href="/forgot-password" class="textlink compact">ลืมรหัสผ่าน</a>';
  const title = signup ? 'สร้างบัญชีผู้เล่น' : 'เข้าสู่ระบบ';
  const picture = signup ? 'city-pier' : 'city-bridge';
  const loginForm = form(signup ? 'signup' : 'login',
    (signup ? consent : '') + socials(signup ? 'signup' : 'login') + '<div class="or">หรือใช้อีเมล</div>' +
    fields + submit(signup ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'));
  return `<div class="account-layout"><aside class="account-scene" aria-hidden="true"><img src="/assets/${picture}.webp" alt=""><span>Tidalis<br><em>Roleplay</em></span></aside>
    <section class="account-pane"><div class="account-switch"><a href="/login" ${signup ? '' : 'aria-current="page"'}>เข้าสู่ระบบ</a><a href="/signup" ${signup ? 'aria-current="page"' : ''}>สมัครบัญชี</a></div>
    <h1>${title}</h1><p class="account-note">${signup ? 'สมัครบัญชีแล้วกรอกข้อมูลตัวละครเพื่อเข้าร่วมโปรเจกต์' : 'เข้าสู่บัญชีเพื่อติดตามใบสมัครและจัดการออเดอร์ของคุณ'}</p>${loginForm}</section></div>`;

}
function profileForm(u) {
  const email = u.email ? `<div class="profile-value"><span>อีเมล</span><strong>${esc(u.email)}</strong></div>` : input('อีเมลสำหรับรับผลการสมัคร', 'email', 'email');
  const discord = u.linked ? `<div class="profile-value"><span>บัญชี Discord ที่เชื่อมต่อ</span><strong>${esc(u.discord_name)}</strong></div>` : input('ชื่อ Discord', 'discord', 'text', u.discord_name, 'required maxlength="60"');
  return form('profile', `<fieldset class="profile-group"><legend>ข้อมูลบัญชี</legend>
    ${input('ชื่อผู้ใช้', 'username', 'text', u.username, 'required minlength="2" maxlength="40"')}${email}${discord}</fieldset>
    <fieldset class="profile-group"><legend>ข้อมูลผู้เล่นและตัวละคร</legend>
    <div class="grid2">${input('ชื่อตัวละคร (IC)', 'ic', 'text', u.ic, 'required maxlength="70"')}${input('ชื่อที่ใช้เรียกนอกบท (OC)', 'oc', 'text', u.oc, 'required maxlength="70"')}</div>
    ${input('อายุจริงของผู้เล่น (ปีบริบูรณ์)', 'age', 'number', u.age, 'required min="1" max="120"')}</fieldset>` + submit('บันทึกข้อมูล'));
}
export function register(S) {
  const u = S.user,
    a = S.application,
    s = S.season;
  if (!s) return authPage('สมัครเข้าโปรเจกต์', '<p>ยังไม่ประกาศซีซันใหม่</p>');
  let b = '';
  if (!u) b = `<p>เข้าสู่ระบบหรือสร้างบัญชีเพื่อส่งใบสมัครเข้าเล่น RP</p><div class="actions">${btn('สมัครบัญชี', '/signup')}${btn('เข้าสู่ระบบ', '/login', 'secondary')}</div>`;else if (!u.ic || !u.oc || !u.age || !u.username || !u.discord_name) b = profileForm(u);else {
    b = `<div class="item"><div class="row"><b>${esc(u.ic)}</b>${btn('แก้ไขโปรไฟล์', '/profile', 'small secondary')}</div><p class="compact muted">OC · ${esc(u.oc)}　|　อายุ ${esc(u.age)} ปี　|　Discord · ${esc(u.discord_name)}</p></div>`;
    if (!u.verified) b += `<div class="alert">กรุณากดยืนยันอีเมลที่ ${esc(u.email)} เพื่อส่งใบสมัคร</div><button class="btn secondary" data-resend>ส่งอีเมลยืนยันอีกครั้ง</button>`;
    if (a) b += `<div class="item">${statuses(a.status)}<p>${esc(a.note)}</p></div>`;
    if (S.hasPass) b += btn('ดูบริการสกินและแอดออน', '/market/catalog');else if (a?.status === 'approved' && s.status === 'open') b += btn('ไปชำระค่าเข้าเล่น', '/service/pass');else if (!a && u.verified && s.status === 'open') b += form('apply', '<label>รายละเอียดตัวละครในเกม (ถ้ามี)<textarea name="character_details" maxlength="1000" placeholder="ประวัติ อาชีพ หรือบทบาทที่อยากเล่น"></textarea></label><p class="compact muted">บอตจะส่งชื่อ IC ชื่อ Discord และรายละเอียดตัวละครให้แอดมินพิจารณาในห้องส่วนตัว</p>' + submit('ส่งใบสมัครเข้าโปรเจกต์'));
  }
  if (s.status !== 'open') b += `<p class="alert">ปิดรับใบสมัครใหม่สำหรับซีซันนี้</p>`;
  return `<div class="page wrap narrow">${back()}<div class="eyebrow">${esc(s.name)}</div><h1 class="page-title">สมัครเข้าโปรเจกต์</h1><div class="panel stack">${b}</div></div>`;
}
export function service(S, k) {
  const x = items[k],
    c = S.catalog.find(p => p.id === k);
  if (!x || !c) return authPage('ไม่พบบริการ', back());
  let controls = '';
  if (!S.user) controls = btn('เข้าสู่ระบบเพื่อใช้บริการ', '/login') + btn('สมัครบัญชี', '/signup', 'subtle');else if (k === 'pass' && (S.hasPass || !['approved'].includes(S.application?.status) || S.season.status !== 'open')) controls = S.hasPass ? btn('ดูออเดอร์ค่าเข้า', '/orders') : btn('ตรวจสถานะใบสมัคร', '/register');else if (k !== 'pass' && !S.hasPass) controls = `<div class="alert">บริการนี้สำหรับสมาชิกที่ชำระค่าเข้าซีซันแล้ว</div>${btn('ไปที่ใบสมัคร', '/register')}`;else if (!['open', 'playing'].includes(S.season.status)) controls = '<div class="alert">ปิดรับออเดอร์ซีซันนี้แล้ว</div>';else if (k === 'special' && S.used >= 2) controls = '<div class="alert">คิวพิเศษครบ 2 คนแล้วในซีซันนี้</div>';
  const opts = k === 'skin' ? S.options.map(o => `<label class="check item"><input name="option" type="checkbox" value="${esc(o.id)}" data-price="${o.price}"><span>${esc(o.label)}　+${baht(o.price)}</span></label>`).join('') : '';
  const quote = ['special', 'partner'].includes(k);
  const total = `<div class="row pricebox"><span>${quote ? 'ราคาประเมิน' : 'ยอดรวม'}</span><span class="total" data-total data-base="${c.price}">${quote ? price(k, c) : baht(c.price)}</span></div>`;
  const file = ['skin', 'special'].includes(k) ? input('ลิงก์ไฟล์สกินสำหรับทีมงาน', 'file', 'url', '', 'required placeholder="https://…"') : '';
  const fields = controls ? opts + total + controls : opts + file + (k !== 'pass' ? txt('รายละเอียดสำหรับทีมงาน', 'note', '', quote ? 'required' : '') : '') + total + submit(quote ? 'ส่งคำขอให้ทีมงานประเมิน' : 'สร้างออเดอร์');
  return `<div class="page wrap">${back()}<div class="layout"><div><div class="art"><img src="/assets/${k}.webp" alt=""></div><div class="panel"><div class="category">${x.cat}</div><h1 class="page-title">${x.name}</h1><p>${x.desc}</p>${c.details ? `<p class="muted">${esc(c.details)}</p>` : ''}${k === 'special' ? `<p class="tag">${2 - S.used} จาก 2 คิวในซีซันนี้</p>` : ''}</div></div><div>${box(quote ? 'รายละเอียดคำขอ' : 'รายละเอียดบริการ', form('order', fields, `data-id="${k}" data-nonce="${crypto.randomUUID()}"`))}</div></div></div>`;
}
const methods = {
  bangkok: 'QR ร้านค้าธนาคารกรุงเทพ',
  thung: 'QR ร้านค้าถุงเงิน'
};
export function chat(c, msgs, admin = false) {
  return `<div class="item"><div class="row"><b>คำร้องขอคืนเงิน</b>${statuses(c.status === 'open' ? 'กำลังพูดคุย' : 'สรุปผลแล้ว')}</div><p>${esc(c.first_message)}</p>${msgs.filter(m => m.case_id === c.id).slice().sort((a, b) => a.id - b.id).map(m => `<div class="message"><b>${m.author === 'admin' ? 'แอดมิน' : 'ผู้เล่น'}</b> · ${esc(m.message)}</div>`).join('')}${c.status === 'open' ? form('reply', txt('ข้อความถึง' + (admin ? 'ผู้เล่น' : 'ทีมงาน'), 'message') + submit('ส่งข้อความ'), `data-id="${c.id}"`) : `<p>ยอดที่ตกลง ${baht(c.amount)} · ${esc(c.resolution)}</p>`}</div>`;
}
export function orderPage(S, D) {
  if (!S.user) return authPage('ออเดอร์ของฉัน', btn('เข้าสู่ระบบเพื่อดูออเดอร์', '/login'));
  const orders = D.orders.map(o => {
    const c = D.refunds.find(r => r.order_id === o.id);
    const opts = JSON.parse(o.selection);
    const allowNewTransfer = o.season === S.season?.id && (o.product === 'pass' ? S.season.status === 'open' : ['open', 'playing'].includes(S.season.status));
    const transferNotice = allowNewTransfer ? '' : '<p class="alert">ซีซันปิดรับโอนรายการนี้แล้ว หากโอนก่อนปิดรับ กรุณาเลือกช่องทางเดิมและส่งหลักฐานเพื่อให้ทีมงานตรวจ</p>';
    const pay = o.status === 'awaiting' ? Object.keys(D.qr).length ? transferNotice + form('proof', `<label>เลือก QR ร้านค้า<select name="method" data-qr-select><option value="">เลือกช่องทางชำระเงิน</option>${Object.keys(D.qr).map(k => `<option value="${k}" data-url="${allowNewTransfer ? esc(D.qr[k]) : ''}">${methods[k]}</option>`).join('')}</select></label><img class="qr hidden" alt="QR ร้านค้าสำหรับออเดอร์นี้">${input('เลขอ้างอิงธุรกรรมจากสลิป', 'reference')}${input('แนบสลิป (JPG หรือ PNG)', 'slip', 'file', '', 'required accept="image/png,image/jpeg"')}${submit('ส่งหลักฐานให้แอดมินตรวจ')}`, `data-id="${o.id}"`) : '<p class="alert">ร้านยังไม่ได้เปิดช่องทาง QR กรุณารอทีมงานก่อนโอนเงิน</p>' : '';
    return `<article class="item"><div class="row"><h3>${items[o.product].name}</h3>${statuses(o.status)}</div><p class="muted compact">#${o.id.slice(0, 8)} · ${esc(o.created)} UTC · ${esc(opts.map(x => x.label).join(', '))}</p><b class="total">${o.product === 'partner' && o.status === 'requested' ? 'รอใบเสนอราคา' : baht(o.total)}</b>${o.review_note ? `<p>ทีมงาน · ${esc(o.review_note)}</p>` : ''}${o.expires && o.status === 'awaiting' ? `<p class="compact muted">ชำระภายใน ${new Date(o.expires * 1000).toLocaleString('th-TH')}</p>` : ''}${pay}${['awaiting', 'requested'].includes(o.status) ? form('cancel', submit('ยกเลิกออเดอร์'), `data-id="${o.id}"`) : ''}${o.paid_at && !c ? `<details><summary>คุยกับแอดมินเรื่องคืนเงิน</summary>${form('refund-open', txt('เหตุผลหรือสิ่งที่ต้องการแจ้ง', 'message') + submit('เปิดคำร้อง'), `data-id="${o.id}"`)}</details>` : ''}${c ? chat(c, D.messages) : ''}</article>`;
  }).join('');
  return `<div class="page wrap narrow">${back()}<h1 class="page-title">ออเดอร์ของฉัน</h1><div class="panel stack">${S.user.linked ? `<p>Discord · ${esc(S.user.discord_name)}　${D.paymentRoles.map(r => (r.id.startsWith('paid-pass-') ? 'ยศชำระค่าเซิร์ฟ' : 'ยศชำระค่านำเข้าสกิน') + ' · ' + (r.status === 'done' ? 'มอบแล้ว' : 'รอมอบ')).join(' / ')}</p>` : `<div class="alert">เชื่อม Discord เพื่อให้บอตมอบยศตามรายการที่ยืนยันการชำระแล้ว</div><button class="btn secondary" data-oauth="discord" data-mode="link">เชื่อม Discord</button>`}${orders || '<p class="muted">ยังไม่มีออเดอร์ในบัญชีนี้</p>'}</div></div>`;
}
