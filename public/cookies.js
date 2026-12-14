const decisionCookie = 'tidalis_consent';
const preferenceCookie = 'tidalis_preferences';
const retention = 180 * 24 * 60 * 60;
const scenes = ['city-bridge','city-pier','city-cafe','city-aerial','city-promenade','city-park'];
const modes = ['playing','paused'];
let transientDecision = '';

function readCookie(name) {
  try {
    const prefix = name + '=';
    return document.cookie.split(/;\s*/).find(item => item.startsWith(prefix))?.slice(prefix.length) || '';
  } catch { return ''; }
}

function writeCookie(name, value, seconds = retention) {
  try {
    document.cookie = name + '=' + value + '; Path=/; SameSite=Lax; Max-Age=' + seconds +
      (location.protocol === 'https:' ? '; Secure' : '');
  } catch { /* The current page also supports browsers with cookies disabled. */ }
}

function decision() {
  const value = readCookie(decisionCookie);
  return ['v1.preferences','v1.essential'].includes(value) ? value : transientDecision;
}

export function heroPreferences() {
  if (decision() !== 'v1.preferences') return {};
  const [mode, scene] = readCookie(preferenceCookie).split('.');
  return {mode:modes.includes(mode) ? mode : '', scene:scenes.includes(scene) ? scene : ''};
}

export function rememberHero(changes) {
  if (decision() !== 'v1.preferences') return;
  const {mode, scene} = {...heroPreferences(), ...changes};
  writeCookie(preferenceCookie, (modes.includes(mode) ? mode : '') + '.' + (scenes.includes(scene) ? scene : ''));
}

export function setupCookies() {
  // Retire the earlier, unconditional tab-level motion preference.
  try { sessionStorage.removeItem('tidalis.hero.motion'); } catch {}
  const region = document.createElement('aside');
  region.className = 'cookie-bar';
  region.setAttribute('aria-labelledby', 'cookie-heading');
  region.innerHTML = `<div class="cookie-copy"><h2 id="cookie-heading">คุกกี้ของไทดาลิส</h2>
    <p>เราใช้คุกกี้เพื่อเข้าสู่ระบบ คุณเลือกได้ว่าจะให้จำฉากเมืองและการเล่นแอนิเมชันหรือไม่</p></div>
    <div class="cookie-actions"><button type="button" data-cookie-settings>ตั้งค่า</button>
    <button type="button" class="cookie-choice" data-consent="essential">เฉพาะที่จำเป็น</button>
    <button type="button" class="cookie-choice" data-consent="preferences">อนุญาตให้จดจำ</button></div>`;
  const dialog = document.createElement('dialog');
  dialog.className = 'cookie-dialog';
  dialog.setAttribute('aria-labelledby', 'cookie-title');
  dialog.innerHTML = `<div class="cookie-dialog-head"><h2 id="cookie-title">ตั้งค่าคุกกี้</h2>
    <button type="button" data-cookie-close aria-label="ปิดการตั้งค่าคุกกี้">×</button></div>
    <p>เลือกว่าเว็บไซต์จะจดจำอะไรบนเบราว์เซอร์นี้ คุณเปลี่ยนใจได้ที่ท้ายทุกหน้า</p>
    <section><h3>คุกกี้ที่จำเป็น</h3><p>ใช้จำการเข้าสู่ระบบได้สูงสุด 14 วัน คุกกี้สำหรับแอดมินที่เข้าผ่าน Supabase มีอายุสูงสุด 1 ชั่วโมง และคุกกี้ตรวจสอบการเข้าสู่ระบบผ่าน Google หรือ Discord มีอายุ 10 นาที เราเก็บตัวเลือกคุกกี้ของคุณไว้ 180 วัน</p></section>
    <section><label><input type="checkbox" name="rememberHero"><strong>จดจำฉากเมืองและแอนิเมชัน</strong></label><p>เก็บฉากและการตั้งค่าเล่นหรือหยุดที่คุณเลือกไว้สูงสุด 180 วัน เมื่อปิดตัวเลือกนี้ เว็บไซต์จะลบคุกกี้จดจำการแสดงผล</p></section>
    <div class="cookie-dialog-foot"><a href="/policy/privacy">นโยบายความเป็นส่วนตัว</a>
    <button type="button" data-cookie-save>บันทึกตัวเลือก</button></div>`;
  document.body.append(region, dialog);
  const check = dialog.querySelector('input');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let previousFocus;
  function sync() {
    region.hidden = !!decision();
    const mode = heroPreferences().mode;
    document.documentElement.dataset.motion = media.matches ? 'paused' : mode || 'playing';
    if (!dialog.open) check.checked = decision() === 'v1.preferences';
  }
  function save(value) {
    const chosen = 'v1.' + value;
    writeCookie(decisionCookie, chosen);
    transientDecision = readCookie(decisionCookie) === chosen ? '' : chosen;
    if (value === 'essential') writeCookie(preferenceCookie, '', 0);
    if (dialog.open) dialog.close();
    const focusWasInBanner = region.contains(document.activeElement);
    sync();
    window.dispatchEvent(new Event('tidalis-consent'));
    if (focusWasInBanner) document.querySelector('main')?.focus({preventScroll:true});
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-cookie-settings]');
    if (!trigger) return;
    previousFocus = trigger;
    check.checked = decision() === 'v1.preferences';
    dialog.showModal();
  });
  region.addEventListener('click', event => {
    const button = event.target.closest('[data-consent]');
    if (button) save(button.dataset.consent);
  });
  dialog.querySelector('[data-cookie-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-cookie-save]').addEventListener('click', () => save(check.checked ? 'preferences' : 'essential'));
  dialog.addEventListener('close', () => {
    if (previousFocus?.isConnected && previousFocus.getClientRects().length) previousFocus.focus({preventScroll:true});
  });
  // A restored page and another open tab must see the user's latest consent.
  function refresh() {
    sync();
    window.dispatchEvent(new Event('tidalis-preferences-refresh'));
  }
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  if (!document.querySelector('#home.cover')) media.addEventListener('change', sync);
  sync();
}
