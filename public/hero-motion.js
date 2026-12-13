import { heroPreferences, rememberHero } from './cookies.js';

export function setupHeroMotion(root = document) {
  const main = root.querySelector('#content');
  const hero = main.querySelector('.cover');
  const button = hero.querySelector('.motion-control');
  const replay = hero.querySelector('.replay-control');
  const skip = hero.querySelector('.skip-opening');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  const chooser = hero.querySelector('.scene-chooser');
  const sceneName = chooser.querySelector('#scene-name');
  const scenes = [
    ['city-bridge','สะพานเข้าเมือง'], ['city-pier','ท่าเรือ'], ['city-cafe','ย่านคาเฟ่'],
    ['city-aerial','เมืองจากมุมสูง'], ['city-promenade','ทางเดินริมน้ำ'], ['city-park','สวนสาธารณะ']
  ];
  let choice = heroPreferences().mode, index = 0, target = 0, ticket = 0, timer;
  async function showScene(next, save) {
    target = (next + scenes.length) % scenes.length;
    const requested = target;
    const [file, name] = scenes[requested];
    const update = ++ticket;
    const image = new Image();
    image.src = '/assets/' + file + '.webp';
    image.className = 'ocean scene-enter';
    image.alt = '';
    try { await image.decode(); } catch { if (update === ticket) target = index; return; }
    if (update !== ticket || signal.aborted) return;
    hero.querySelector('.ocean').replaceWith(image);
    index = requested;
    sceneName.textContent = name;
    chooser.querySelector('.scene-count').textContent = String(index + 1).padStart(2,'0') + ' / 06';
    if (save) rememberHero({scene:file});
  }
  function restoreScene() {
    const saved = scenes.findIndex(([file]) => file === heroPreferences().scene);
    if (saved !== -1 && saved !== target) showScene(saved, false);
  }
  function finish() {
    clearTimeout(timer);
    hero.classList.remove('is-opening');
    if (document.activeElement === skip) replay.focus({preventScroll:true});
    skip.hidden = true;
  }
  function openScene() {
    finish();
    if (media.matches || choice === 'paused') return;
    void hero.offsetWidth;
    hero.classList.add('is-opening');
    skip.hidden = false;
    timer = setTimeout(finish, 3400);
  }
  function sync() {
    const paused = media.matches || choice === 'paused';
    document.documentElement.dataset.motion = main.dataset.motion = hero.dataset.motion = paused ? 'paused' : 'playing';
    if (paused) finish();
    button.querySelector('span').textContent = paused ? 'เล่นภาพเคลื่อนไหว' : 'หยุดภาพเคลื่อนไหว';
    button.hidden = replay.hidden = media.matches;
  }
  function choose(mode) {
    choice = mode;
    rememberHero({mode});
    sync();
  }
  chooser.addEventListener('click', event => {
    const step = event.target.closest('[data-scene-step]');
    if (step) showScene(target + Number(step.dataset.sceneStep), true);
  }, {signal});
  skip.addEventListener('click', finish, {signal});
  button.addEventListener('click', () => choose(choice === 'paused' ? 'playing' : 'paused'), {signal});
  replay.addEventListener('click', () => { choose('playing'); openScene(); }, {signal});
  media.addEventListener('change', sync, {signal});
  window.addEventListener('tidalis-consent', () => {
    rememberHero({scene:scenes[index][0], mode:choice});
    sync();
  }, {signal});
  window.addEventListener('tidalis-preferences-refresh', () => {
    choice = heroPreferences().mode || choice;
    sync();
    restoreScene();
  }, {signal});
  chooser.hidden = false;
  restoreScene();
  sync();
  openScene();
  return () => { finish(); controller.abort(); };
}
