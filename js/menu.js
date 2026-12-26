/* El menú: una página entera de palabras. El hilo baja desde el botón, hace unos rulos
   y subraya el capítulo elegido, que tiñe todo con su color. */
(() => {
  const menu = document.getElementById('menu'), opener = document.getElementById('menuAbrir');
  if (!menu || !opener) return;
  const canvas = menu.querySelector('canvas'), links = [...menu.querySelectorAll('.menu-link')], label = opener.querySelector('.nav-current');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), lively = () => window.gsap && !calm.matches;
  const COLORS = {
    '#inicio': ['#17121f', '#f3ece0', '#e5484d'], '#sobre-mi': ['#4a0f2b', '#ffe7da', '#ff6a55'], '#a-tu-lado': ['#cf2d25', '#fff1e2', '#fff1e2'],
    '#servicios': ['#f2b33d', '#3a0f2a', '#bd1f1f'], '#proceso': ['#4d1d55', '#ffe7da', '#ff7a5c'], '#galeria': ['#f9c3cb', '#4a0f2b', '#cf2d25'], '#contacto': ['#bfdcf0', '#1c1a4a', '#cf2d25'],
  };
  const thread = [1, 1, 1], goal = [1, 1, 1];
  let chosen = links[0], stage, frame = 0, previous = 0, clock = 0, drawn = 0, spot = null, closing = false;

  function pick(link, instant) {
    chosen = link;
    const [paper, ink, color] = COLORS[link.hash];
    menu.style.setProperty('--fondo', paper); menu.style.setProperty('--tinta', ink);
    [1, 3, 5].forEach((at, i) => { goal[i] = parseInt(color.slice(at, at + 2), 16) / 255; if (instant) thread[i] = goal[i]; });
    links.forEach(one => one.classList.toggle('elegida', one === link));
    wake();
  }

  function reveal(opening) {
    const box = opener.getBoundingClientRect(), at = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
    const frames = [`circle(0px at ${at})`, `circle(150vmax at ${at})`];
    return menu.animate({ clipPath: opening ? frames : frames.reverse() }, { duration: calm.matches ? 0 : opening ? 850 : 650, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  }

  function open() {
    if (menu.open) return;
    stage ??= window.hilo?.createStage(canvas) ?? null; canvas.hidden = !stage;
    menu.showModal(); opener.setAttribute('aria-expanded', 'true');
    menu.scrollTop = 0; drawn = previous = 0; spot = null;
    const here = links.find(link => link.hasAttribute('aria-current')) ?? links[0];
    pick(here, true); here.focus({ preventScroll: true });
    const curtain = reveal(true); curtain.finished.then(() => curtain.cancel(), () => {});
    if (lively()) gsap.fromTo(links, { yPercent: 70, rotation: i => (i % 2 ? 9 : -9), opacity: 0 }, { yPercent: 0, rotation: 0, opacity: 1, duration: 1, delay: .22, stagger: .055, ease: 'back.out(1.7)', overwrite: true, clearProps: 'transform,opacity' });
  }

  async function close() {
    if (!menu.open || closing) return;
    closing = true;
    const curtain = reveal(false);
    await curtain.finished.catch(() => {});
    menu.close(); curtain.cancel(); closing = false; opener.setAttribute('aria-expanded', 'false');
  }

  // El cambio de capítulo ocurre detrás del menú: al levantarse, ya estás ahí.
  function travel(link) {
    const target = document.querySelector(link.hash), intro = document.querySelector('.hero-transition');
    history.pushState(null, '', link.hash);
    if (link.hash === '#inicio') scrollTo({ top: 0, behavior: 'instant' });
    else if (link.hash === '#sobre-mi' && window.hilo?.irASobreMi) hilo.irASobreMi('instant');
    else target.scrollIntoView({ behavior: 'instant' });
    pick(link);
    close().then(() => { target.tabIndex = -1; target.focus({ preventScroll: true }); });
  }

  function draw(dt) {
    if (!stage?.begin()) return;
    clock += dt; drawn = calm.matches ? 1 : Math.min(1, drawn + dt / 1.5);
    const { clamp, mix, smooth, soften } = hilo, w = stage.width, h = stage.height, wide = w > 768;
    const base = canvas.getBoundingClientRect(), box = chosen.getBoundingClientRect(), tall = chosen.offsetHeight;
    const aim = [box.left - base.left, box.right - base.left, box.bottom - base.top - tall * .1];
    if (!spot || calm.matches) spot = aim.map(value => ({ at: value, speed: 0 }));
    spot.forEach((one, i) => { one.speed += ((aim[i] - one.at) * 90 - one.speed * 12) * dt; one.at += one.speed * dt; });
    for (let i = 0; i < 3; i++) thread[i] += (goal[i] - thread[i]) * (calm.matches ? 1 : 1 - Math.exp(-7 * dt));
    window.sonido?.tensar(Math.min(.5, Math.hypot(...spot.map(one => one.speed)) / 3200 + (drawn < 1 ? .25 * Math.sin(Math.PI * drawn) : 0)));
    const [left, right, y] = spot.map(one => one.at), COUNT = 700, path = draw.path ??= new Float32Array(COUNT * 3);
    const startX = w * (wide ? .95 : .9), endX = Math.min(right + tall * .25, w * .97), size = wide ? Math.min(w * .07, h * .125) : w * .1;
    const pull = clamp(spot[2].speed / 2200, -.5, .5);
    for (let i = 0; i < COUNT; i++) {
      const u = i / (COUNT - 1), k = i * 3;
      if (u < .7) {
        // Baja desde el botón haciendo rulos que se aprietan cuando se tira de él.
        const t = u / .7, turn = -Math.PI / 2 + t * Math.PI * 8 + Math.sin(clock * .6) * .25, r = size * Math.sin(Math.PI * clamp((t - .06) / .9)) ** .7 * (1 - Math.abs(pull));
        path[k] = mix(startX, endX, smooth(.1, 1, t)) + Math.cos(turn) * r; path[k + 1] = mix(-30, y, t ** .85) + Math.sin(Math.PI * t) * Math.max(0, h * .32 - y * .5) + Math.sin(turn) * r; path[k + 2] = Math.sin(turn) * 8;
      } else {
        const t = (u - .7) / .3, x = mix(endX, -30, t);
        path[k] = x; path[k + 1] = y + Math.sin(x * .016 + clock * 1.4) * tall * .025 + (x < left ? (left - x) * .12 : 0); path[k + 2] = 0;
      }
    }
    soften(path, 0, COUNT, 10);
    stage.drawThread(path, wide ? 3 : 2.2, thread, 0, smooth(0, 1, drawn));
  }
  function tick(now) {
    frame = 0;
    if (!menu.open) return;
    if (!hilo.pulse(now)) { wake(); return; }
    draw(previous ? Math.min(now - previous, 40) / 1000 : 0); previous = now;
    if (!calm.matches) wake();
  }
  function wake() { if (!frame && menu.open) frame = requestAnimationFrame(tick); }

  opener.addEventListener('click', open);
  menu.querySelector('.menu-cerrar').addEventListener('click', close);
  menu.addEventListener('cancel', event => { event.preventDefault(); close(); });
  addEventListener('resize', wake);
  for (const link of links) {
    link.addEventListener('pointerenter', () => { if (!closing) pick(link); });
    link.addEventListener('focus', () => pick(link));
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault(); event.stopPropagation(); if (!closing) travel(link);
    });
  }

  // El nombre del capítulo cambia con un saltito en el botón.
  new MutationObserver(() => {
    if (lively()) gsap.fromTo(label, { yPercent: 70, rotation: -8, opacity: 0 }, { yPercent: 0, rotation: 0, opacity: 1, duration: .7, ease: 'back.out(2.4)', overwrite: true });
  }).observe(label, { childList: true });
})();
