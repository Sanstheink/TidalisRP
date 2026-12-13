const columns = [
  ['ไทดาลิส', [['เกี่ยวกับเรา', '/about'], ['สมาชิกของเรา', '/members'], ['สำหรับแอดมิน', '/admin/login'], ['ข่าวสาร', '/news']]],
  ['โปรเจกต์', [['Tidalis RP', '/projects/tidalis-rp'], ['สมัครเข้าโปรเจกต์', '/register'], ['บริการผู้เล่น', '/market']]],
  ['บัญชีผู้เล่น', [['เข้าสู่ระบบ', '/login'], ['โปรไฟล์ของฉัน', '/profile'], ['สมัครสมาชิก', '/signup'], ['ออเดอร์ของฉัน', '/orders']]],
  ['นโยบาย', [['ข้อกำหนดการให้บริการ', '/policy/terms'], ['ความเป็นส่วนตัว', '/policy/privacy']]]
];

export function groupFooter(user) {
  const navigation = columns.map(([title, links]) => `<div class="td-foot-column"><h2>${title}</h2><ul>${links.filter(([,url]) => user ? !['/signup','/login'].includes(url) : !['/market','/orders','/profile'].includes(url)).map(([name, url]) => `<li><a href="${url}">${name}</a></li>`).join('')}</ul></div>`).join('');
  return `<div class="td-panorama"><img src="/assets/city-promenade.webp" alt="" loading="lazy" width="2048" height="921"><span aria-hidden="true">TIDALIS</span></div>
    <div class="td-paper"><div class="td-foot-frame">
      <div class="td-foot-main"><div class="td-foot-brand"><a href="/" aria-label="Tidalis Group หน้าแรก"><img src="/assets/tidalis-tp.svg" alt="" loading="lazy" width="40" height="40"><span>TIDALIS GROUP</span></a><p>คณะบุคคลไทดาลิส<br>กลุ่มผู้สร้างโปรเจกต์ Minecraft Roleplay</p></div>
        <nav class="td-foot-nav" aria-label="เมนูส่วนท้าย">${navigation}</nav>
      </div>
      <div class="td-credit"><span>© Tidalis Group</span><button type="button" data-cookie-settings>ตั้งค่าคุกกี้</button><span>โปรเจกต์ชุมชนอิสระ ไม่มีความเกี่ยวข้องกับ Mojang หรือ Microsoft</span></div>
    </div></div>`;
}
