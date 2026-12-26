/* El visor: las fotos de «Mi experiencia» cuelgan de un hilo que cruza la pantalla.
   Se arrastran, se columpian con el impulso y cada una trae su color.
   GSAP mueve la entrada y la salida; js/hilo.js dibuja la hebra. */
(() => {
  const visor = document.getElementById('visor'), gallery = document.querySelector('.portrait-poem');
  if (!visor || !gallery) return;
  const backdrop = visor.querySelector('.visor-fondo'), canvas = visor.querySelector('.visor-hilo'), list = visor.querySelector('.visor-fotos');
  const number = visor.querySelector('.visor-numero'), total = visor.querySelector('.visor-total'), controls = visor.querySelectorAll('button, .visor-cuenta');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COLORS = [['#4a0f2b', '#ffe7da', '#ff6a55'], ['#f2b33d', '#3a0f2a', '#bd1f1f'], ['#2a49c7', '#f4efff', '#ffb3c7'], ['#f3c4cd', '#3a0f2a', '#c8322b'], ['#bf3b30', '#fff1e2', '#ffe3c4']];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const line = new Float32Array(200 * 3), string = new Float32Array(12 * 3);
  const thread = [1, .42, .33], goal = [...thread], show = { rope: 0, fly: 0, drop: 0 };

  let items = [], stage, current = 0, target = 0, place = 0, speed = 0, jolt = 0, joltSpeed = 0;
  let from = null, drag = null, frame = 0, previous = 0, closing = false, motion = null, wheelAt = 0;

  const wrap = value => { const n = items.length; return ((value + n / 2) % n + n) % n - n / 2; };
  const index = value => ((value % items.length) + items.length) % items.length;

  function build() {
    items = [...gallery.querySelectorAll('figure img')].map(thumb => {
      const el = document.createElement('li'), image = new Image();
      image.src = thumb.dataset.grande || thumb.src; image.alt = thumb.alt; image.decoding = 'async'; image.draggable = false;
      el.append(image); list.append(el);
      return { el, thumb, aspect: thumb.naturalWidth / thumb.naturalHeight || .75, angle: 0, spin: 0, x: null };
    });
    total.textContent = `de ${items.length}`;
    stage = window.hilo?.createStage(canvas) ?? null;
    canvas.hidden = !stage;
  }

  // Tween que también funciona sin GSAP o con movimiento reducido: va directo al final.
  function tween(goals, options) {
    if (window.gsap && !calm.matches) return gsap.to(show, { ...goals, ...options });
    Object.assign(show, goals); options.onComplete?.();
  }

  function select(next, instant) {
    const step = Math.sign(next - target) || 1;
    target = next; if (instant || calm.matches) { place = next; speed = 0; }
    current = index(next);
    const [paper, ink, color] = COLORS[current % COLORS.length];
    visor.style.setProperty('--fondo', paper); visor.style.setProperty('--tinta', ink);
    [1, 3, 5].forEach((at, i) => { goal[i] = parseInt(color.slice(at, at + 2), 16) / 255; });
    if (instant) goal.forEach((value, i) => { thread[i] = value; });
    items.forEach(({ el }, i) => { el.setAttribute('aria-hidden', String(i !== current)); });
    number.textContent = current + 1;
    joltSpeed += 190;
    if (window.gsap && !calm.matches) gsap.fromTo(number, { yPercent: 55 * step, rotation: 14 * step, opacity: 0 }, { yPercent: 0, rotation: 0, opacity: 1, duration: .8, ease: 'back.out(2.2)', overwrite: true });
    wake();
  }

  const rectOf = item => { const box = item.thumb.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top, height: box.height || 1, middle: box.top + box.height / 2 }; };

  function open(thumb) {
    if (visor.open) return;
    if (!items.length) build();
    const at = items.findIndex(item => item.thumb === thumb);
    from = rectOf(items[at]); closing = false; drag = null; jolt = joltSpeed = 0;
    for (const item of items) { item.angle = item.spin = 0; item.x = null; }
    Object.assign(show, { rope: 0, fly: 0, drop: 0 });
    visor.showModal();
    select(at, true);
    motion = tween({ fly: 1 }, { duration: 1.05, ease: 'expo.inOut', onComplete: () => { items[at].spin += 1.5; joltSpeed += 420; } });
    tween({ rope: 1 }, { duration: 1.2, ease: 'power2.inOut' });
    tween({ drop: 1 }, { duration: 1.3, delay: .55, ease: 'none' });
  }

  function close() {
    if (!visor.open || closing) return;
    closing = true; motion?.kill(); window.gsap?.killTweensOf(show);
    place = target; speed = 0; from = rectOf(items[current]);
    tween({ drop: 0 }, { duration: .45, ease: 'none' });
    tween({ rope: 0 }, { duration: .7, ease: 'power2.in' });
    tween({ fly: 0 }, { duration: .8, ease: 'expo.inOut', onComplete: () => { closing = false; visor.close(); } });
    wake();
  }

  function draw(dt) {
    const w = visor.clientWidth, h = visor.clientHeight, wide = w > 768;
    const near = w * (wide ? .3 : .6), far = w * (wide ? .19 : .42), top = h * (wide ? .07 : .1), sag = h * .035;
    if (!drag) for (let left = dt; left > 0; left -= .008) { const s = Math.min(left, .008); speed += ((target - place) * 62 - speed * 12.5) * s; place += speed * s; }
    joltSpeed += (-jolt * 210 - joltSpeed * 8) * dt; jolt += joltSpeed * dt;
    for (let i = 0; i < 3; i++) thread[i] += (goal[i] - thread[i]) * (1 - Math.exp(-6 * dt));

    window.sonido?.tensar(Math.min(.7, Math.abs(joltSpeed) / 850 + Math.abs(speed) / 14));

    const seen = [];
    items.forEach((item, i) => {
      const d = wrap(i - place), away = Math.abs(d);
      item.el.hidden = away > 3.2;
      if (item.el.hidden) { item.x = null; return; }
      const side = ease(clamp(away)), x = w / 2 + Math.sign(d) * (away < 1 ? near * away : near + (away - 1) * far);
      const moved = item.x === null || !dt ? 0 : (x - item.x) / dt;
      item.x = x;
      if (calm.matches) item.angle = 0;
      else for (let left = dt; left > 0; left -= .008) { const s = Math.min(left, .008); item.spin += ((clamp(moved * .00024, -.42, .42) - item.angle) * 58 - item.spin * 2.9) * s; item.angle += item.spin * s; }
      seen.push({ item, i, x, away, scale: mix(1, .44, side), length: h * mix(.045, .06 + .055 * (i % 3), side), weight: mix(1, .35, side) });
    });
    // La cuerda se hunde donde cuelga cada foto.
    const lineY = x => {
      let y = top + sag * (1 - (x / w * 2 - 1) ** 2);
      for (const hung of seen) y += Math.exp(-(((x - hung.x) / (w * .085)) ** 2)) * hung.weight * (h * .022 + jolt * (hung.away < .5 ? 1 : .4));
      return y;
    };

    const drawing = stage?.begin(), radius = wide ? 3 : 2.2;
    if (drawing) {
      for (let i = 0; i < 200; i++) { const x = -30 + (w + 60) * i / 199; line[i * 3] = x; line[i * 3 + 1] = lineY(x); }
      stage.drawThread(line, radius, thread, 0, show.rope);
    }
    for (const { item, i, x, away, scale, length } of seen) {
      const tall = Math.min(h * .62, w * (wide ? .42 : .74) / item.aspect), broad = tall * item.aspect, anchor = lineY(x);
      let left = x - Math.sin(item.angle) * length, y = anchor + Math.cos(item.angle) * length, size = scale, angle = item.angle, tied = 1;
      if (i === current) {
        left = mix(from.x, left, show.fly); y = mix(from.y, y, show.fly); size = mix(from.height / tall, size, show.fly); tied = clamp(show.fly * 4 - 3);
      } else {
        // Las vecinas caen desde arriba, una tras otra, y rebotan al tensarse el hilo.
        const t = clamp(show.drop * 1.9 - away * .28), fall = t < 1 ? 1 - Math.exp(-5.5 * t) * Math.cos(9 * t) : 1;
        const lift = (1 - fall) * h * .8; y -= lift; tied = lift > h * .3 ? 0 : 1;
      }
      item.el.style.width = `${broad}px`; item.el.style.height = `${tall}px`;
      item.el.style.zIndex = i === current ? 2 : 1;
      item.el.style.transform = `translate(${(left - broad / 2).toFixed(2)}px,${y.toFixed(2)}px) rotate(${angle.toFixed(4)}rad) scale(${size.toFixed(4)})`;
      if (drawing && tied) {
        for (let k = 0; k < 12; k++) { const t = k / 11; string[k * 3] = mix(x, left, t); string[k * 3 + 1] = mix(anchor, y + 3, t); }
        stage.drawThread(string, radius * .72, thread, 0, tied);
      }
    }
    backdrop.style.clipPath = show.fly >= 1 ? 'none' : `circle(${(show.fly * 150).toFixed(2)}vmax at ${from.x}px ${from.middle}px)`;
    for (const control of controls) control.style.opacity = clamp(show.fly * 3 - 2);
  }

  function tick(now) {
    frame = 0;
    if (!visor.open) return;
    draw(previous ? Math.min(now - previous, 50) / 1000 : 0);
    previous = now;
    if (!calm.matches) wake();
  }
  function wake() { if (!frame && visor.open) { if (calm.matches) previous = 0; frame = requestAnimationFrame(tick); } }

  gallery.addEventListener('click', event => { const thumb = event.target.closest('figure img'); if (thumb) open(thumb); });
  visor.querySelector('.visor-cerrar').addEventListener('click', close);
  visor.querySelector('.visor-antes').addEventListener('click', () => select(target - 1));
  visor.querySelector('.visor-despues').addEventListener('click', () => select(target + 1));
  visor.addEventListener('cancel', event => { event.preventDefault(); close(); });
  visor.addEventListener('close', () => { previous = 0; });
  visor.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') select(target - 1);
    if (event.key === 'ArrowRight') select(target + 1);
  });
  visor.addEventListener('wheel', event => {
    const amount = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(amount) < 12 || performance.now() - wheelAt < 320) return;
    wheelAt = performance.now(); select(target + Math.sign(amount));
  }, { passive: true });

  visor.addEventListener('pointerdown', event => {
    if (event.button || closing || event.target.closest('button')) return;
    drag = { id: event.pointerId, x: event.clientX, start: place, last: place, at: event.timeStamp, speed: 0, moved: false };
  });
  visor.addEventListener('pointermove', event => {
    if (!drag) {
      // Pasar el cursor por encima empuja la foto.
      const li = event.target.closest('.visor-fotos li'), item = li && items.find(one => one.el === li);
      if (item && !calm.matches) item.spin -= clamp(event.movementX, -30, 30) * .012;
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true; visor.classList.add('arrastrando');
    place = drag.start - dx / (visor.clientWidth * (visor.clientWidth > 768 ? .3 : .6));
    const spent = Math.max(1, event.timeStamp - drag.at) / 1000;
    drag.speed = mix(drag.speed, (place - drag.last) / spent, .5); drag.last = place; drag.at = event.timeStamp;
    wake();
  });
  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, speed: thrown, start } = drag;
    drag = null; visor.classList.remove('arrastrando');
    if (moved) {
      speed = clamp(thrown, -9, 9);
      let next = Math.round(place + clamp(thrown * .16, -1.4, 1.4));
      // Un gesto corto también pasa de foto.
      if (next === Math.round(start) && Math.abs(place - start) > .14) next += Math.sign(place - start);
      select(next); return;
    }
    if (event.type === 'pointercancel') return;
    const li = document.elementFromPoint(event.clientX, event.clientY)?.closest('.visor-fotos li');
    if (!li) { close(); return; }
    const at = items.findIndex(item => item.el === li);
    if (at === current) { joltSpeed += 500; items[at].spin += .8; wake(); }
    else select(target + Math.round(wrap(at - target)));
  }
  visor.addEventListener('pointerup', release);
  visor.addEventListener('pointercancel', release);
  addEventListener('resize', wake);
})();
