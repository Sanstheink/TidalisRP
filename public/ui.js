import { groupFooter } from './group-footer.js';
export const items = {
  pass: {
    name: 'บัตรเข้าเล่นซีซัน',
    cat: 'SEASON PASS',
    group: 'access',
    desc: 'สิทธิ์เข้าเล่นโรลเพลย์ตลอดซีซัน สำหรับผู้ผ่านการคัดเลือก',
    action: 'สมัครเข้าโปรเจกต์'
  },
  skin: {
    name: 'นำเข้าสกิน',
    cat: 'SKIN IMPORT',
    group: 'skin',
    desc: 'นำเข้าสกินของคุณ พร้อมเลือกเพิ่มผมสมูท ตากะพริบ และเปลี่ยนหน้า',
    action: 'เลือกออปชัน'
  },
  special: {
    name: 'คิวแอดออนพิเศษ',
    cat: 'SPECIAL ADD-ON',
    group: 'skin',
    desc: 'ส่งไฟล์ความละเอียดสูงหรือแอนิเมชันพิเศษ ให้ทีมงานประเมินก่อนจอง',
    action: 'ขอจองคิว'
  },
  partner: {
    name: 'สั่งทำสกิน',
    cat: 'PARTNER STUDIO',
    group: 'partner',
    desc: 'ส่งบรีฟให้ร้านพาร์ทเนอร์ ออกแบบสกินสำหรับตัวละครของคุณ',
    action: 'ส่งบรีฟให้ร้าน'
  }
};
const icons = {
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a7 7 0 0 1 14 0v2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
  ticket: '<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z"/><path d="M15 6v2m0 3v2m0 3v2"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  book: '<path d="M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v14h-6a4 4 0 0 0-3 2 4 4 0 0 0-3-2H3z"/><path d="M12 6v14"/>',
  disc: '<path d="M7 5 4 6 2 17l5 2 2-2h6l2 2 5-2-2-11-3-1-1 2H8z"/><circle cx="8.5" cy="12.5" r="1"/><circle cx="15.5" cy="12.5" r="1"/>',
  logout: '<path d="M10 3H4v18h6m3-5 5-4-5-4m-5 4h10"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="2.6"/>'
};
export const I = k => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' + (icons[k] || icons.grid) + '</svg>';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export const baht = v => '฿' + Number(v).toLocaleString('th-TH');
export const stateLabels = {
  draft: 'เตรียมเปิดซีซัน',
  open: 'เปิดรับสมัคร',
  playing: 'อยู่ระหว่างซีซัน',
  closed: 'ปิดซีซัน',
  pending: 'รอตรวจใบสมัคร',
  approved: 'ผ่านการคัดเลือก',
  rejected: 'ไม่อนุมัติ',
  requested: 'รอประเมินงาน',
  awaiting: 'รอชำระเงิน',
  review: 'รอตรวจสลิป',
  paid: 'ชำระแล้ว · รอดำเนินการ',
  delivered: 'ส่งมอบแล้ว',
  cancelled: 'ยกเลิกแล้ว'
};
export const label = v => stateLabels[v] || v;
export const btn = (text, href, cls = '') => `<a class="btn ${cls}" href="${href}">${text}</a>`;
export const input = (caption, name, type = 'text', value = '', extra = 'required') => `<label>${caption}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
export const txt = (caption, name, value = '', extra = 'required') => `<label>${caption}<textarea name="${name}" maxlength="1500" ${extra}>${esc(value)}</textarea></label>`;
export const opt = (name, caption) => `<label class="check"><input name="${name}" type="checkbox"> <span>${caption}</span></label>`;
export const submit = t => `<button class="btn" type="submit">${t}</button>`;
export const box = (title, body, cls = '') => `<section class="panel ${cls}"><h2>${title}</h2>${body}</section>`;
export const form = (type, body, attrs = '') => `<form method="post" class="form" data-form="${type}" ${attrs}>${body}<div class="err" role="alert"></div></form>`;
export const back = () => `<a class="crumb" href="/market">${I('back')} กลับหน้าร้าน</a>`;
export const price = (k, c) => k === 'partner' ? 'ขอใบเสนอราคา' : (k === 'pass' ? '' : 'เริ่ม ') + baht(c?.price || 0);
export function brand() {
  return '<a class="identity" href="/" aria-label="Tidalis Group หน้าแรก"><img src="/assets/tidalis-tp.svg" alt=""><span>Tidalis Group</span></a>';
}
export const policyLinks = '<a href="/policy/terms" target="_blank" rel="noopener">ข้อกำหนดการให้บริการ</a> และ <a href="/policy/privacy" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a>';
export const statuses = s => `<span class="tag">${esc(label(s))}</span>`;
export function catalog(S, filter = 'all') {
  const groups = [['all', 'ทั้งหมด'], ['access', 'ค่าเข้าเล่น'], ['skin', 'สกินและแอดออน'], ['partner', 'พาร์ทเนอร์']];
  const cards = Object.entries(items).filter(([, x]) => filter === 'all' || x.group === filter).map(([k, x]) => `<a class="card" data-id="${k}" href="/service/${k}"><div class="art"><img src="/assets/${k}.webp" alt="">${k === 'special' ? '<span class="slot">เหลือ ' + (2 - S.used) + '/2 คิว</span>' : ''}</div><div class="cardbody"><div class="category">${x.cat}</div><h3>${x.name}</h3><p>${x.desc}</p><div class="cardfoot"><span>${esc(price(k, S.catalog.find(c => c.id === k)))}</span>${I('chev')}</div></div></a>`).join('');
  return `<div class="section-head"><div><div class="eyebrow"><i class="rule"></i> SERVICE CATALOG</div><h2>บริการของโปรเจกต์</h2></div><div class="market-tabs" aria-label="หมวดบริการ">${groups.map(([id, t]) => `<button class="tab ${id === filter ? 'sel' : ''}" data-filter="${id}" aria-pressed="${id === filter}">${t}</button>`).join('')}</div></div><div class="cards">${cards}</div>`;
}
export function home(S) {
  return `<div class="wrap"><section class="hero"><img class="scene" src="/assets/city-cafe.webp" alt="ร้านกาแฟริมถนนในเมือง Tidalis RP"><div class="hero-copy"><div class="eyebrow"><i class="rule"></i> MINECRAFT ROLEPLAY</div><h1>Tidalis <span>Market</span></h1><p>ร้านค้าสำหรับผู้เล่นโรลเพลย์ สมัครเข้าเล่นซีซัน<br>นำเข้าสกิน และจองแอดออนสำหรับตัวละครของคุณ</p><div class="actions">${btn(I('grid') + ' ดูบริการทั้งหมด', '/market#catalog')}${btn(I('ticket') + ' สมัครเข้าโปรเจกต์', '/register', 'secondary')}</div></div><div class="scene-status"><span class="dot ${S.season.status === 'open' ? '' : 'off'}"></span>${esc(S.season.name)} · ${label(S.season.status)}</div></section><section class="catalog" id="catalog"><div id="catalog-body">${catalog(S)}</div><div class="info-bar">${I('book')}<span><strong>ก่อนเข้าเล่น</strong> อ่านเงื่อนไขการสมัคร การชำระเงิน และการขอคืนเงินของโปรเจกต์</span><a href="/policy/terms">อ่านข้อกำหนด</a></div></section></div>`;
}
export function pageHeader(p, u) {
  const link = (href, name, on) => `<a class="${on ? 'active' : ''}" href="${href}">${name}</a>`;
  const groupPage = ['/projects', '/news', '/members'].includes(p);
  const links = groupPage
    ? link('/projects', 'โปรเจกต์', p === '/projects') + link('/news', 'ข่าวจากทีม', p === '/news') + link('/members', 'คนของไทดาลิส', p === '/members')
    : `${link('/projects/tidalis-rp', 'โปรเจกต์ RP', p.startsWith('/projects'))}${link('/market', 'บริการผู้เล่น', p === '/market' || p.startsWith('/service'))}${link('/register', 'สมัครเข้าโปรเจกต์', p === '/register')}${link('/orders', 'ออเดอร์ของฉัน', p === '/orders')}${u?.admin ? link('/admin', 'แอดมิน', p === '/admin') : ''}`;
  return `<div class="wrap bar">${brand()}<nav class="nav" aria-label="เมนูหลัก">${links}</nav><div class="end">${u ? btn(I('user') + ' ' + esc(u.username || 'บัญชีของฉัน'), '/account/#profile', 'secondary') : btn(I('user') + ' เข้าสู่ระบบ', '/account/#login', 'secondary login-link')}<button class="btn secondary menu-btn" data-menu aria-label="เปิดเมนู" aria-expanded="false">${I('menu')}</button></div></div>`;
}
export function shell(S) {
  document.querySelector('#top').innerHTML = pageHeader(location.pathname, S?.user);
  document.querySelector('#bottom').innerHTML = groupFooter();
}
export function policy(kind) {
  const privacy = kind === 'privacy',
    title = privacy ? 'นโยบายความเป็นส่วนตัว' : 'ข้อกำหนดการให้บริการ';
  const content = privacy ? [['ข้อมูลที่ใช้', 'ร้านใช้ชื่อบัญชี อีเมล ชื่อ Discord ชื่อ IC ชื่อที่ใช้เรียกนอกบท และอายุจริง เพื่อตรวจใบสมัคร ติดต่อผู้เล่น และจัดการสิทธิ์ประจำซีซัน เมื่อส่งใบสมัคร บอตส่งชื่อ IC ชื่อ Discord ซีซัน รหัสใบสมัคร และรายละเอียดตัวละครที่กรอกไปยังห้องแอดมินของโปรเจกต์'], ['ข้อมูลการชำระเงิน', 'ทีมงานที่ได้รับสิทธิ์ตรวจออเดอร์สามารถดูเลขอ้างอิง สลิป และข้อความคำร้องได้ ระบบเก็บประวัติการอนุมัติ การส่งมอบ และการรับข้อกำหนด'], ['การติดต่อ', 'ติดต่อทีมแอดมินใน Discord ของโปรเจกต์เพื่อขอดู แก้ไข หรือลบข้อมูลของตนเอง หรือสอบถามเรื่องการเก็บข้อมูล']] : [['การสมัครและค่าเข้า', 'ทีมงานคัดเลือกผู้เล่นก่อนเปิดชำระค่าเข้า สิทธิ์เข้าเล่นใช้ได้จนจบซีซันตามที่ทีมงานประกาศ ระยะเวลาขึ้นอยู่กับเนื้อเรื่อง เมื่อซีซันเริ่มแล้วจะปิดรับผู้เล่นใหม่'], ['ผู้เล่นอายุต่ำกว่า 20 ปี', 'ผู้เล่นอายุต่ำกว่า 20 ปีต้องได้รับอนุญาตจากผู้ปกครองก่อนสมัครและชำระเงิน การกดยอมรับคือการรับรองว่าได้อ่านและปฏิบัติตามเงื่อนไขนี้'], ['สกินและแอดออน', 'ราคานำเข้าสกินคิดจากราคาฐานและออปชันที่เลือก คิวแอดออนพิเศษรับสูงสุด 2 คนต่อซีซัน ทีมงานตรวจไฟล์และแจ้งราคาก่อนชำระ งานพาร์ทเนอร์คิดตามใบเสนอราคา'], ['การชำระ การส่งมอบ และการคืนเงิน', 'ชำระผ่าน QR ร้านค้าที่แสดงในออเดอร์ แอดมินตรวจเงินเข้าก่อนอนุมัติ บอตมอบยศ Discord ตามประเภทที่ชำระแล้ว ทีมงานมอบยศบทบาทเอง หากต้องการออกจากเซิร์ฟหรือขอคืนเงิน ให้เปิดคำร้องในออเดอร์เพื่อคุยกับทีมงาน ยอดคืนพิจารณาเป็นรายกรณีโดยคำนึงถึงงานที่ส่งมอบและสิทธิของผู้บริโภค']];
  return `<div class="page wrap narrow policy">${back()}<h1 class="page-title">${title}</h1><div class="panel">${content.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join('')}</div></div>`;
}
