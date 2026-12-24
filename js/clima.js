/* El clima: cada capítulo tiñe toda la página y el paso de uno a otro se funde con el scroll.
   Una sola paleta manda sobre el fondo, el texto y los hilos WebGL (window.hilo.tinte). */
(() => {
  const CLIMAS = {
    //            fondo      texto      hilo
    noche:      ['#0b0910', '#f3ece0', '#e5484d'],
    vino:       ['#4a0f2b', '#ffe7da', '#ff6a55'],
    rojo:       ['#cf2d25', '#fff1e2', '#fff1e2'],
    // Un color por tema de consulta
    individual: ['#f2b33d', '#3a0f2a', '#bd1f1f'],
    pareja:     ['#f7b5c4', '#4a0f2b', '#cf2d25'],
    ansiedad:   ['#ff8357', '#35091f', '#fff1e2'],
    online:     ['#2a49c7', '#f4efff', '#ffb3c7'],
    duelo:      ['#2b2a5e', '#f3ece0', '#f2b33d'],
    autoestima: ['#c9b6ff', '#2a1145', '#cf2d25'],
    estres:     ['#1b5e48', '#f3ece0', '#ffcf5a'],
    depresion:  ['#16324f', '#f3ece0', '#ffcf5a'],
    // El proceso amanece mientras el nudo se suelta
    paso1:      ['#120c1c', '#f3ece0', '#e5484d'],
    paso2:      ['#4d1d55', '#ffe7da', '#ff7a5c'],
    paso3:      ['#f47350', '#35091f', '#fff1e2'],
    paso4:      ['#ffd27a', '#3a0f2a', '#cf2d25'],
    rosa:       ['#f9c3cb', '#4a0f2b', '#cf2d25'],
    cielo:      ['#bfdcf0', '#1c1a4a', '#cf2d25'],
  };
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = id => document.getElementById(id);
  const services = byId('servicios'), process = byId('proceso');
  const topics = [...services.querySelectorAll('details')], steps = [...process.querySelectorAll('.proceso-step')];
  const chapters = [
    [byId('footer'), () => 'rojo'],
    [byId('contacto'), () => 'cielo'],
    [byId('galeria'), () => 'rosa'],
    [process, () => 'paso' + (step() + 1)],
    [services, () => (hovered ?? topics.find(topic => topic.open) ?? topics[0]).dataset.clima],
    [byId('a-tu-lado'), () => 'rojo'],
  ];
  const palettes = {};
  for (const [name, colors] of Object.entries(CLIMAS)) palettes[name] = colors.flatMap(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));

  let hovered, hoverTimer, name = 'noche', now = [...palettes.noche], frame = 0, previous = 0;

  function step() {
    if (!process.classList.contains('hilo-story')) return Math.max(0, steps.findLastIndex(item => item.getBoundingClientRect().top < innerHeight * .6));
    const progress = -process.getBoundingClientRect().top / Math.max(1, process.offsetHeight - innerHeight);
    return Math.floor(Math.min(1, Math.max(0, progress * 1.08)) * 3.999);
  }
  function choose() {
    for (const [section, pick] of chapters) if (section.getBoundingClientRect().top < innerHeight * .55) return pick();
    // Debajo de la portada negra ya espera el vino: se descubre al rasgarse.
    return scrollY > 30 ? 'vino' : 'noche';
  }
  const luminance = ([r, g, b]) => (.299 * r + .587 * g + .114 * b) / 255;
  function apply() {
    const css = at => `rgb(${now.slice(at, at + 3).map(Math.round)})`;
    root.style.setProperty('--bg', css(0)); root.style.setProperty('--text', css(3)); root.style.setProperty('--hilo', css(6));
    if (window.hilo) for (let i = 0; i < 3; i++) window.hilo.tinte[i] = now[6 + i] / 255;
  }
  function arrive() {
    root.dataset.theme = luminance(palettes[name]) > .5 ? 'light' : 'dark';
    if (meta) meta.content = CLIMAS[name][0];
  }
  function tick(time) {
    frame = 0;
    const dt = previous ? Math.min(time - previous, 60) / 1000 : 1 / 60, goal = palettes[name];
    previous = time;
    let rest = 0;
    for (let i = 0; i < 9; i++) { now[i] += (goal[i] - now[i]) * (1 - Math.exp(-dt * 6.5)); rest = Math.max(rest, Math.abs(goal[i] - now[i])); }
    if (rest < .6) now = [...goal]; else frame = requestAnimationFrame(tick);
    apply();
  }
  function update(instant) {
    const next = choose();
    if (next === name && !instant) return;
    name = next; arrive();
    if (instant || reduced.matches) {
      now = [...palettes[name]]; apply();
      dispatchEvent(new CustomEvent('clima')); // Con movimiento reducido los hilos se dibujan una sola vez.
    } else if (!frame) { previous = 0; frame = requestAnimationFrame(tick); }
  }

  for (const topic of topics) {
    topic.addEventListener('toggle', () => update());
    // Una pausa breve evita que la página parpadee al cruzar la lista con el cursor.
    topic.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer); hoverTimer = setTimeout(() => { hovered = topic; update(); }, 150);
    });
    topic.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => { hovered = undefined; update(); }, 150); });
  }
  addEventListener('scroll', () => update(), { passive: true });
  addEventListener('resize', () => update());
  addEventListener('pageshow', () => update(true));
  update(true);
})();
