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
  function sync() {
    const paused = motionChoice ? motionChoice === 'paused' : media.matches;
    main.dataset.motion = hero.dataset.motion = paused ? 'paused' : 'playing';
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
