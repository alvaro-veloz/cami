/* La unión: un solo hilo recorre toda la página. Un lienzo fijo, detrás de textos y fotos,
   dibuja el proceso y los tramos que llevan la hebra de una sección a la siguiente.
   Cada sección publica en hilo.puntas dónde nace y dónde termina su propio hilo. */
(() => {
  const { union, puntas, tinte, clamp, mix } = window.hilo ?? {};
  if (!union?.stage || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { stage, canvas } = union;
  const $ = selector => document.querySelector(selector);
  const about = $('#sobre-mi'), side = $('#a-tu-lado'), services = $('#servicios'), process = $('#proceso'), gallery = $('#galeria'), contact = $('#contacto'), footer = $('#footer');
  const rows = [...gallery.querySelectorAll('.portrait-line')], map = contact.querySelector('.city-map svg');
  const top = element => element.getBoundingClientRect().top, bottom = element => element.getBoundingClientRect().bottom;
  const STEPS = 22, buffers = new Map(), shown = {};
  let previous = 0, painted = 0, dirty = true, run = 0;

  // Curva que pasa por todos los puntos, sin quiebres.
  function curve(name, points) {
    const count = (points.length - 1) * STEPS + 1;
    let path = buffers.get(name);
    if (path?.length !== count * 3) buffers.set(name, path = new Float32Array(count * 3));
    for (let i = 0; i < count; i++) {
      const at = Math.min(points.length - 2, Math.floor(i / STEPS)), t = i / STEPS - at;
      const b = points[at], c = points[at + 1], a = points[at - 1] ?? b, d = points[at + 2] ?? c;
      const span = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const before = clamp(span / (Math.hypot(b[0] - a[0], b[1] - a[1]) || span), .2, 1.6), after = clamp(span / (Math.hypot(d[0] - c[0], d[1] - c[1]) || span), .2, 1.6);
      const t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2;
      for (let axis = 0; axis < 2; axis++) {
        const out = (c[axis] - a[axis]) * before / (1 + before), into = (d[axis] - b[axis]) * after / (1 + after);
        path[i * 3 + axis] = h1 * b[axis] + h2 * out + h3 * c[axis] + h4 * into;
      }
    }
    return path;
  }

  // La punta corre hasta donde llega la lectura y espera ahí a que la página avance.
  function draw(name, points, radius, dt, ready = true) {
    const path = curve(name, points), count = path.length / 3, line = stage.height * .86;
    let length = 0, reached = 0, low = Infinity, high = -Infinity, open = ready;
    for (let i = 0; i < count; i++) {
      const y = path[i * 3 + 1];
      low = Math.min(low, y); high = Math.max(high, y);
      if (i) length += Math.hypot(path[i * 3] - path[i * 3 - 3], y - path[i * 3 - 2]);
      if (open && y < line) reached = length; else open = false;
    }
    const goal = length ? reached / length : 0, was = shown[name] ?? 0;
    // Si el tramo quedó arriba, ya está completo cuando se vuelve a él.
    shown[name] = high < 0 ? goal : was + (goal - was) * (1 - Math.exp(-3.6 * dt));
    if (high > 0 && low < stage.height) run += Math.abs(shown[name] - was) * length;
    if (high < -20 || low > stage.height + 20 || shown[name] < .002) return;
    stage.drawThread(path, radius, tinte, 0, shown[name]);
    dirty = true;
  }

  function bridges(dt) {
    const w = stage.width, h = stage.height, main = clamp(w * .0022, 2, 4), wide = w > 768;
    const rope = Math.min(2.1, Math.max(1.4, w * .0014)) * 1.25;

    // Sobre mí → la cuerda de A tu lado
    const sideTop = top(side), sideTall = side.offsetHeight, seam = puntas.costura;
    if (wide && seam) {
      const y = bottom(about);
      draw('cuerda', [[seam.x, y - 2], [seam.x - w * .035, y + sideTall * .028], [w * .2, sideTop + sideTall * .052], [w * .06, sideTop + sideTall * .066], [-30, sideTop + sideTall * .07]], [seam.radius, rope], dt, seam.ready);
    }

    // La cuerda → el nudo de Servicios → el proceso
    const tie = puntas.servicios;
    if (tie) {
      const box = tie.canvas.getBoundingClientRect(), roomy = !!tie.canvas.closest('.service-knot');
      const put = ([x, y]) => [box.left + x, box.top + y];
      const first = put(tie.start), before = put(tie.before), last = put(tie.end), after = put(tie.after);
      const start = top(services), end = bottom(services);
      if (roomy) {
        draw('nudo', [[w + 40, start + h * .02], [w * .86, start + h * .075], [w * .7, start + h * .11], [w * .6, start + h * .2], before, first], [rope, tie.radius], dt);
        draw('salida', [last, after, [w * .74, end - h * .09], [w * .5, end - h * .055], [w * .22, end - h * .05], [-40, end - h * .015]], [tie.radius, main], dt, end < h * 1.12);
      } else {
        draw('nudo', [[w + 30, box.top - 6], [w * .8, box.top + 4], before, first], [rope, tie.radius], dt);
        // Baja por el margen derecho y cruza bajo la lista hacia donde empieza el proceso.
        draw('salida', [last, after, [w * .82, box.bottom - 6], [w * .965, box.bottom + 50], [w * .965, mix(box.bottom, end, .5)], [w * .965, end - h * .12], [w * .8, end - h * .055], [w * .4, end - h * .045], [-30, end - h * .02]], [tie.radius, main], dt);
      }
    }

    // El proceso → entre las fotos de la galería → la ruta del mapa
    const mapBox = map.getBoundingClientRect(), wave = h * .022, lanes = [[w + 40, top(gallery) - h * .02]];
    const middles = rows.map(row => bottom(row) - parseFloat(getComputedStyle(row).paddingBottom) / 2);
    middles.forEach((y, i) => {
      const across = i % 2 ? [.07, .3, .5, .7, .93] : [.93, .7, .5, .3, .07];
      across.forEach((x, k) => lanes.push([w * x, y + (k % 2 ? wave : k === 2 ? -wave : 0)]));
      if (middles[i + 1] !== undefined) lanes.push([w * (i % 2 ? .975 : .025), (y + middles[i + 1]) / 2]);
    });
    const arrival = mapBox.top + mapBox.width * .365 - 14;
    lanes.push([w * .02, mix(middles.at(-1), arrival, .45)], [-30, arrival - h * .06]);
    draw('galeria', lanes, main, dt);

    // La carta → la firma del cierre
    const letter = puntas.contacto, box = contact.getBoundingClientRect(), foot = top(footer), tall = footer.offsetHeight;
    if (letter) {
      const x = box.left + letter.end[0], y = box.top + letter.end[1];
      // En el teléfono baja por el margen, junto al formulario, hasta la firma.
      draw('carta', letter.wide
        ? [[x, y], [mix(x, w, .5), y - 6], [w + 40, y + h * .05]]
        : [[x, y], [mix(x, w, .6), y + 8], [w * .975, y + 70], [w * .975, mix(y, foot, .35)], [w * .975, mix(y, foot, .7)], [w * .975, foot - 30]], main, dt, letter.ready);
    }
    const loops = [], turns = 3, from = wide ? .37 : .74, to = wide ? .1 : .2, line = foot + tall * (wide ? .665 : .15);
    for (let i = 0; i <= turns * 8; i++) {
      const t = i / (turns * 8), a = -Math.PI / 2 - t * turns * Math.PI * 2, r = (wide ? Math.min(w * .05, tall * .085) : w * .1) * (1 - t * .4);
      loops.push([w * mix(from, to, t) + Math.cos(a) * r, line + Math.sin(a) * r]);
    }
    const [endX, endY] = loops.at(-1);
    loops.push([endX - w * .03, endY + 4], [endX - w * .055, endY + 16]);
    draw('firma', wide
      ? [[w + 40, foot + tall * .16], [w * .93, foot + tall * .3], [w * .82, foot + tall * .43], [w * .62, foot + tall * .485], ...loops]
      : [[w * .975, foot - 30], [w * .9, foot + tall * .05], ...loops], main, dt);
  }

  union.pintar = () => {
    const now = performance.now(), dt = previous ? Math.min(now - previous, 60) / 1000 : 0;
    // Durante la portada no hay nada que dibujar.
    const idle = bottom(about) > stage.height * 1.2 && top(side) > stage.height;
    previous = now; painted = now;
    if (idle && !dirty) return;
    if (!stage.begin()) return;
    dirty = false;
    const story = union.proceso;
    if (story && process.classList.contains('hilo-story')) {
      const box = process.getBoundingClientRect();
      if (box.top < stage.height && box.bottom > 0) {
        const shift = story.scene.getBoundingClientRect().top, { path } = story;
        let moved = buffers.get('proceso');
        if (!moved) buffers.set('proceso', moved = new Float32Array(path.length));
        moved.set(path);
        if (shift) for (let i = 1; i < moved.length; i += 3) moved[i] += shift;
        stage.drawThread(moved, story.radius, tinte);
        dirty = true;
      }
    }
    run = 0; bridges(dt);
    // La hebra que corre entre secciones apenas se oye.
    if (dt) window.sonido?.deslizar(Math.min(.5, run / dt / 3600));
  };
  // El proceso pide el dibujo en su mismo cuadro para que letras y hebra no se separen.
  hilo.loop(canvas, () => { if (performance.now() - painted > 5) union.pintar(); });
})();
