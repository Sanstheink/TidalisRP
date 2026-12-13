let motionChoice;
try { motionChoice = sessionStorage.getItem('tidalis.hero.motion'); } catch {}

export function setupHeroMotion(root = document) {
  const main = root.querySelector('#content');
  const hero = main.querySelector('.cover');
  const button = hero.querySelector('.motion-control');
  const replay = hero.querySelector('.replay-control');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  const chooser = hero.querySelector('.scene-chooser');
  const sceneName = chooser.querySelector('#scene-name');
  const scenes = [
    ['city-bridge','สะพานเข้าเมือง'], ['city-pier','ท่าเรือ'], ['city-cafe','ย่านคาเฟ่'],
    ['city-aerial','เมืองจากมุมสูง'], ['city-promenade','ทางเดินริมน้ำ'], ['city-park','สวนสาธารณะ']
  ];
  let index = 0, ticket = 0;
  async function showScene(step) {
    index = (index + step + scenes.length) % scenes.length;
    const [file, name] = scenes[index];
    const update = ++ticket;
    const image = new Image();
    image.src = '/assets/' + file + '.webp';
    image.className = 'ocean scene-enter';
    image.alt = '';
    try { await image.decode(); } catch { return; }
    if (update !== ticket || signal.aborted) return;
    hero.querySelector('.ocean').replaceWith(image);
    sceneName.textContent = name;
  }
  chooser.addEventListener('click', event => {
    const button = event.target.closest('[data-scene-step]');
    if (button) showScene(Number(button.dataset.sceneStep));
  }, {signal});
  chooser.hidden = false;
  function sync() {
    const paused = motionChoice ? motionChoice === 'paused' : media.matches;
    document.documentElement.dataset.motion = main.dataset.motion = hero.dataset.motion = paused ? 'paused' : 'playing';
    if (!paused) {
      hero.classList.add('is-animated');
      main.classList.add('motion-ready');
    } else if (!motionChoice) {
      hero.classList.remove('is-animated');
    }
    button.querySelector('span').textContent = paused ? 'เล่นภาพเคลื่อนไหว' : 'หยุดภาพเคลื่อนไหว';
  }
  function choose(mode) {
    motionChoice = mode;
    try { sessionStorage.setItem('tidalis.hero.motion', mode); } catch {}
    sync();
  }
  button.addEventListener('click', () => choose(hero.dataset.motion === 'paused' ? 'playing' : 'paused'), {signal});
  replay.addEventListener('click', () => {
    choose('playing');
    hero.classList.remove('is-animated');
    void hero.offsetWidth;
    hero.classList.add('is-animated');
  }, {signal});
  media.addEventListener('change', sync, {signal});
  button.hidden = replay.hidden = false;
  sync();
  return () => controller.abort();
}
