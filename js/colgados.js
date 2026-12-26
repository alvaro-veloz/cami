/* A tu lado: fotos y temas cuelgan de una misma cuerda roja, chocan y se pueden lanzar.
   Matter.js mueve los cuerpos; js/hilo.js dibuja los hilos; las piezas siguen siendo HTML.
   Sin Matter, sin WebGL o con movimiento reducido queda la composición quieta de css/hilo.css. */
(() => {
  const section = document.getElementById('a-tu-lado');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.Matter || !window.hilo || reduced.matches) return;
  const { Engine, Bodies, Body, Composite, Constraint } = Matter;
  const canvas = section.querySelector('canvas');
  const stage = hilo.createStage(canvas);
  if (!stage) return;
  const pieces = [...section.querySelectorAll('.colgados > li')];

  // [x, largo del hilo] de cada pieza, como fracción del ancho y del alto.
  const WIDE = [[.07, .26], [.19, .10], [.25, .45], [.40, .17], [.488, .05], [.505, .32], [.64, .10], [.72, .46], [.83, .15], [.945, .30]];
  const TALL = [[.72, .435], [.19, .11], [.5, .03], [.5, .15], [.27, .56], [.76, .51], [.81, .11], [.66, .59], [.25, .36], [.74, .36]];
  const STEP = 1000 / 120, ROPE = 26;

  let engine, items = [], width = 0, height = 0, dropped = false, rest = 0, grab = null;
  const line = new Float32Array(220 * 3), rope = new Float32Array(ROPE * 3);

  const lineY = x => height * .07 + height * .055 * (1 - (x / width * 2 - 1) ** 2);

  function build(settled) {
    grab = null; section.classList.remove('esta-lanzando');
    width = section.clientWidth; height = section.clientHeight;
    engine = Engine.create({ gravity: { x: 0, y: 1.15 }, positionIterations: 8, constraintIterations: 4 });
    const plan = width > height * .9 ? WIDE : TALL;
    // Primero caen las de hilo más largo, así ninguna queda atrapada debajo de otra.
    const turn = plan.map((_, i) => i).sort((a, b) => plan[b][1] - plan[a][1]);
    items = pieces.map((el, i) => {
      const w = el.offsetWidth, h = el.offsetHeight, x = plan[i][0] * width, length = plan[i][1] * height;
      const y = lineY(x), hole = { x: 0, y: -h / 2 + 9 };
      const start = settled ? y + length - hole.y : -h - 40 - turn.indexOf(i) * 85;
      const body = Bodies.rectangle(settled ? x : x + (i % 2 ? 40 : -40), start, w, h, {
        restitution: .42, friction: .08, frictionAir: .011, density: .001, chamfer: { radius: 3 }, isSensor: !settled,
      });
      const tie = Constraint.create({ pointA: { x, y }, bodyB: body, pointB: hole, length, stiffness: .001, damping: .02 });
      if (!settled) { Body.setAngle(body, (i % 2 ? 1 : -1) * .3); Body.setAngularVelocity(body, (i % 3 - 1) * .015); }
      Composite.add(engine.world, [body, tie]);
      return { el, body, tie, w, h, x, y, dx: 0, dy: 0, vx: 0, vy: 0 };
    });
    const wall = { isStatic: true, restitution: .5 };
    Composite.add(engine.world, [Bodies.rectangle(-60, height / 2, 120, height * 6, wall), Bodies.rectangle(width + 60, height / 2, 120, height * 6, wall)]);
    for (const item of items) item.el.style.transform = `translate(${item.body.position.x - item.w / 2}px,${item.body.position.y - item.h / 2}px) rotate(${item.body.angle}rad)`;
  }

  function step() {
    for (const item of items) {
      const { tie } = item, end = Constraint.pointBWorld(tie);
      const x = end.x - tie.pointA.x, y = end.y - tie.pointA.y, far = Math.hypot(x, y) || 1, over = far - tie.length;
      // Un hilo tira pero no empuja: flojo no hace fuerza.
      tie.stiffness = over > 0 ? .12 : 0;
      // Si queda apoyada sobre otra con el hilo flojo, atraviesa y termina de caer.
      item.stuck = over < -12 && item.body.speed < 1.2 && !grab ? (item.stuck || 0) + STEP : 0;
      if (item.stuck > 700) { item.body.isSensor = true; item.stuck = 0; }
      // Recién con el hilo tenso empieza a chocar; su propio peso la endereza.
      if (over > 0 && item.body.isSensor && y > 0) item.body.isSensor = false;
      Body.setAngularVelocity(item.body, item.body.angularVelocity - Math.atan2(Math.sin(item.body.angle), Math.cos(item.body.angle)) * .0014);
      // La cuerda cede donde le tiran y rebota.
      const pull = Math.max(0, Math.min(over, 90)) * 1.1, s = STEP / 1000;
      item.vx += ((x / far * pull - item.dx) * 150 - item.vx * 7) * s; item.vy += ((y / far * pull - item.dy) * 150 - item.vy * 7) * s;
      item.dx += item.vx * s; item.dy += item.vy * s;
      tie.pointA.x = item.x + item.dx; tie.pointA.y = item.y + item.dy;
    }
    Engine.update(engine, STEP);
    for (const { body } of items) if (body.speed > 45) Body.setVelocity(body, { x: body.velocity.x * 45 / body.speed, y: body.velocity.y * 45 / body.speed });
  }

  // La cuerda pasa por todos los puntos de donde cuelgan las piezas.
  function drawLine(thickness, color) {
    const knots = [...items].sort((a, b) => a.x - b.x), count = line.length / 3, spread = width * .07;
    for (let i = 0; i < count; i++) {
      const x = -20 + (width + 40) * i / (count - 1);
      let sum = 0, dx = 0, dy = 0;
      for (const knot of knots) { const near = Math.exp(-(((x - knot.x) / spread) ** 2) * 2.2); sum += near; dx += near * knot.dx; dy += near * knot.dy; }
      const norm = Math.max(1, sum);
      line[i * 3] = x + dx / norm; line[i * 3 + 1] = lineY(x) + dy / norm;
    }
    stage.drawThread(line, thickness * 1.25, color);
  }

  // Punto de la cuerda dibujada en x, para que cada hilo nazca justo sobre ella.
  function onLine(x) {
    for (let i = 3; i < line.length; i += 3) if (line[i] >= x) {
      const t = (x - line[i - 3]) / (line[i] - line[i - 3] || 1);
      return line[i - 2] + (line[i + 1] - line[i - 2]) * t;
    }
    return lineY(x);
  }

  function drawRope({ tie }, thickness, color) {
    const a = tie.pointA, top = onLine(a.x), b = Constraint.pointBWorld(tie);
    const far = Math.hypot(b.x - a.x, b.y - top), slack = Math.sqrt(Math.max(0, tie.length ** 2 - far ** 2)) * .5;
    for (let i = 0; i < ROPE; i++) {
      const t = i / (ROPE - 1);
      rope[i * 3] = a.x + (b.x - a.x) * t;
      rope[i * 3 + 1] = top + (b.y - top) * t + slack * 4 * t * (1 - t) * .8;
    }
    stage.drawThread(rope, thickness, color);
  }

  const schedule = hilo.loop(section, dt => {
    if (!engine || !stage.begin()) return;
    if (dropped) for (rest = Math.min(rest + dt * 1000, 60); rest >= STEP; rest -= STEP) step();
    if (dropped) window.sonido?.cargar(Math.min(.75, Math.max(...items.map(item => Math.hypot(item.vx, item.vy))) / 900));
    const color = hilo.tinte;
    const thickness = Math.min(2.1, Math.max(1.4, width * .0014));
    drawLine(thickness, color);
    for (const item of items) {
      const { x, y } = item.body.position;
      item.el.style.transform = `translate(${x - item.w / 2}px,${y - item.h / 2}px) rotate(${item.body.angle}rad)`;
      if (dropped) drawRope(item, thickness, color);
    }
  });

  /* Agarrar, lanzar y empujar */
  const local = event => { const box = section.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  function letGo() {
    if (!grab) return;
    Composite.remove(engine.world, grab.hand); grab = null; section.classList.remove('esta-lanzando');
  }
  let lastX = 0, lastY = 0;
  for (const el of pieces) {
    el.addEventListener('pointerdown', event => {
      if (grab || !event.isPrimary || event.button) return;
      const { body } = items[pieces.indexOf(el)], at = local(event);
      const hand = Constraint.create({ pointA: at, bodyB: body, pointB: { x: at.x - body.position.x, y: at.y - body.position.y }, length: 0, stiffness: .09, damping: .06 });
      Composite.add(engine.world, hand);
      grab = { id: event.pointerId, hand }; el.setPointerCapture(event.pointerId);
      section.classList.add('esta-lanzando');
    });
    el.addEventListener('pointermove', event => { if (grab?.id === event.pointerId) grab.hand.pointA = local(event); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, event => { if (grab?.id === event.pointerId) letGo(); });
    // El cursor empuja las piezas al pasar.
    el.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || grab || !dropped) return;
      const { body } = items[pieces.indexOf(el)], push = value => Math.max(-7, Math.min(7, value * .35));
      Body.setVelocity(body, { x: body.velocity.x + push(event.clientX - lastX), y: body.velocity.y + push(event.clientY - lastY) * .5 });
    });
    el.addEventListener('dragstart', event => event.preventDefault());
  }
  section.addEventListener('pointermove', event => { lastX = event.clientX; lastY = event.clientY; }, { passive: true });

  // Al hacer scroll todo se mece un poco.
  let lastScroll = scrollY;
  addEventListener('scroll', () => {
    const moved = Math.max(-60, Math.min(60, scrollY - lastScroll)); lastScroll = scrollY;
    if (dropped) items.forEach(({ body }, i) => Body.setVelocity(body, { x: body.velocity.x + moved * .012 * (i % 2 ? 1 : -1), y: body.velocity.y - moved * .03 }));
  }, { passive: true });

  function stop() { section.classList.remove('con-hilos'); letGo(); engine = null; for (const el of pieces) el.style.transform = ''; }
  canvas.addEventListener('webglcontextlost', stop);
  reduced.addEventListener('change', () => { if (reduced.matches) stop(); else { section.classList.add('con-hilos'); build(true); dropped = true; schedule(); } });

  section.classList.add('con-hilos');
  build(false);
  document.fonts.ready.then(() => { if (!dropped && engine) build(false); });
  new ResizeObserver(() => {
    if (engine && (section.clientWidth !== width || Math.abs(section.clientHeight - height) > 120)) { build(dropped); schedule(); }
  }).observe(section);
  const arrival = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    dropped = true; arrival.disconnect(); schedule();
  }, { rootMargin: '0px 0px -45% 0px' });
  arrival.observe(section);
})();
