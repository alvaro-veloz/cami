/* El lazo: en vez de subrayar los enlaces y botones, el hilo rodea las palabras, como el día elegido en la agenda.
   Se ata al aparecer y se aprieta al señalarlo. */
(() => {
  const links = document.querySelectorAll('.sobre-cta, .servicio-reserva, .city-letter button, .carta-modo span');
  if (!links.length || !window.ResizeObserver || !window.IntersectionObserver) return;
  const NS = 'http://www.w3.org/2000/svg';

  // Vuelta y tercio alrededor de la palabra; la punta queda suelta hacia la derecha.
  function trace(w, h, seed) {
    const cx = w / 2, cy = h / 2, rx = w / 2 + 15, ry = h / 2 + 3, points = [], turns = 1.3, begin = Math.PI * .78;
    for (let i = 0; i <= 64; i++) {
      const t = i / 64, a = begin + t * turns * Math.PI * 2, grow = 1 + .05 * Math.sin(t * 7 + seed) + .07 * t;
      // Una elipse algo cuadrada deja libres las letras de los extremos.
      const c = Math.cos(a), s = Math.sin(a);
      points.push([cx + Math.sign(c) * Math.abs(c) ** .8 * rx * grow, cy + Math.sign(s) * Math.abs(s) ** .9 * ry * grow + (t - .5) * 3]);
    }
    const [x, y] = points.at(-1);
    let d = `M${points[0].map(v => v.toFixed(1)).join(' ')}`;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i], q = points[i + 1];
      d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
    }
    return { d, x, y };
  }

  const size = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const w = target.clientWidth || target.offsetWidth, h = target.offsetHeight;
      if (!w || !h) continue;
      const { d } = trace(w, h, target.lazo);
      for (const path of target.querySelectorAll('.lazo path')) path.setAttribute('d', d);
    }
  });
  const seen = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle('atado', entry.isIntersecting);
  }, { rootMargin: '0px 0px -8% 0px' });

  links.forEach((link, i) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'lazo'); svg.setAttribute('aria-hidden', 'true');
    for (const name of ['lazo-hebra', 'lazo-torsion']) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('class', name); if (name === 'lazo-hebra') path.setAttribute('pathLength', '1');
      svg.append(path);
    }
    link.lazo = i * 1.7; link.classList.add('con-lazo'); link.append(svg);
    size.observe(link);
    if (link.closest('.carta-modo')) return; // Ahí el lazo marca la opción elegida.
    seen.observe(link);
    link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') window.sonido?.tensar?.(.35); });
  });
})();
