import { esc, btn, statuses } from './ui.js';

export function projectPage(state) {
  const { season } = state;
  const action = state.user && state.application ? 'ดูสถานะใบสมัคร' : 'สมัครเข้าโปรเจกต์';
  return `<div class="wrap project-page">
    <a href="/projects" class="crumb">กลับไปยังโปรเจกต์ของไทดาลิส</a>
    <section class="hero project-scene">
      <img class="scene" src="/assets/city-pier.webp" alt="ชายหาดและชิงช้าสวรรค์บนท่าเรือในโลกของ Tidalis RP">
      <div class="hero-copy"><div class="eyebrow">TIDALIS GROUP · MINECRAFT ROLEPLAY</div>
        <h1>Tidalis <span>RP</span></h1>
        <p>รับบทเป็นตัวละครของคุณเอง และร่วมสร้างเรื่องราวกับผู้เล่นคนอื่น ตลอดซีซันของไทดาลิส</p>
        <div class="actions">${btn(action, '/register')}${state.user ? btn('บริการสำหรับผู้เล่น','/market','secondary') : ''}</div>
      </div>
    </section>
    <div class="layout">
      <section class="panel"><h2>คู่มือผู้เล่น</h2><a class="textlink" href="/projects/tidalis-rp/guide">เตรียมตัวก่อนส่งใบสมัคร</a>
      </section>
      <section class="panel"><div class="category">SEASON</div><h2>${esc(season?.name || 'ซีซันของโปรเจกต์')}</h2>
        ${season ? statuses(season.status) : ''}<p class="project-note">เปิดรับผู้เล่นก่อนเริ่มซีซัน ทีมงานจะแจ้งวันจบตามการดำเนินเรื่อง</p>
        <a href="/policy/terms" class="textlink">อ่านข้อกำหนดก่อนสมัคร</a>
      </section>
    </div>
    ${state.user ? `<section class="panel project-services"><div><h2>บริการสำหรับสมาชิก</h2><p>นำเข้าสกิน เลือกออปชัน จองคิวแอดออนพิเศษ หรือส่งบรีฟให้ร้านพาร์ทเนอร์</p></div>${btn('ไปที่ร้านของโปรเจกต์','/market','secondary')}</section>` : ''}
  </div>`;
}

export function projectGuide() {
  return `<div class="page wrap narrow"><a class="crumb" href="/projects/tidalis-rp">กลับหน้าโปรเจกต์</a><h1 class="page-title">คู่มือผู้เล่น</h1><section class="panel"><h2>เตรียมตัวก่อนส่งใบสมัคร</h2><ol class="guide-list"><li>สร้างบัญชีด้วย Google, Discord หรืออีเมล แล้วกรอกชื่อ IC ชื่อนอกบท อายุจริง และชื่อ Discord</li>
        <li>ส่งใบสมัครของซีซันและรอผลทางอีเมล หากผ่านการคัดเลือกจึงชำระค่าเข้า</li>
        <li>หลังแอดมินตรวจยอดแล้ว ผู้เล่นที่เชื่อม Discord จะได้รับยศชำระค่าเซิร์ฟหรือยศชำระค่านำเข้าสกินตามรายการที่ซื้อ</li></ol></section></div>`;
}
