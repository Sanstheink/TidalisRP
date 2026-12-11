import { renderCommunity } from './members.js';
import { groupFooter } from './group-footer.js';
import { setupLanding } from './landing.js';

const select = selector => document.querySelector(selector);
const status = select('#homepage-status');
const retry = select('#homepage-retry');
const texts = {
  draft:'ทีมงานกำลังเตรียมเปิดซีซัน ยังไม่เปิดรับสมัคร',
  open:'เปิดรับใบสมัครก่อนเริ่มซีซัน ทีมงานจะแจ้งผลทางอีเมล',
  playing:'ซีซันเริ่มแล้ว ปิดรับผู้เล่นใหม่',
  closed:'ซีซันนี้สิ้นสุดแล้ว ติดตามการเปิดรับสมัครรอบใหม่ได้ที่นี่'
};
let request;

select('#group-footer').innerHTML = groupFooter();
setupLanding();

async function refresh() {
  request?.abort();
  const current = new AbortController();
  request = current;
  const timeout = setTimeout(() => current.abort(), 12000);
  retry.hidden = true;
  status.textContent = 'กำลังโหลดข้อมูลจากไทดาลิส…';
  try {
    const response = await fetch('/api/store?action=state&view=group', {cache:'no-store',signal:current.signal});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (current !== request) return;
    const sections = new Map(data.sections.map(section => [section.id,section]));
    const hero = sections.get('hero');
    const project = sections.get('project');
    if (!hero || !project || !Object.hasOwn(texts,data.season?.status)) throw Error();
    select('#hero-caption').textContent = hero.title;
    select('#hero-intro').textContent = hero.body;
    select('#project-title').textContent = project.title;
    select('#project-description').textContent = project.body;
    renderCommunity(data.community);
    select('#news-heading').textContent = project.title + ' · ' + data.season.name;
    select('#season-note').textContent = texts[data.season.status];
    select('#join-status').textContent = data.season.name + ' · ' + texts[data.season.status];
    select('#register .primary').textContent = data.season.status === 'open' ? 'สมัครเข้าเล่น' : 'ดูสถานะการสมัคร';
    select('#staff-entry').hidden = !data.user?.admin;
    select('#group-footer').innerHTML = groupFooter(data.user);
    const account = select('#group-account');
    account.href = data.user ? '/profile' : '/login';
    account.querySelector('span').textContent = data.user ? 'บัญชีของฉัน' : 'เข้าสู่ระบบ';
    select('#group-signup').hidden = !!data.user;
    status.textContent = '';
  } catch {
    if (request !== current) return;
    status.textContent = 'โหลดข้อมูลล่าสุดไม่ได้ กรุณาลองอีกครั้ง';
    retry.hidden = false;
  } finally {
    clearTimeout(timeout);
    if (request === current) request = undefined;
  }
}
retry.addEventListener('click', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
if ('BroadcastChannel' in window) {
  const events = new BroadcastChannel('tidalis-homepage');
  events.onmessage = () => refresh();
}
refresh();
