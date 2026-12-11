import { items, esc, btn, baht, input, txt, form, submit, box, back, statuses, label } from './ui.js';
import { chat } from './player.js';
const jobLabels = {mail:'ส่งอีเมล', 'payment-role':'มอบยศชำระเงิน', character:'ส่งใบสมัครตัวละคร'};
const attr = id => `data-id="${esc(id)}"`;
const choose = (name, values) => `<label>เลือกการดำเนินการ<select name="${name}">${values.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
export function admin(D, tab = 'overview') {
  const apps = D.applications.map(a => `<div class="item"><div class="row"><b>${esc(a.ic)} · ${esc(a.oc)}</b>${statuses(a.status)}</div><p class="compact muted">ซีซัน ${a.season} · อายุ ${a.age} · ${esc(a.email)} · Discord ${esc(a.discord_name)}</p>${a.character_details ? '<p>' + esc(a.character_details) + '</p>' : ''}${a.status === 'pending' && a.season === D.season.id && D.season.status === 'open' ? form('application-review', choose('status', [['approved', 'ผ่านการสมัคร'], ['rejected', 'ไม่ผ่าน']]) + txt('หมายเหตุแจ้งผล', 'note', '', '') + submit('บันทึกผลและแจ้งอีเมล'), attr(a.id)) : ''}</div>`).join('');
  const orders = D.orders.map(o => {
    const file = o.file_url ? `<a class="textlink" href="${esc(o.file_url)}" target="_blank" rel="noopener noreferrer">เปิดลิงก์ไฟล์จากผู้เล่น</a>` : '';
    const review = ['review', 'requested', 'paid'].includes(o.status) ? form('review', choose('decision', o.status === 'review' ? [['approve', 'ยืนยันเงินเข้าร้านแล้ว'], ['reject', 'ปฏิเสธหลักฐาน']] : o.status === 'paid' ? [['deliver', 'ส่งมอบงานแล้ว']] : [['reject', 'ปฏิเสธคำขอ']]) + txt('หมายเหตุ (จำเป็นเมื่อปฏิเสธ)', 'note', '', '') + submit('บันทึกการตรวจ'), attr(o.id)) : '';
    return `<div class="item"><div class="row"><b>${items[o.product].name} · ${baht(o.total)}</b>${statuses(o.status)}</div><p class="compact muted">#${o.id.slice(0, 8)} · ${esc(o.username || o.uid)} · ${esc(o.reference)} · ${esc(o.method)}</p><p>${esc(JSON.parse(o.selection).map(x => x.label).join(', '))} ${esc(o.request)}</p>${file}${o.status === 'review' ? `<button class="btn secondary" data-slip="${o.id}">ดูภาพสลิป</button>` : ''}${o.status === 'requested' ? form('quote', input('ราคาที่ประเมิน (บาท)', 'total', 'number', o.total, 'required min="0" max="100000"') + txt('รายละเอียดที่จะส่งมอบ', 'note', '', '') + submit('ยืนยันคิวและส่งใบเสนอราคา'), attr(o.id)) : ''}${review}</div>`;
  }).join('');
  const cases = D.refunds.map(c => chat(c, D.messages, true) + (c.status === 'open' ? form('refund-close', input('ยอดคืนตามที่ตกลง (บาท)', 'amount', 'number', 0, 'required min="0"') + txt('ผลที่ตกลงกับลูกค้า', 'note') + submit('บันทึกยอดและปิดคำร้อง'), attr(c.id)) : '')).join('');
  const catalog = D.catalog.map(c => form('catalog-edit', `<b>${items[c.id].name}</b>${input('ราคาฐาน (บาท)', 'price', 'number', c.price, 'required min="0" max="100000"')}${txt('รายละเอียดที่ลูกค้าเห็น', 'details', c.details, '')}${submit('บันทึกบริการ')}`, attr(c.id))).join('<hr>');
  const option = o => form('option', input('ชื่อออปชัน', 'label', 'text', o.label) + input('ราคาเพิ่ม (บาท)', 'price', 'number', o.price, 'required min="0" max="100000"') + `<label class="check"><input type="checkbox" name="enabled" ${o.enabled ? 'checked' : ''}> เปิดใช้งาน</label>` + submit(o.id ? 'บันทึกออปชัน' : 'เพิ่มออปชัน'), attr(o.id || ''));
  const next = {
    draft: [['open', 'เปิดรับสมัคร']],
    open: [['playing', 'เริ่มซีซันและปิดรับสมัคร'], ['closed', 'ปิดซีซัน']],
    playing: [['closed', 'ปิดซีซัน']],
    closed: [['new', 'สร้างซีซันใหม่']]
  }[D.season.status];
  const tabs = {
    overview: 'ภาพรวม', applications: 'ใบสมัครผู้เล่น', orders: 'ออเดอร์และสลิป',
    refunds: 'คำร้องคืนเงิน', season: 'ซีซันและคิวพิเศษ', catalog: 'บริการและราคา',
    policies: 'ข้อกำหนดและความเป็นส่วนตัว', site: 'จัดการหน้าแรก', jobs: 'อีเมลและงาน Discord'
  };
  if (!Object.hasOwn(tabs, tab)) tab = 'overview';
  const href = key => '/admin#' + key;
  const empty = '<p class="office-empty">ยังไม่มีรายการ</p>';
  const published = new Map(D.community.map(x => [x.key,x]));
  const editor = (key, caption) => {
    const entry = published.get(key);
    const title = key === 'notice' ? input('หัวข้อประกาศ', 'title', 'text', entry?.title, 'maxlength="100"') : '';
    return form('community-save', '<h3>' + caption + '</h3>' + title +
      txt(key === 'notice' ? 'ข้อความบนหน้าแรก' : 'รายชื่อที่เผยแพร่ (หนึ่งชื่อต่อบรรทัด)', 'body', entry?.body, '') +
      '<input type="hidden" name="revision" value="' + (entry?.revision || 0) + '">' + submit('บันทึกขึ้นหน้าแรก'), attr(key));
  };
  const slots = [1, 2].map(n => {
    const slot = D.slots.find(s => s.slot === n);
    return '<li><b>คิว ' + n + '</b><span>' + (slot ? esc(slot.username) + ' · ' + esc(label(slot.status)) : 'ว่าง') + '</span></li>';
  }).join('');
  const seasonPanel = '<section class="office-card"><h3>' + esc(D.season.name) + ' · ' + esc(label(D.season.status)) + '</h3><p>คิวแอดออนพิเศษประจำซีซัน</p><ul class="office-slots">' + slots + '</ul></section>';
  const metric = (count, title, key) => '<a class="office-metric" href="' + href(key) + '"><b>' + count + '</b><span>' + title + '</span></a>';
  let body;
  switch (tab) {
    case 'overview':
      body = '<div class="office-metrics">' + metric(D.workload.applications, 'ใบสมัครรอตรวจ', 'applications') +
        metric(D.workload.payments,'สลิปรอตรวจ','orders') + metric(D.workload.refunds,'คำร้องคืนเงินที่เปิดอยู่','refunds') + '</div>' + seasonPanel;
      break;
    case 'applications': body = apps; break;
    case 'orders': body = orders; break;
    case 'refunds': body = cases; break;
    case 'season': body = seasonPanel + form('season', choose('status', next) + (D.season.status === 'closed' ? input('ชื่อซีซันใหม่', 'name') : '') + '<input type="hidden" name="seasonId" value="' + D.season.id + '">' + submit('เปลี่ยนสถานะซีซัน')); break;
    case 'catalog': body = catalog + '<hr><h3>ออปชันสกิน</h3>' + D.options.map(option).join('<hr>') + '<hr>' + option({price:0,enabled:true}); break;
    case 'policies': body = D.policies.map(doc => form('policy-save',
      '<label>' + (doc.id === 'terms' ? 'ข้อกำหนดการให้บริการ' : 'นโยบายความเป็นส่วนตัว') +
      '<textarea rows="12" name="body" maxlength="50000" required>' + esc(doc.body) + '</textarea></label>' +
      '<input type="hidden" name="revision" value="' + doc.revision + '">' + submit('เผยแพร่เอกสาร'), attr(doc.id))).join('<hr>'); break;
    case 'site':
      body = '<p><a class="textlink" href="/" target="_blank" rel="noopener">เปิดหน้าแรกเพื่อตรวจผล</a></p>' +
        D.sections.map(section => form('homepage-save',
          '<h3>' + (section.id === 'hero' ? 'แนะนำกลุ่ม' : 'โปรเจกต์บนหน้าแรก') + '</h3>' +
          input('หัวข้อ', 'title', 'text', section.title, 'required maxlength="100"') + txt('ข้อความ', 'body', section.body) +
          '<input type="hidden" name="revision" value="' + section.revision + '">' + submit('เผยแพร่หน้าแรก'), attr(section.id))).join('<hr>') +
        '<hr><p>ล้างประกาศหรือรายชื่อแล้วบันทึกเพื่อถอนการเผยแพร่</p>' +
        [['notice','ประกาศจากทีม'],['founders','ผู้สร้าง'],['staff','ทีมงาน'],['admins','แอดมิน']].map(([key,caption]) => editor(key,caption)).join('<hr>');
      break;
    case 'jobs': body = (D.pending.map(j => esc(jobLabels[j.type] || j.type) + ' · ' + esc(label(j.status))).join('<br>') || '<p>ไม่มีงานค้างส่ง</p>') + form('retry', submit('ลองส่งงานที่ค้างอีกครั้ง')); break;
  }
  const navigation = Object.entries(tabs).map(([key, title]) =>
    '<a href="' + href(key) + '"' + (tab === key ? ' aria-current="page"' : '') + '>' + title + '</a>').join('');
  return '<div class="office"><div class="wrap office-wrap"><div class="office-heading"><div><p>Tidalis Group</p><h1>หลังบ้านไทดาลิส</h1></div><a href="/">กลับหน้าเว็บ</a></div><div class="office-layout"><nav aria-label="เมนูหลังบ้าน" class="office-nav">' + navigation + '</nav><section class="office-main"><h2>' + tabs[tab] + '</h2>' + (body || empty) + '</section></div></div></div>';
}
