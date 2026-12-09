import { items, esc, btn, policy } from './ui.js';
import { accountPage, orderPage } from './player.js';
import { projectPage } from './project.js';
import { admin } from './admin.js';

const titles = {
  '/projects': 'โปรเจกต์ของไทดาลิส', '/news': 'ข่าวจากทีม', '/members': 'คนของไทดาลิส',
  '/projects/tidalis-rp': 'Tidalis RP', '/account': 'เข้าสู่ระบบ', '/account/signup': 'สมัครบัญชีผู้เล่น',
  '/register': 'สมัครเข้าโปรเจกต์', '/market': 'บริการผู้เล่น', '/orders': 'ออเดอร์ของฉัน',
  '/admin': 'หลังบ้านแอดมิน', '/policy/terms': 'ข้อกำหนดการให้บริการ', '/policy/privacy': 'นโยบายความเป็นส่วนตัว',
  ...Object.fromEntries(Object.entries(items).map(([key, item]) => ['/service/' + key, item.name]))
};
export { titles };

const roles = [
  ['founders', 'ผู้สร้าง', 'วางทิศทางของกลุ่มและออกแบบโลกโรลเพลย์'],
  ['staff', 'ทีมงาน', 'สร้างกิจกรรม สกิน และแอดออนให้ตัวละคร'],
  ['admins', 'แอดมิน', 'ดูแลใบสมัคร การชำระเงิน และชุมชนผู้เล่น']
];
const seasonNews = {
  draft: 'ทีมงานกำลังเตรียมซีซัน', open: 'เปิดรับสมัครผู้เล่น',
  playing: 'เริ่มซีซันแล้วและปิดรับผู้เล่นใหม่', closed: 'ซีซันสิ้นสุดแล้ว'
};
function framed(path, body) {
  return `<div class="wrap page"><a class="crumb" href="/">กลับหน้าแรก</a><h1 class="page-title">${titles[path]}</h1>${body}</div>`;
}
export function directoryPage(path, state) {
  const content = new Map((state?.community || []).map(item => [item.key, item]));
  if (path === '/projects') return framed(path, `<article class="panel directory-feature"><a href="/projects/tidalis-rp"><img src="/assets/city-aerial.webp" alt="ภาพเมือง Tidalis RP จากมุมสูง"></a><div><h2>Tidalis RP</h2><p>สร้างตัวละครและใช้ชีวิตในเมือง Minecraft กับผู้เล่นคนอื่นในแต่ละซีซัน</p>${btn('ดูโปรเจกต์ Tidalis RP','/projects/tidalis-rp')}</div></article>`);
  if (path === '/members') return framed(path, '<div class="member-directory">' + roles.map(([key, title, description]) => {
    const names = (content.get(key)?.body || '').split('\n').filter(Boolean);
    return `<article class="panel"><img src="/assets/crew-${key}.webp" alt=""><h2>${title}</h2><p>${description}</p>${names.length ? '<ul>' + names.map(name => '<li>' + esc(name) + '</li>').join('') + '</ul>' : ''}</article>`;
  }).join('') + '</div>');
  if (path === '/news') {
    const notice = content.get('notice');
    const season = state?.season;
    const story = notice?.title ? `<article class="panel"><h2>${esc(notice.title)}</h2><p class="notice-text">${esc(notice.body)}</p></article>` : '';
    return framed(path, `<div class="stack">${story}<article class="panel"><h2>${esc(season?.name || 'การรับสมัคร Tidalis RP')}</h2><p>${esc(seasonNews[season?.status] || 'ติดตามรอบรับสมัครของโปรเจกต์และผลใบสมัครของคุณ')}</p>${btn('ดูสถานะการรับสมัคร','/register')}</article><article class="panel"><h2>เตรียมตัวก่อนเข้าเมือง</h2>${btn('อ่านคู่มือผู้เล่น','/projects/tidalis-rp#guide','secondary')}</article></div>`);
  }
}

// Initial HTML contains public information only. Live prices, slots and account data come from the API.
export function publicPage(path, hash = '') {
  const directory = directoryPage(path);
  if (directory) return directory;
  if (path.startsWith('/account')) return accountPage({}, hash || (path === '/account/signup' ? 'signup' : 'login'));
  if (path.startsWith('/policy/')) return policy(path.split('/')[2]);
  if (path === '/projects/tidalis-rp') return projectPage({});
  if (path === '/orders') return orderPage({}, null);
  if (path === '/admin') return admin({}, null);
  if (path === '/market') return framed(path, '<div class="cards">' + Object.entries(items).map(([key, item]) =>
    `<a class="card" href="/service/${key}"><div class="art"><img src="/assets/${key}.webp" alt=""></div><div class="cardbody"><h2>${item.name}</h2><p>${item.desc}</p></div></a>`).join('') + '</div>');
  if (path === '/register') return framed(path, '<section class="panel"><p>เข้าสู่ระบบเพื่อกรอกข้อมูลตัวละครและติดตามผลการสมัคร</p>' + btn('เข้าสู่ระบบ','/account/#login') + ' ' + btn('สมัครบัญชี','/account/signup','secondary') + '</section>');
  const item = path.startsWith('/service/') && items[path.split('/')[2]];
  if (item) return framed(path, '<section class="panel"><p>' + item.desc + '</p>' + btn('กลับไปดูบริการ','/market','secondary') + '</section>');
}
