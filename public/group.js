import { renderCommunity } from './members.js';
import { groupFooter } from './group-footer.js';
import { setupLanding } from './landing.js';

document.querySelector('#group-footer').innerHTML = groupFooter();
setupLanding();

async function showSeason() {
  const response = await fetch('/api/store?action=state&view=group', {cache:'no-store'});
  if (!response.ok) return;
  const data = await response.json();
  renderCommunity(data.community || []);
  document.querySelector('#staff-entry').hidden = !data.user?.admin;
  if (data.user) {
    document.querySelector('#group-footer').innerHTML = groupFooter(data.user);
  } else {
    const account = document.querySelector('#group-account');
    account.href = '/login';
    account.querySelector('span').textContent = 'เข้าสู่ระบบ';
    document.querySelector('#group-signup').hidden = false;
  }
  if (!data.season || data.preview) return;
  const texts = {
    draft:'ทีมงานกำลังเตรียมเปิดซีซัน ติดตามรอบรับสมัครได้จากหน้านี้',
    open:'เปิดรับใบสมัครก่อนเริ่มซีซัน เมื่อทีมงานตรวจแล้วผู้สมัครจะได้รับผลทางอีเมล',
    playing:'เริ่มซีซันแล้วและปิดรับผู้เล่นใหม่ สมาชิกเดิมยังเข้าดูออเดอร์และบริการของโปรเจกต์ได้',
    closed:'ซีซันนี้สิ้นสุดแล้ว ติดตามการเปิดรับสมัครรอบใหม่ได้ที่นี่'
  };
  document.querySelector('#news-heading').textContent = 'Tidalis RP · ' + data.season.name;
  document.querySelector('#season-note').textContent = texts[data.season.status] || 'ตรวจสถานะที่หน้าใบสมัคร';
}
showSeason().catch(() => {});
