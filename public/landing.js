import { setupHeroMotion } from './hero-motion.js';

export function setupLanding(root = document) {
  const controller = new AbortController();
  const {signal} = controller;
  const stopMotion = setupHeroMotion(root);
  const toggle = root.querySelector('.menu-toggle');
  const nav = root.querySelector('.mainnav');
  toggle.hidden = false;
  function menu(open) {
    nav.classList.toggle('expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'ปิดเมนู' : 'เปิดเมนู');
  }
  toggle.addEventListener('click', () => menu(toggle.getAttribute('aria-expanded') !== 'true'), {signal});
  nav.addEventListener('click', () => menu(false), {signal});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      menu(false);
      toggle.focus();
    }
  }, {signal});
  return () => { controller.abort(); stopMotion(); };
}
