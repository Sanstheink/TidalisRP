import { items, esc, btn, policy } from './ui.js';
import { accountPage } from './player.js';
import {adminPages, adminPath, adminRoutes, catalogRoutes, guidePath} from './routes.js';
import { projectGuide, projectPage } from './project.js';

const titles = {
  '/about':'เกี่ยวกับไทดาลิส', '/projects': 'โปรเจกต์ของไทดาลิส', '/news': 'ข่าวจากทีม', '/members': 'คนของไทดาลิส',
  '/projects/tidalis-rp': 'Tidalis RP', '/account': 'บัญชีผู้เล่น', '/login':'เข้าสู่ระบบ', '/profile':'บัญชีของฉัน', '/forgot-password':'ลืมรหัสผ่าน', '/signup': 'สมัครบัญชีผู้เล่น',
  '/register': 'สมัครเข้าโปรเจกต์', '/market': 'บริการผู้เล่น', '/orders': 'ออเดอร์ของฉัน',
  '/admin/login': 'เข้าสู่ระบบแอดมิน', '/admin': 'หลังบ้านแอดมิน', '/policy/terms': 'ข้อกำหนดการให้บริการ', '/policy/privacy': 'นโยบายความเป็นส่วนตัว',
  [guidePath]: 'คู่มือผู้เล่น', '/verify-email':'ยืนยันอีเมล', '/reset-password':'ตั้งรหัสผ่านใหม่',
  ...Object.fromEntries(Object.entries(adminPages).map(([key,title]) => [adminPath(key),title + ' · หลังบ้าน'])),
  ...Object.fromEntries([...catalogRoutes].map(([path,category]) => [path, {all:'บริการทั้งหมด',access:'ค่าเข้าเล่น',skin:'สกินและแอดออน',partner:'พาร์ทเนอร์'}[category]])),
  ...Object.fromEntries(Object.entries(items).map(([key, item]) => ['/service/' + key, item.name]))
};
export { titles };

export const accountModes = {'/verify-email':'verify','/reset-password':'reset','/admin/login':'admin-login','/login':'login','/signup':'signup','/profile':'profile','/forgot-password':'forgot'};
export const memberPage = path => catalogRoutes.has(path) || path === '/profile' || path === '/market' || path === '/orders' || path.startsWith('/service/');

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
  if (path === '/about') {
    const intro = state?.sections?.find(section => section.id === 'hero');
    return framed(path, `<article class="panel directory-feature"><img src="/assets/city-bridge.webp" alt="สะพานเข้าเมืองในโลกของ Tidalis"><div><h2>${esc(intro?.title || 'Tidalis Group')}</h2>${intro?.body ? '<p>' + esc(intro.body) + '</p>' : ''}<div class="actions">${btn('ดูโปรเจกต์','/projects')}${btn('รู้จักทีมงาน','/members','secondary')}</div></div></article>`);
  }
  if (path === '/projects') return framed(path, `<article class="panel directory-feature"><a href="/projects/tidalis-rp"><img src="/assets/city-aerial.webp" alt="ภาพเมือง Tidalis RP จากมุมสูง"></a><div><h2>Tidalis RP</h2><p>สร้างตัวละครและใช้ชีวิตในเมือง Minecraft กับผู้เล่นคนอื่นในแต่ละซีซัน</p>${btn('ดูโปรเจกต์ Tidalis RP','/projects/tidalis-rp')}</div></article>`);
  if (path === '/members') return framed(path, '<div class="member-directory">' + roles.map(([key, title, description]) => {
    const names = (content.get(key)?.body || '').split('\n').filter(Boolean);
    return `<article class="panel"><img src="/assets/crew-${key}.webp" alt=""><h2>${title}</h2><p>${description}</p>${names.length ? '<ul>' + names.map(name => '<li>' + esc(name) + '</li>').join('') + '</ul>' : ''}</article>`;
  }).join('') + '</div>');
  if (path === '/news') {
    const notice = content.get('notice');
    const season = state?.season;
    const story = notice?.title ? `<article class="panel"><h2>${esc(notice.title)}</h2><p class="notice-text">${esc(notice.body)}</p></article>` : '';
    return framed(path, `<div class="stack">${story}<article class="panel"><h2>${esc(season?.name || 'การรับสมัคร Tidalis RP')}</h2><p>${esc(seasonNews[season?.status] || 'ติดตามรอบรับสมัครของโปรเจกต์และผลใบสมัครของคุณ')}</p>${btn('ดูสถานะการรับสมัคร','/register')}</article><article class="panel"><h2>เตรียมตัวก่อนเข้าเมือง</h2>${btn('อ่านคู่มือผู้เล่น','/projects/tidalis-rp/guide','secondary')}</article></div>`);
  }
}

export const waitsForSession = path => adminRoutes.has(path) || memberPage(path) || ['/verify-email','/reset-password','/account', '/admin', '/admin/login', '/register'].includes(path);
export function sessionScreen(error = '') {
  return `<section class="session-screen"><div class="session-mark${error ? '' : ' waiting'}"><img src="/assets/tidalis-tp.svg" width="54" height="54" alt="Tidalis Group"></div>
    ${error ? `<p role="alert">${esc(error)}</p><button class="btn secondary" data-reload>ลองอีกครั้ง</button>` : '<p role="status">กำลังโหลดบัญชีของคุณ…</p>'}</section>`;
}

// Initial HTML contains public information only. Live prices, slots and account data come from the API.
export function publicPage(path, hash = '') {
  if (waitsForSession(path)) return sessionScreen();
  const directory = directoryPage(path);
  if (directory) return directory;
  if (path === guidePath) return projectGuide();
  if (accountModes[path] || path === '/account') return accountPage({}, hash || accountModes[path] || 'login');
  if (path.startsWith('/policy/')) return policy(path.split('/')[2]);
  if (path === '/projects/tidalis-rp') return projectPage({});
}
