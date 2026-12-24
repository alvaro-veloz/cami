/* Párrafos: las palabras llegan enredadas y se acomodan solas en su renglón (GSAP). */
(() => {
  const { gsap } = window;
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function split(paragraph) {
    const words = [], parts = document.createDocumentFragment();
    for (const chunk of paragraph.textContent.trim().split(/(\s+)/)) {
      if (/^\s/.test(chunk)) { parts.append(' '); continue; }
      const word = document.createElement('span');
      word.className = 'suelta'; word.textContent = chunk; parts.append(word); words.push(word);
    }
    paragraph.replaceChildren(parts);
    return words;
  }

  // Cada bloque: párrafos partidos en palabras y lo que aparece después de leerlos.
  function prepare(block, extras) {
    const lines = [...block.querySelectorAll('p')].map(split), words = lines.flat();
    let play = null;
    gsap.set([words, extras], { opacity: 0 });
    return (paused = false) => {
      play?.kill();
      gsap.set([words, extras], { clearProps: 'transform,opacity' });
      const box = block.getBoundingClientRect(), knotX = box.left + Math.min(box.width, 420) * .5;
      const all = lines.map(line => line.map(word => word.getBoundingClientRect()));
      play = gsap.timeline({ paused });
      lines.forEach((line, n) => {
        const spots = all[n], middle = (spots[0].top + spots.at(-1).bottom) / 2;
        play.fromTo(line, {
          x: i => (knotX - spots[i].left - spots[i].width / 2) * .55 + Math.sin(i * 12.9) * 26,
          y: i => (middle - spots[i].top) * .8 + Math.cos(i * 7.3) * 34,
          rotation: i => Math.sin(i * 4.7) * 75, scale: .7,
        }, { x: 0, y: 0, rotation: 0, scale: 1, duration: 1.15, ease: 'back.out(1.35)', stagger: .022, immediateRender: true }, n * .28)
          .fromTo(line, { opacity: 0 }, { opacity: 1, duration: .3, stagger: .022, immediateRender: true }, n * .28);
      });
      if (extras.length) play.fromTo(extras, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .6, ease: 'back.out(2)', stagger: .06, immediateRender: true }, '-=.75');
      return play;
    };
  }

  // «Sobre mí»: el scroll desenreda el texto mientras empieza la costura, y lo enreda al volver.
  function follow(block, build) {
    const intro = document.querySelector('.hero-transition'), sequence = document.querySelector('.opening-sequence');
    let play = build(true), wide = innerWidth, last = -1;
    function update() {
      const h = innerHeight, bottom = intro.getBoundingClientRect().bottom;
      // Va desde que la portada casi se abrió hasta media pantalla después.
      const room = Math.min(h * .45, Math.max(0, sequence.getBoundingClientRect().bottom - bottom));
      const goal = block.contains(document.activeElement) ? 1 : gsap.utils.clamp(0, 1, (h * 1.14 - bottom) / (h * .14 + room));
      if (goal === last) return;
      last = goal; gsap.to(play, { progress: goal, duration: .7, ease: 'power2.out', overwrite: true });
    }
    addEventListener('scroll', update, { passive: true });
    block.addEventListener('focusin', update); block.addEventListener('focusout', update);
    addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; gsap.killTweensOf(play); play = build(true); last = -1; } update(); });
    update();
  }

  const waiting = new Map(), watch = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { watch.unobserve(target); waiting.get(target)(); }
  }, { threshold: .35 });
  function onSight(block, play) { waiting.set(block, play); watch.observe(block); }

  // La firma del estudio: el hilo tendido se levanta como la cordillera y vibra al pasar el cursor.
  const studio = document.querySelector('.footer-credit a'), ridge = studio?.querySelector('path');
  if (ridge) {
    const shape = heights => 'M' + [2, 70, 98, 122, 176, 206, 262, 292, 322, 398].map((x, i) => `${x} ${heights[i]}`).join('L');
    const flat = shape(Array(10).fill(54)), peaks = shape([54, 22, 36, 26, 54, 38, 4, 24, 14, 54]);
    const rise = () => gsap.fromTo(ridge, { attr: { d: flat } }, { attr: { d: peaks }, duration: 1.8, ease: 'elastic.out(1.1,.38)', overwrite: true });
    onSight(studio, rise);
    studio.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') rise(); });
  }

  document.fonts.ready.then(() => {
    const about = document.querySelector('.sobre-mi-presentacion');
    if (about) follow(about, prepare(about, [...about.querySelectorAll('a')]));
    for (const topic of document.querySelectorAll('.service-list details')) {
      const body = topic.querySelector('.service-body'), play = prepare(body, [...body.querySelectorAll('.servicio-temas li, .servicio-reserva')]);
      let first = topic.open;
      if (first) onSight(body, () => { first = false; play(); });
      topic.addEventListener('toggle', () => { if (topic.open && !first) play(); });
    }
  });
})();
