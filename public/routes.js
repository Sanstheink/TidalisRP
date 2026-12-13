export const adminPages = {
  overview: 'ภาพรวม', applications: 'ใบสมัครผู้เล่น', orders: 'ออเดอร์และสลิป',
  refunds: 'คำร้องคืนเงิน', season: 'ซีซันและคิวพิเศษ', catalog: 'บริการและราคา',
  policies: 'ข้อกำหนดและความเป็นส่วนตัว', site: 'จัดการหน้าแรก', jobs: 'อีเมลและงาน Discord'
};
export const adminPath = key => '/admin/' + key;
export const adminRoutes = new Map(Object.keys(adminPages).map(key => [adminPath(key), key]));
export const catalogRoutes = new Map([
  ['/market/catalog', 'all'], ['/market/catalog/access', 'access'],
  ['/market/catalog/skin', 'skin'], ['/market/catalog/partner', 'partner']
]);
export const guidePath = '/projects/tidalis-rp/guide';
export const tokenPages = {verify:'/verify-email', reset:'/reset-password'};

export function legacyDestination(path, fragment) {
  if (path === '/admin') return adminPath(Object.hasOwn(adminPages, fragment) ? fragment : 'overview');
  if (path === '/market' && fragment === 'catalog') return '/market/catalog';
  if (path === '/projects/tidalis-rp' && fragment === 'guide') return guidePath;
  if (path !== '/account' && path !== '/account/signup') return '';
  const [action, value = ''] = fragment.split('=');
  if (Object.hasOwn(tokenPages, action)) return tokenPages[action] + '#token=' + value;
  if (action === 'error') return '/login#' + fragment;
  const accounts = {signup:'/signup',singup:'/signup',profile:'/profile',forgot:'/forgot-password'};
  if (path === '/account/signup') return '/signup';
  return Object.hasOwn(accounts, action) ? accounts[action] : '/login';
}

export function loginDestination(mode, requested) {
  if (mode === 'admin-login') return adminRoutes.has(requested) ? requested : adminPath('overview');
  if (mode === 'login' && (catalogRoutes.has(requested) ||
    ['/profile','/market','/orders','/service/pass','/service/skin','/service/special','/service/partner'].includes(requested))) return requested;
  return '/register';
}
