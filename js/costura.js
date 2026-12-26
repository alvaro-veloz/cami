/* Sobre mí: seis retazos del retrato se juntan y una aguja los cose con el hilo rojo.
   Todo depende del scroll, así que al subir se descose. Sin WebGL o con movimiento reducido se ve la foto entera. */
(() => {
  const section = document.getElementById('sobre-mi'), sequence = section.parentElement, hero = document.getElementById('inicio');
  const portrait = section.querySelector('.retrato'), photo = portrait.querySelector('img');
  const canvas = section.querySelector('.costura-hilo'), needle = section.querySelector('.costura-aguja');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.hilo || reduced.matches) return;
  const { clamp, mix, smooth, soften } = hilo;
  const stage = hilo.createStage(canvas);
  if (!stage) return;

  // Contorno de cada retazo sobre la foto (0 a 1), de dónde viene [x, y, giro] y hacia dónde se abre su costura.
  // El rostro queda entero en el retazo B: ninguna costura lo cruza.
  const PATCHES = {
    A: { shape: [[0, 0], [.34, 0], [.30, .34], [0, .44]], from: [-.36, -.10, -.34], gap: [-1, -.3] },
    B: { shape: [[.34, 0], [.84, 0], [.80, .30], [.72, .50], [.42, .54], [.30, .34]], from: [-.03, -.05, .07], gap: [0, 0] },
    C: { shape: [[.84, 0], [1, 0], [1, .56], [.72, .50], [.80, .30]], from: [.24, -.09, .42], gap: [1, -.2] },
    D: { shape: [[0, .44], [.30, .34], [.42, .54], [.38, .80], [0, .88]], from: [-.42, .08, .24], gap: [-1, .3] },
    E: { shape: [[.42, .54], [.72, .50], [.76, .78], [.66, 1], [0, 1], [0, .88], [.38, .80]], from: [-.12, .24, -.20], gap: [0, 1] },
    F: { shape: [[.72, .50], [1, .56], [1, 1], [.66, 1], [.76, .78]], from: [.27, .16, -.36], gap: [1, .4] },
  };
  // Orden de la costura: entra por arriba y sale por abajo, hacia la sección siguiente.
  const SEAMS = [
    { sides: 'CB', line: [[.84, 0], [.80, .30], [.72, .50]] },
    { sides: 'CF', line: [[.72, .50], [1, .56]] },
    { sides: 'BE', line: [[.72, .50], [.42, .54]] },
    { sides: 'BD', line: [[.42, .54], [.30, .34]] },
    { sides: 'BA', line: [[.30, .34], [.34, 0]] },
    { sides: 'DA', line: [[.30, .34], [0, .44]] },
    { sides: 'ED', line: [[.42, .54], [.38, .80], [0, .88]] },
    { sides: 'EF', line: [[.72, .50], [.76, .78], [.66, 1]] },
  ];
  const ASPECT = 1.25, HOP = .2;
  const lengthOf = line => line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i][0], (y - line[i][1]) * ASPECT), 0);

  // Reparto del recorrido: cada costura y cada salto de la aguja reciben un tramo según su largo.
  let total = 0;
  for (const [i, seam] of SEAMS.entries()) { seam.length = lengthOf(seam.line); if (i) total += HOP; seam.start = total; total += seam.length; seam.end = total; }
  const BEGIN = .07, FINISH = .88;
  for (const seam of SEAMS) { seam.start = mix(BEGIN, FINISH, seam.start / total); seam.end = mix(BEGIN, FINISH, seam.end / total); }

  const patches = Object.entries(PATCHES).map(([name, patch]) => {
    const { shape } = patch, middle = [0, 1].map(axis => shape.reduce((sum, point) => sum + point[axis], 0) / shape.length);
    const outline = inset => 'polygon(' + shape.map(([x, y]) => {
      const away = Math.hypot(x - middle[0], y - middle[1]) || 1;
      return `${((x - (x - middle[0]) / away * inset) * 100).toFixed(2)}% ${((y - (y - middle[1]) / away * inset) * 100).toFixed(2)}%`;
    }).join(',') + ')';
    const el = document.createElement('div'), print = document.createElement('div');
    el.className = 'retazo'; el.style.clipPath = outline(0); el.style.transformOrigin = `${middle[0] * 100}% ${middle[1] * 100}%`;
    print.style.clipPath = outline(.011);
    const copy = photo.cloneNode(); copy.alt = ''; print.append(copy); el.append(print);
    const first = SEAMS.find(seam => seam.sides.includes(name));
    return Object.assign(patch, { name, el, middle, first, x: 0, y: 0, turn: 0 });
  });
  const cloth = document.createElement('div');
  cloth.className = 'retazos'; cloth.setAttribute('aria-hidden', 'true'); cloth.append(...patches.map(patch => patch.el));
  portrait.append(cloth);

  let width = 0, tall = 0, left = 0, top = 0, eased = 0, clock = 0, primed = false;
  const pointer = hilo.trackPointer(document.documentElement);
  const buffers = new Map();
  const buffer = (key, count) => { let list = buffers.get(key); if (list?.length !== count * 3) buffers.set(key, list = new Float32Array(count * 3)); return list; };

  // Punto de la foto llevado a la pantalla con el movimiento de su retazo.
  function place(name, x, y) {
    const { middle, x: dx, y: dy, turn } = PATCHES[name], rx = (x - middle[0]) * width, ry = (y - middle[1]) * tall;
    return [left + middle[0] * width + dx + rx * Math.cos(turn) - ry * Math.sin(turn), top + middle[1] * tall + dy + rx * Math.sin(turn) + ry * Math.cos(turn)];
  }
  function along(line, length, t) {
    let left = t * length;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], part = Math.hypot(bx - ax, (by - ay) * ASPECT);
      if (left <= part || i === line.length - 1) { const u = clamp(left / part); return [mix(ax, bx, u), mix(ay, by, u), (bx - ax) / part, (by - ay) * ASPECT / part]; }
      left -= part;
    }
  }
  function onSeam(seam, t, swing, reach) {
    const [x, y, dirX, dirY] = along(seam.line, seam.length, t);
    const one = place(seam.sides[0], x, y), two = place(seam.sides[1], x, y);
    // El primer nombre de `sides` queda a la derecha del avance de la aguja, o a la izquierda según el corte.
    const gap = [one[0] - two[0], one[1] - two[1]], side = gap[0] * -dirY + gap[1] * dirX < 0 ? -1 : 1, u = (swing * side + 1) / 2;
    return [mix(two[0], one[0], u) - dirY * swing * reach, mix(two[1], one[1], u) + dirX * swing * reach];
  }
  function sewn(seam, index, reach) {
    const stitches = Math.max(4, Math.round(seam.length * width / (reach * 1.9))), count = stitches * 8 + 1, path = buffer('s' + index, count);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), swing = Math.asin(Math.sin(t * stitches * Math.PI) * .97) / 1.33;
      const [x, y] = onSeam(seam, t, swing, reach);
      path[i * 3] = x; path[i * 3 + 1] = y;
    }
    return path;
  }
  function loose(key, a, b, sag) {
    const count = 30, path = buffer(key, count);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), belly = Math.sin(Math.PI * t);
      path[i * 3] = mix(a[0], b[0], t) + Math.sin(t * 5 + clock) * sag * .16 * belly; path[i * 3 + 1] = mix(a[1], b[1], t) + sag * belly;
    }
    return path;
  }
  const tipOf = (path, t) => { const i = Math.round(t * (path.length / 3 - 1)) * 3; return [path[i], path[i + 1]]; };

  const schedule = hilo.loop(section, dt => {
    const scrolled = -sequence.getBoundingClientRect().top, opening = hero.offsetHeight - hero.firstElementChild.offsetHeight;
    if (scrolled < opening * .2) { primed = false; return; } // La portada todavía lo tapa.
    if (!stage.begin()) return;
    clock += dt; pointer.step(dt);
    const goal = clamp((scrolled - opening * .96) / Math.max(1, sequence.offsetHeight - section.offsetHeight - opening * .96) / .93);
    if (!primed) { eased = goal; primed = true; }
    const before = eased;
    eased += (goal - eased) * (1 - Math.exp(-8 * dt));
    // Un salto desde el menú pasa de largo: no es coser.
    const pace = dt ? Math.abs(eased - before) / dt * 2.6 : 0;
    if (pace < 3 && eased > BEGIN && eased < FINISH) window.sonido?.coser(Math.min(.85, pace));
    const p = eased, base = canvas.getBoundingClientRect(), box = portrait.getBoundingClientRect();
    width = box.width; tall = box.height; left = box.left - base.left; top = box.top - base.top;

    for (const patch of patches) {
      const { first, from, gap, name } = patch;
      const arrive = name === 'B' ? smooth(-.02, .06, p) : smooth(first.start - .17, first.start + .015, p);
      const open = (1 - smooth(first.start, first.end, p)) * width * .022, away = 1 - arrive, drift = away * 7;
      const seed = from[0] * 20;
      patch.x = from[0] * width * away + gap[0] * open + Math.sin(clock * .7 + seed) * drift + pointer.easeX * 16 * away * Math.sign(from[0]);
      patch.y = from[1] * tall * away + gap[1] * open + Math.cos(clock * .6 + seed) * drift + pointer.easeY * 10 * away;
      patch.turn = from[2] * away + Math.sin(clock * .5 + seed) * .02 * away;
      patch.el.style.transform = `translate(${patch.x.toFixed(2)}px,${patch.y.toFixed(2)}px) rotate(${patch.turn.toFixed(4)}rad)`;
    }
    // Con la última puntada vuelve el color.
    cloth.style.setProperty('--color', smooth(FINISH - .02, 1, p).toFixed(3));

    const color = hilo.tinte;
    const radius = clamp(width * .0032, 1.25, 1.9), reach = clamp(width * .017, 5, 9.5);
    let tip, heading = Math.PI / 2, eye;
    const lead = 26 + width * .05;
    for (const [i, seam] of SEAMS.entries()) {
      const done = clamp((p - seam.start) / (seam.end - seam.start)), next = SEAMS[i + 1];
      if (p >= seam.start) {
        const path = sewn(seam, i, reach);
        stage.drawThread(path, radius, color, 0, done);
        if (done < 1) {
          tip = tipOf(path, done);
          const ahead = along(seam.line, seam.length, done), swing = Math.sin(done * seam.length * width / (reach * 1.9) * Math.PI);
          heading = Math.atan2(ahead[3], ahead[2]) + swing * .5;
          eye = [tip[0] + Math.cos(heading) * lead * .55, tip[1] + Math.sin(heading) * lead * .55];
        } else if (next && p < next.start) {
          // Salto: la hebra suelta sigue a la aguja y después pasa por detrás de la tela.
          const hop = (p - seam.end) / (next.start - seam.end), a = tipOf(path, 1), b = onSeam(next, 0, 0, reach), u = smooth(0, 1, hop);
          eye = [mix(a[0], b[0], u), mix(a[1], b[1], u) - Math.sin(Math.PI * u) * width * .09];
          const start = along(next.line, next.length, 0), turn = Math.atan2(start[3], start[2]), from = along(seam.line, seam.length, 1), was = Math.atan2(from[3], from[2]);
          heading = was + Math.atan2(Math.sin(turn - was), Math.cos(turn - was)) * u;
          stage.drawThread(loose('hop', a, eye, 10), radius, color, smooth(.55, 1, hop), 1);
          tip = null;
        }
      }
      if (!i) {
        // La hebra entra desde la portada hasta la primera puntada.
        const start = onSeam(seam, 0, 0, reach), enter = smooth(-.01, BEGIN, p), from = [start[0] + width * .1, -30];
        const path = loose('in', from, start, 0);
        stage.drawThread(path, radius, color, 0, enter);
        if (p < seam.start) { eye = tipOf(path, enter); heading = Math.PI / 2; tip = null; }
      }
    }
    if (tip) stage.drawThread(loose('lead', tip, eye, 5), radius, color);
    const leaving = smooth(FINISH, .98, p);
    if (p >= FINISH) {
      const last = tipOf(buffers.get('s' + (SEAMS.length - 1)), 1), beside = innerWidth > 768;
      // En pantallas angostas sale por el costado para no cruzar el texto.
      const path = loose('out', last, beside ? [last[0] - width * .08, stage.height + 90] : [stage.width + 90, last[1] + 8], beside ? 0 : 9);
      stage.drawThread(path, radius, color, 0, leaving);
      if (beside) hilo.puntas.costura = { x: mix(last[0], last[0] - width * .08, (stage.height - last[1]) / (stage.height + 90 - last[1])) , radius, ready: leaving > .9 };
      eye = tipOf(path, leaving); heading = beside ? Math.PI / 2 : 0;
    }
    needle.style.transform = `translate(${eye[0].toFixed(1)}px,${eye[1].toFixed(1)}px) rotate(${heading.toFixed(3)}rad)`;
  });

  function stop() { section.classList.remove('con-costura'); }
  canvas.addEventListener('webglcontextlost', stop);
  reduced.addEventListener('change', () => { section.classList.toggle('con-costura', !reduced.matches); schedule(); });
  section.classList.add('con-costura');
})();
