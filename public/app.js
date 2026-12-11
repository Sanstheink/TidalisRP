import { directoryPage, publicPage, accountModes, memberPage, waitsForSession, sessionScreen } from './pages.js';
import { esc, baht, home, catalog, shell, policy, btn } from './ui.js';
import { accountPage, staffLogin, register, service, orderPage } from './player.js';
import { projectPage } from './project.js';
const main = document.querySelector('#main'),
  dialog = document.querySelector('#viewer');
let S,
  epoch = 0,
  timer;
function toast(t) {
  const node = document.querySelector('#toast');
  node.textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => node.textContent = '', 5000);
}
async function api(action, data, view = '') {
  const resp = await fetch('/api/store?action=' + encodeURIComponent(action) + (view ? '&view=' + encodeURIComponent(view) : ''), data === undefined ? {
    cache: 'no-store'
  } : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });
  const obj = await resp.json();
  if (!resp.ok) throw Object.assign(Error(obj.error || 'ทำรายการไม่สำเร็จ'), {status:resp.status});
  return obj;
}
function go(url) {
  const target = new URL(url, location.origin);
  if (target.pathname !== location.pathname) {
    location.assign(target.href);
    return;
  }
  history.pushState({}, '', target.href);
  render(true);
}
async function render(top = false) {
  const current = ++epoch;
  let path = location.pathname.replace(/\/$/, '');
  let hash = location.hash.slice(1);
  if (path === '/account' || path === '/account/signup') {
    const old = {login:'/login',signin:'/login',singin:'/login',signup:'/signup',singup:'/signup',profile:'/profile',forgot:'/forgot-password'};
    const target = path === '/account/signup' ? '/signup' : (Object.hasOwn(old, hash) ? old[hash] : (!hash ? '/login' : ''));
    if (target) {history.replaceState({}, '', target); path = target; hash = '';}
  }
  hash ||= accountModes[path] || '';
  const isAccount = Boolean(accountModes[path]) || path === '/account';
  try {
    const groupView = ['/projects', '/news', '/members', '/projects/tidalis-rp'].includes(path);
    const action = isAccount ? 'session' : path.startsWith('/policy/') ? 'policies' : 'state';
    const state = path === '/admin'
      ? await api('admin', {tab:hash || 'overview'})
      : await api(action, undefined, groupView ? 'group' : '');
    if (current !== epoch) return;
    S = state;
    if (path === '/admin/login' && S.user?.admin) {
      location.replace('/admin');
      return;
    }
    if (memberPage(path) && !S.user) {
      history.replaceState({}, '', '/login');
      path = '/login';
      hash = 'login';
    }
    shell(S);
    let html;
    if (['/projects', '/news', '/members'].includes(path)) html = directoryPage(path, S);
    else if (path === '/projects/tidalis-rp') html = projectPage(S);
    else if (path === '/market') html = home(S);else if (accountModes[path] || path === '/account') {
      html = path === '/admin/login' ? staffLogin(S.user) : accountPage(S, hash);
      if (hash.startsWith('error=')) toast(decodeURIComponent(hash.slice(6)));
    } else if (path === '/register') html = register(S);else if (path.startsWith('/policy/')) html = policy(path.split('/')[2], S.documents.find(doc => doc.id === path.split('/')[2]));else if (path.startsWith('/service/')) html = service(S, path.split('/')[2]);else if (path === '/orders') html = orderPage(S, S.user ? await api('orders', {}) : null);else if (path === '/admin') html = (await import('./admin.js')).admin(state, hash);else html = '<div class="wrap page">ไม่พบหน้าเว็บ ' + btn('กลับหน้าร้าน', '/market') + '</div>';
    if (current !== epoch) return;
    // Keep an already displayed sign-in form intact while the session check completes.
    const authForm = main.querySelector('[data-form="login"], [data-form="signup"]');
    const keepForm = Boolean(accountModes[path] || path === '/account') && !S.user && authForm &&
      (hash === 'signup' || hash === 'singup' ? authForm.dataset.form === 'signup' : (!hash || hash === 'login') && authForm.dataset.form === 'login');
    if (!keepForm) main.innerHTML = html;
    document.title = path === '/market' ? 'บริการผู้เล่น · Tidalis RP' : (main.querySelector('h1')?.textContent || 'หน้าร้าน') + ' · Tidalis Group';
    if (path === '/market' && hash === 'catalog') document.querySelector('#catalog').scrollIntoView();
    else if(path === '/projects/tidalis-rp' && hash === 'guide') document.querySelector('#guide').scrollIntoView();
    else if (top) window.scrollTo({
      top: 0,
      behavior: 'instant'
    });
  } catch (e) {
    if (current !== epoch) return;
    if (path === '/admin' && [401,403].includes(e.status)) {
      location.replace('/admin/login');
      return;
    }
    S = undefined;
    shell(S);
    main.innerHTML = waitsForSession(path) ? sessionScreen(e.message) : (publicPage(path, hash) || '') + '<div class="wrap page"><p class="alert">' + esc(e.message) + '</p><button class="btn secondary" data-reload>โหลดอีกครั้ง</button></div>';
  }
}
async function slipData(file) {
  if (!file || !['image/jpeg', 'image/png'].includes(file.type) || file.size > 10000000) throw Error('เลือกรูป JPG หรือ PNG ขนาดไม่เกิน 10 MB');
  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > 40000000) {
    bitmap.close();
    throw Error('รูปภาพมีขนาดใหญ่เกินไป');
  }
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', .78);
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const button = e.submitter || f.querySelector('[type=submit]');
  if (button.disabled) return;
  const action = f.dataset.form,
    error = f.querySelector('.err');
  error.textContent = '';
  button.disabled = true;
  try {
    const fd = new FormData(f),
      b = Object.fromEntries(fd);
    if (f.dataset.id) b.id = f.dataset.id;
    if (['signup', 'reset'].includes(action) && b.password !== b.confirm) throw Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    if (action === 'signup') b.accepted = f.elements.accepted.checked;
    if (action === 'order') {
      b.product = f.dataset.id;
      b.options = fd.getAll('option');
      b.nonce = f.dataset.nonce;
    }
    if (action === 'option') b.enabled = fd.has('enabled');
    if (action === 'proof') {
      if (!b.method) throw Error('เลือกช่องทางรับเงิน');
      b.slip = await slipData(b.slip);
    }
    if (['reset', 'verify'].includes(action)) b.token = f.dataset.token;
    const result = await api(action, b);
    if (['homepage-save','community-save','season'].includes(action) && 'BroadcastChannel' in window) {
      const channel = new BroadcastChannel('tidalis-homepage');
      channel.postMessage('published');
      channel.close();
    }
    if (['homepage-save','community-save','policy-save'].includes(action)) {
      f.elements.revision.value = result.revision;
      toast(action === 'policy-save' ? 'เผยแพร่เอกสารแล้ว' : 'บันทึกขึ้นหน้าแรกแล้ว');
      return;
    }
    if (action === 'forgot') {
      f.innerHTML = '<p class="alert">หากมีบัญชีกับอีเมลนี้ ระบบจะส่งลิงก์ตั้งรหัสผ่านให้</p>';
      return;
    }
    if (action === 'admin-login') return go('/admin');
    if (action === 'profile' && location.pathname === '/profile') {
      await render();
      toast('บันทึกโปรไฟล์แล้ว');
      return;
    }
    if (['signup', 'login', 'profile', 'verify'].includes(action)) {
      toast(action === 'verify' ? 'ยืนยันอีเมลแล้ว' : 'บันทึกเรียบร้อย');
      return go('/register');
    }
    if (action === 'reset') {
      toast('ตั้งรหัสผ่านแล้ว');
      return go('/login');
    }
    if (action === 'order') {
      toast('รับรายการแล้ว');
      return go('/orders');
    }
    await render();
    toast('บันทึกรายการแล้ว');
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('a,button');
  if (!t) return;
  if (t.matches('.skip')) {
    e.preventDefault();
    main.focus();
    return;
  }
  if (t.matches('a') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !t.target && t.origin === location.origin && t.pathname !== '/') {
    e.preventDefault();
    go(t.pathname + t.search + t.hash);
    return;
  }
  if (t.matches('[data-menu]')) {
    const nav = document.querySelector('.nav');
    nav.classList.toggle('open');
    t.setAttribute('aria-expanded', nav.classList.contains('open'));
    return;
  }
  if (t.dataset.filter) {
    document.querySelector('#catalog-body').innerHTML = catalog(S, t.dataset.filter);
    document.querySelector('[data-filter="' + t.dataset.filter + '"]').focus({
      preventScroll: true
    });
    return;
  }
  if (t.classList.contains('close-dialog')) {
    dialog.close();
    return;
  }
  try {
    if (t.dataset.oauth) {
      const consent = document.querySelector('#accepted');
      if (t.dataset.mode === 'signup' && !consent?.checked) {
        consent?.reportValidity();
        return;
      }
      const feedback = t.closest('form')?.querySelector('.err');
      const buttons = [...(t.parentElement?.querySelectorAll('[data-oauth]') || [])];
      for (const button of buttons) button.disabled = true;
      if (feedback) feedback.textContent = '';
      try {
        const d = await api('oauth', {
          provider: t.dataset.oauth,
          mode: t.dataset.mode,
          accepted: !!consent?.checked
        });
        location.assign(d.url);
      } catch (error) {
        if (feedback) feedback.textContent = error.message;
        else toast(error.message);
      } finally {
        for (const button of buttons) button.disabled = false;
      }
    } else if (t.hasAttribute('data-logout')) {
      await api('logout', {});
      go('/');
    } else if (t.hasAttribute('data-resend')) {
      await api('resend', {});
      toast('รับคำขอส่งอีเมลแล้ว');
    } else if (t.hasAttribute('data-reload')) render();else if (t.dataset.slip) {
      const d = await api('slip', {
        id: t.dataset.slip
      });
      const img = new Image();
      img.alt = 'สลิปที่ผู้เล่นส่ง';
      img.src = d.image;
      document.querySelector('#dialog-body').replaceChildren(img);
      dialog.showModal();
    }
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-price]')) {
    const f = t.form,
      out = f.querySelector('[data-total]');
    out.textContent = baht(Number(out.dataset.base) + [...f.querySelectorAll('[data-price]:checked')].reduce((n, x) => n + Number(x.dataset.price), 0));
  }
  if (t.matches('[data-qr-select]')) {
    const image = t.form.querySelector('.qr');
    const src = t.selectedOptions[0]?.dataset.url;
    image.classList.toggle('hidden', !src);
    if (src) image.src = src;else image.removeAttribute('src');
  }
});
window.addEventListener('popstate', () => render(true));
render();
