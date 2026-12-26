/* Galería: las fotos giran alrededor de cada verso según lo que se ha bajado.
   El giro persigue al scroll en vez de saltar con él, así que corre parejo aunque el dedo no lo haga. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(hover:none) and (pointer:coarse)');
  const poem = document.querySelector('.portrait-poem');
  const rows = [...poem.querySelectorAll('.portrait-line')].map((line, index) => ({
    line, start: [48, -37, 17][index], width: 0, top: 0, bottom: 0,
    photos: [...line.querySelectorAll('figure')].map(el => {
      const shade = phone.matches ? el.appendChild(document.createElement('i')) : null;
      if (shade) shade.className = 'sombra';
      return { el, shade, height: 0, front: null };
    }),
  }));
  let frame = 0, visible = false, previous = 0, turn = null;

  function measure() {
    const base = poem.getBoundingClientRect().top;
    for (const row of rows) {
      const box = row.line.getBoundingClientRect(); row.top = box.top - base; row.bottom = box.bottom - base; row.width = row.line.clientWidth;
      for (const photo of row.photos) photo.height = photo.el.offsetHeight;
    }
  }
  function render(now) {
    frame = 0;
    if (now && window.hilo?.pulse && !hilo.pulse(now)) { request(); return; }
    const box = poem.getBoundingClientRect();
    const goal = Math.max(0, Math.min(1, (innerHeight - box.top) / (innerHeight + box.height)));
    const dt = previous ? Math.min(now - previous, 50) / 1000 : 0;
    previous = now;
    turn = turn === null || reduced.matches ? goal : turn + (goal - turn) * (1 - Math.exp(-7 * dt));
    const resting = Math.abs(goal - turn) < .0002;
    if (resting) turn = goal;
    for (const { photos, start, width, top, bottom } of rows) if (!now || (box.top + bottom > -80 && box.top + top < innerHeight + 80)) photos.forEach((photo, i) => {
      const angle = (i * 360 / photos.length + start + (reduced.matches ? 0 : (turn - .5) * 165)) * Math.PI / 180;
      const side = Math.sin(angle), depth = Math.cos(angle), { el } = photo;
      el.style.transform = `translate(-50%,-50%) translate3d(${(side * width * .39).toFixed(2)}px,${(depth * photo.height * .07).toFixed(2)}px,0) perspective(850px) rotateY(${(-side * 62).toFixed(2)}deg) rotateZ(${(side * 5).toFixed(2)}deg) scale(${(.77 + .25 * depth).toFixed(4)})`;
      if (photo.front !== depth > .22) { photo.front = depth > .22; el.style.zIndex = photo.front ? '3' : '1'; }
      if (photo.shade) photo.shade.style.opacity = (.15 - .15 * depth).toFixed(3);
      else el.style.filter = `brightness(${(.85 + .15 * depth).toFixed(3)})`;
    });
    if (resting) previous = 0; else request();
  }
  function request() { if (visible && !frame) frame = requestAnimationFrame(render); }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !visible) turn = null; // Al llegar ya está en su sitio.
    visible = entry.isIntersecting; previous = 0; request();
  }, { rootMargin: '15% 0px' }).observe(poem);
  new ResizeObserver(() => { measure(); request(); }).observe(poem);
  reduced.addEventListener('change', request);
  addEventListener('scroll', request, { passive: true });
  measure(); render(0);
})();
