/* El hilo: una hebra roja que empieza como el vapor del café de la carga, sostienen dos manos en el hero y que
   se desata, con el scroll, a lo largo de las cuatro etapas del proceso.
   En servicios toma una forma distinta para cada tema y en el contacto recorre la ruta real de Ciudad del Este hasta el formulario. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ── Render ─────────────────────────────── */
  const THREAD = {
    vertex: `attribute vec3 position; attribute vec2 ribbon; uniform vec2 view; varying vec2 vRibbon; varying float vDepth;
      void main(){ vRibbon=ribbon; vDepth=position.z;
        gl_Position=vec4(position.x/view.x*2.-1.,1.-position.y/view.y*2.,-position.z/2400.,1.); }`,
    fragment: `precision highp float; varying vec2 vRibbon; varying float vDepth; uniform vec2 trim; uniform vec3 color; uniform float radius;
      void main(){
        if(vRibbon.y<trim.x||vRibbon.y>trim.y) discard;
        float v=vRibbon.x, body=sqrt(max(0.,1.-v*v));
        float ply=.5+.5*sin(vRibbon.y/radius*1.15+v*2.4);
        float light=mix(.34,1.12,body)*mix(.74,1.08,ply)*(1.+clamp(vDepth/420.,-.5,.22));
        gl_FragColor=vec4(color*light+vec3(.16,.10,.08)*pow(body,6.)*ply,1.); }`,
  };
  const HAND = {
    vertex: `attribute vec3 position; attribute vec3 normal;
      uniform vec2 view,origin; uniform float size,extent,mirror,angle,yaw,gather,ratio,mask,clock; varying float vLight;
      void main(){
        vec3 p=position*extent, n=normal;
        float seed=fract(sin(dot(position.xy,vec2(127.1,311.7)))*43758.5);
        p+=n*(1.-gather)*(.25+1.6*seed)+vec3(0.,.012*sin(clock*.9+p.x*2.),0.);
        mat2 turn=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw)); p.xz=turn*p.xz; n.xz=turn*n.xz;
        p.x*=mirror; n.x*=mirror;
        mat2 roll=mat2(cos(angle),sin(angle),-sin(angle),cos(angle)); p.xy=roll*p.xy; n.xy=roll*n.xy;
        vec2 at=origin+vec2(p.x,-p.y)*size;
        gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,-(p.z*size-mask*size*.13)/2400.,1.);
        float rim=1.-abs(n.z), key=max(0.,dot(n,normalize(vec3(-.25*mirror,.8,.45))));
        float near=exp(-dot(p,p)*7.);
        vLight=clamp(.32+.75*rim*rim+.85*key*key+near*.4,0.,1.)*gather*smoothstep(-.04,.1,n.z)*(.65+.35*seed);
        gl_PointSize=(mask>.5 ? size*.07 : (n.z<-.04 ? 0. : 1.7+1.1*seed))*ratio; }`,
    fragment: `precision mediump float; varying float vLight;
      void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard;
        gl_FragColor=vec4(.96,.92,.86,vLight*(1.-smoothstep(.25,.5,d))); }`,
  };

  // Color vivo de los hilos: js/clima.js lo cambia con cada capítulo.
  const tinte = [.898, .282, .302];

  function createStage(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return null;
    function build({ vertex, fragment }) {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
      const uniforms = {};
      for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--;) {
        const { name } = gl.getActiveUniform(program, i);
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    }
    const thread = build(THREAD);
    if (!thread) return null;
    const threadBuffer = gl.createBuffer();
    let hand, handBuffer, geometry, strip = new Float32Array(0);
    const stage = { width: 0, height: 0, ratio: 1 };

    function attribute(program, name, size, type, normalized, stride, offset) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, type, normalized, stride, offset);
    }
    stage.loadHands = source => {
      hand = build(HAND);
      const binary = atob(source.data), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      geometry = source; handBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, handBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    };
    stage.begin = () => {
      stage.ratio = Math.min(devicePixelRatio, 2);
      stage.width = canvas.clientWidth; stage.height = canvas.clientHeight;
      const w = Math.round(stage.width * stage.ratio), h = Math.round(stage.height * stage.ratio);
      if (!w || !h) return false;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      return true;
    };
    stage.drawHand = (index, options) => {
      if (!hand) return;
      gl.useProgram(hand.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, handBuffer);
      attribute(hand.program, 'position', 3, gl.SHORT, true, 10, 0);
      attribute(hand.program, 'normal', 3, gl.BYTE, true, 10, 6);
      const u = hand.uniforms;
      gl.uniform2f(u.view, stage.width, stage.height);
      gl.uniform2f(u.origin, options.x, options.y);
      gl.uniform1f(u.extent, geometry.extent); gl.uniform1f(u.ratio, stage.ratio);
      for (const name of ['size', 'mirror', 'angle', 'yaw', 'gather', 'clock']) gl.uniform1f(u[name], options[name]);
      const first = index * geometry.points;
      // Una pasada solo de profundidad hace que la mano sea sólida y no un velo.
      if (options.gather > .98) {
        gl.colorMask(false, false, false, false);
        gl.uniform1f(u.mask, 1); gl.drawArrays(gl.POINTS, first, geometry.points);
        gl.colorMask(true, true, true, true);
      }
      gl.depthMask(false);
      gl.uniform1f(u.mask, 0); gl.drawArrays(gl.POINTS, first, geometry.points);
      gl.depthMask(true);
    };
    // path: [x, y, z, …] en píxeles CSS. radius: grosor, o [inicial, final]. from/to: fracción visible de la hebra.
    stage.drawThread = (path, radius, color, from = 0, to = 1) => {
      const count = path.length / 3, [thin, thick] = Array.isArray(radius) ? radius : [radius, radius];
      if (strip.length < count * 10) strip = new Float32Array(count * 10);
      let length = 0;
      for (let i = 0; i < count; i++) {
        const p = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(count - 1, i + 1) * 3;
        let nx = path[a + 1] - path[b + 1], ny = path[b] - path[a];
        const l = Math.hypot(nx, ny) || 1, size = mix(thin, thick, i / (count - 1)); nx *= size / l; ny *= size / l;
        if (i) length += Math.hypot(path[p] - path[p - 3], path[p + 1] - path[p - 2], path[p + 2] - path[p - 1]);
        strip.set([path[p] + nx, path[p + 1] + ny, path[p + 2], 1, length,
          path[p] - nx, path[p + 1] - ny, path[p + 2], -1, length], i * 10);
      }
      gl.useProgram(thread.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, threadBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, strip.subarray(0, count * 10), gl.DYNAMIC_DRAW);
      attribute(thread.program, 'position', 3, gl.FLOAT, false, 20, 0);
      attribute(thread.program, 'ribbon', 2, gl.FLOAT, false, 20, 12);
      gl.uniform2f(thread.uniforms.view, stage.width, stage.height);
      gl.uniform2f(thread.uniforms.trim, from * length, to * length);
      gl.uniform1f(thread.uniforms.radius, (thin + thick) / 2);
      gl.uniform3fv(thread.uniforms.color, color);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count * 2);
    };
    return stage;
  }

  /* ── El nudo ────────────────────────────────
     La hebra va de A a B y en el medio da `turns` vueltas a un ovillo.
     Bajar las vueltas la desenrolla de verdad: con cero queda una recta. */
  function knot(out, offset, count, a, b, { turns, radius, centerX, centerY, sag = 0, spin = 0, tilt = 0, wave = 0 }) {
    const size = radius * Math.min(1, turns * 1.4), hold = Math.min(1, turns * 1.4);
    const cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1), t = clamp((u - .14) / .72);
      const inside = smooth(0, .2, t) * smooth(1, .8, t);
      const turn = Math.PI * 2 * turns * (t - .5);
      const r = size * (1 + .16 * Math.sin(turn * .61 + 1)) * inside;
      const p1 = turn * .31, p2 = turn * .17;
      let x = Math.cos(turn), y = Math.sin(turn), z = 0;
      [y, z] = [y * Math.cos(p1), y * Math.sin(p1)];
      [x, z] = [x * Math.cos(p2) + z * Math.sin(p2), z * Math.cos(p2) - x * Math.sin(p2)];
      [x, z] = [x * cs + z * ss, z * cs - x * ss];
      [y, z] = [y * ct - z * st, y * st + z * ct];
      const pull = inside * hold, arc = Math.sin(Math.PI * u), k = (offset + i) * 3;
      out[k] = mix(mix(a[0], b[0], u), centerX, pull) + x * r;
      out[k + 1] = mix(mix(a[1], b[1], u) + sag * arc, centerY, pull) + y * r + wave * arc;
      out[k + 2] = z * r;
    }
    soften(out, offset, count, Math.round(count * .011));
  }

  // Una hebra real no hace esquinas: dos medias móviles redondean los giros cerrados.
  function soften(out, offset, count, reach) {
    const span = reach * 2 + 1, line = new Float32Array(count);
    for (let pass = 0; pass < 2; pass++) for (let axis = 0; axis < 3; axis++) {
      for (let i = 0; i < count; i++) line[i] = out[(offset + i) * 3 + axis];
      let sum = 0;
      for (let i = 0; i < span; i++) sum += line[i];
      for (let i = reach; i < count - reach; i++) {
        out[(offset + i) * 3 + axis] = sum / span;
        if (i + reach + 1 < count) sum += line[i + reach + 1] - line[i - reach];
      }
    }
  }

  function loop(element, draw) {
    let visible = false, frame = 0, previous = 0;
    function tick(now) {
      frame = 0;
      const dt = previous ? Math.min(now - previous, 60) / 1000 : 0;
      previous = now;
      draw(dt);
      if (!reduced.matches) schedule();
    }
    function schedule() { if (visible && !document.hidden && !frame) frame = requestAnimationFrame(tick); }
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; previous = 0; schedule(); }).observe(element);
    document.addEventListener('visibilitychange', () => { previous = 0; schedule(); });
    addEventListener('resize', schedule);
    addEventListener('clima', schedule);
    reduced.addEventListener('change', schedule);
    return schedule;
  }

  function trackPointer(element) {
    const pointer = { x: 0, y: 0, easeX: 0, easeY: 0 };
    element.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = event.clientY / innerHeight * 2 - 1;
    }, { passive: true });
    pointer.step = dt => {
      const ease = 1 - Math.exp(-4 * dt);
      pointer.easeX += (pointer.x - pointer.easeX) * ease; pointer.easeY += (pointer.y - pointer.easeY) * ease;
    };
    return pointer;
  }

  /* ── Física ───────────────────────────────
     Una cuerda de pocos nudos guarda cuánto se aparta la hebra de su lugar.
     Sobre ella viaja la onda; la forma dibujada (manos, nudo, scroll) sigue debajo. */
  function createString(count, anchors) {
    const NODES = 60, SPEED = 360, HOME = 260, LOSS = 2.6, BLUR = 26, STEP = 1 / 480;
    const dx = new Float32Array(NODES), dy = new Float32Array(NODES), vx = new Float32Array(NODES), vy = new Float32Array(NODES);
    const shift = new Float32Array(count * 3), home = new Float32Array(NODES).fill(HOME);
    for (const point of anchors) home[Math.round(point / (count - 1) * (NODES - 1))] = 5200;
    let rest = 0, awake = false;
    const string = {
      nodeAt: point => clamp(Math.round(point / (count - 1) * (NODES - 1)), 1, NODES - 2),
      pointAt: node => Math.round(node / (NODES - 1) * (count - 1)),
      pluck(node, x, y) {
        for (let i = Math.max(1, node - 3); i <= Math.min(NODES - 2, node + 3); i++) {
          const fall = Math.exp(-((i - node) ** 2) / 3); vx[i] += x * fall; vy[i] += y * fall;
        }
        awake = true;
      },
      // held: { node, x, y } con el desplazamiento que impone la mano del visitante.
      step(dt, held) {
        if (held) awake = true;
        if (!awake) return;
        for (rest = Math.min(rest + dt, .06); rest >= STEP; rest -= STEP) {
          for (const [d, v] of [[dx, vx], [dy, vy]]) {
            for (let i = 1; i < NODES - 1; i++) {
              const bend = d[i - 1] + d[i + 1] - 2 * d[i], drag = v[i - 1] + v[i + 1] - 2 * v[i];
              v[i] += (SPEED * SPEED * bend - home[i] * d[i] - LOSS * v[i] + BLUR * drag) * STEP;
            }
            for (let i = 1; i < NODES - 1; i++) d[i] += v[i] * STEP;
          }
          if (held) { dx[held.node] = held.x; dy[held.node] = held.y; vx[held.node] = vy[held.node] = 0; }
        }
        let energy = 0;
        for (let i = 0; i < NODES; i++) energy = Math.max(energy, Math.abs(dx[i]), Math.abs(dy[i]), Math.abs(vx[i]) * .05, Math.abs(vy[i]) * .05);
        if (!held && energy < .05) { awake = false; for (const list of [dx, dy, vx, vy]) list.fill(0); }
      },
      apply(path) {
        if (!awake) return;
        for (let i = 0; i < count; i++) {
          const at = i / (count - 1) * (NODES - 1), a = Math.min(NODES - 2, Math.floor(at)), t = at - a;
          shift[i * 3] = mix(dx[a], dx[a + 1], t); shift[i * 3 + 1] = mix(dy[a], dy[a + 1], t);
        }
        soften(shift, 0, count, 9);
        for (let i = 0; i < count * 3; i++) path[i] += shift[i];
      },
    };
    return string;
  }

  // Valor que persigue su meta y se pasa un poco antes de quedarse quieto.
  function springy(stiffness, loss) {
    let value = 0, speed = 0;
    return (goal, dt) => {
      for (let left = dt; left > 0; left -= .008) {
        const step = Math.min(left, .008);
        speed += ((goal - value) * stiffness - speed * loss) * step; value += speed * step;
      }
      return value;
    };
  }

  /* ── Hero ───────────────────────────────── */
  function initHero() {
    const intro = document.getElementById('inicio');
    const frameBox = intro.querySelector('.hero-stage');
    const canvas = intro.querySelector('.hero-hilo');
    const left = document.getElementById('hero-tear-left'), right = document.getElementById('hero-tear-right');
    const seam = document.getElementById('hero-tear-seam');
    const loader = document.querySelector('.coffee-intro');
    const edge = [[.512, 0], [.519, .09], [.502, .19], [.515, .24], [.492, .37], [.505, .42],
      [.487, .52], [.507, .61], [.495, .69], [.522, .81], [.51, .9], [.53, 1]];
    seam.setAttribute('points', edge.map(point => point.join(',')).join(' '));

    const stage = createStage(canvas);
    if (stage && window.handGeometry) stage.loadHands(window.handGeometry);
    delete window.handGeometry;
    canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });

    const pointer = trackPointer(document.documentElement);
    const TAIL = 90, MIDDLE = 1000, path = new Float32Array((TAIL * 2 + MIDDLE) * 3);
    const COUNT = TAIL * 2 + MIDDLE, cup = loader?.querySelector('.cup-body');
    let clock = 0, entrance = 0, lastProgress;
    let steam = 0, brewStart = 0, rimX = 0, rimY = 0, rise = 0; // steam: cuánto subió el vapor; cero si la carga no se vio aquí.

    /* Agarrar el hilo */
    const string = createString(COUNT, [TAIL, TAIL + MIDDLE]), sequence = intro.parentElement, page = document.documentElement;
    const give = { lx: springy(130, 9), ly: springy(130, 9), rx: springy(130, 9), ry: springy(130, 9), tight: springy(170, 9) };
    let held = null, playable = false, reach = 1;

    function nearest(x, y, limit) {
      const box = canvas.getBoundingClientRect(); x -= box.left; y -= box.top;
      let best = limit * limit, found = -1;
      for (let i = 0; i < COUNT; i++) {
        const away = (path[i * 3] - x) ** 2 + (path[i * 3 + 1] - y) ** 2;
        if (away < best) { best = away; found = i; }
      }
      return found;
    }
    const free = event => playable && !event.target.closest?.('dialog,.site-header,.agenda-launch');
    function letGo() {
      if (!held) return;
      held = null; page.classList.remove('hilo-tirando');
      // El clic que sigue a soltar no debe activar lo que hay debajo.
      const swallow = event => { event.preventDefault(); event.stopPropagation(); };
      addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', swallow, true), 60);
    }
    addEventListener('pointerdown', event => {
      if (held || !event.isPrimary || event.button || !free(event)) return;
      const point = nearest(event.clientX, event.clientY, event.pointerType === 'mouse' ? 24 : 40);
      if (point < 0) return;
      event.stopPropagation();
      const node = string.nodeAt(point), at = string.pointAt(node) * 3;
      held = { id: event.pointerId, node, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY,
        // La diferencia con el nodo más cercano se conserva para que la hebra no salte al tocarla.
        offX: path[at] - event.clientX, offY: path[at + 1] - event.clientY };
      page.classList.remove('hilo-cerca'); page.classList.add('hilo-tirando');
      intro.classList.add('hilo-probado');
    }, true);
    let lastX = 0, lastY = 0;
    addEventListener('pointermove', event => {
      if (held) { if (event.pointerId === held.id) { held.x = event.clientX; held.y = event.clientY; } return; }
      if (event.pointerType !== 'mouse') return;
      const moveX = event.clientX - lastX, moveY = event.clientY - lastY;
      lastX = event.clientX; lastY = event.clientY;
      const point = free(event) ? nearest(lastX, lastY, 24) : -1;
      page.classList.toggle('hilo-cerca', point >= 0);
      // Rozarla también la hace sonar.
      if (point >= 0 && !event.buttons) string.pluck(string.nodeAt(point), clamp(moveX, -30, 30) * 9, clamp(moveY, -30, 30) * 9);
    }, { passive: true });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, event => { if (event.pointerId === held?.id) letGo(); });
    addEventListener('blur', letGo);
    addEventListener('mousedown', event => { if (held) event.preventDefault(); }, true);
    sequence.addEventListener('touchstart', event => { if (held) event.preventDefault(); }, { passive: false });

    // El vapor sube desde la taza y, al terminar la carga, cada punto viaja a su lugar en la portada.
    function pour() {
      const travel = clamp(entrance / .72);
      if (!steam || travel === 1) return;
      for (let i = 0; i < COUNT; i++) {
        const t = i / (COUNT - 1), k = i * 3, s = smooth(0, 1, travel * 1.4 - (1 - t) * .4);
        const curl = Math.sin(t * 10 - clock * 1.7) * .13 * smooth(0, .3, t) + Math.sin(t * 4.3 - clock) * .07 * t;
        path[k] = mix(rimX + curl * rise, path[k], s);
        path[k + 1] = mix(rimY - t * rise, path[k + 1], s);
        path[k + 2] *= s;
      }
      soften(path, 0, COUNT, Math.round(46 * Math.sin(Math.PI * travel) ** .7));
    }

    function tear(progress) {
      // Primero se tensa el hilo; la grieta baja y recién entonces se abre.
      const drawn = smooth(.08, .34, progress), open = clamp((progress - .3) / .7) ** 1.7;
      if (progress !== lastProgress) {
        lastProgress = progress;
        const gap = y => .002 * clamp((drawn - y) / .08);
        const outline = side => edge.map(([x, y]) =>
          (side < 0 ? (x - gap(y)) * (1 - open) : 1 - (1 - x - gap(y)) * (1 - open)).toFixed(5) + ',' + y).join(' ');
        left.setAttribute('points', `0,0 ${outline(-1)} 0,1`);
        right.setAttribute('points', `1,0 ${outline(1)} 1,1`);
        seam.style.clipPath = `inset(0 0 ${(1 - drawn) * 100}% 0)`;
        intro.style.setProperty('--hero-seam-opacity', 1 - smooth(.3, .42, progress));
        intro.style.setProperty('--hero-split', (open * 60).toFixed(3) + 'vw');
      }
      return open;
    }

    const ready = () => loader?.dispatchEvent(new Event('hilo-listo'));
    if (!stage) ready();
    // Al recargar más abajo la portada no se ve: no hay vapor que esperar.
    if (loader?.open) new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) ready(); }).observe(frameBox);

    const schedule = loop(frameBox, dt => {
      const still = reduced.matches;
      const travel = intro.offsetHeight - frameBox.offsetHeight;
      const progress = still ? 0 : clamp(-intro.getBoundingClientRect().top / Math.max(1, travel));
      const open = tear(progress);
      if (!stage || !stage.begin()) return;
      clock += dt; pointer.step(dt);
      const loading = Boolean(loader?.open) && !loader.classList.contains('is-leaving');
      const brewing = loading && !still && progress === 0 && !canvas.hidden;
      if (loading) loader.classList.toggle('con-hilo', brewing);
      if (still) entrance = 1; else if (!loading) entrance = Math.min(1, entrance + dt / (progress > .02 ? .7 : 2.6));

      const { width: w, height: h } = stage;
      if (brewing) {
        const box = cup.getBoundingClientRect(), base = canvas.getBoundingClientRect();
        rimX = box.left + box.width / 2 - base.left; rimY = box.top + 3 - base.top;
        rise = Math.min(h * .36, rimY * .78); // Reloj real: si el equipo va lento, la espera no se alarga.
        brewStart ||= performance.now();
        steam = Math.min(1, (performance.now() - brewStart) / 1250 + .001);
        if (steam > .92) ready();
      } else if (loading) { steam = brewStart = 0; ready(); }
      const wide = w > h * .9;
      const size = wide ? Math.min(w * .165, h * .3) : Math.min(w * .36, h * .19);
      const handL = wide ? [w * .335, h * .7] : [w * .45, h * .45];
      const handR = wide ? [w * .665, h * .62] : [w * .57, h * .76];
      const breath = still ? 0 : Math.sin(clock * .7) * size * .025;
      const away = open * (Math.max(handL[0], w - handR[0]) + size * 1.1);
      const taut = smooth(0, .3, progress);
      handL[0] -= away + taut * size * .12; handR[0] += away + taut * size * .12;
      handL[1] += breath; handR[1] -= breath;

      playable = !still && !canvas.hidden && entrance > .8 && progress < .12;
      intro.classList.toggle('hilo-suelto', playable);
      if (!playable) { page.classList.remove('hilo-cerca'); letGo(); }
      // Las manos ceden hacia donde se tira, más la que está más cerca.
      reach = Math.min(w, h) * .75;
      const pullX = held ? held.x - held.startX : 0, pullY = held ? held.y - held.startY : 0;
      const side = held ? clamp((string.pointAt(held.node) - TAIL) / MIDDLE) : .5, strain = clamp(Math.hypot(pullX, pullY) / reach);
      const yields = distance => size * .34 * Math.tanh(distance / reach * 1.6);
      handL[0] += give.lx(yields(pullX) * (1.3 - side), dt); handL[1] += give.ly(yields(pullY) * (1.3 - side), dt);
      handR[0] += give.rx(yields(pullX) * (.3 + side), dt); handR[1] += give.ry(yields(pullY) * (.3 + side), dt);
      const tight = give.tight(strain, dt);

      const gather = smooth(0, .62, entrance);
      const hand = { size, gather, clock: still ? 0 : clock, yaw: pointer.easeX * .16 };
      if (gather > 0) {
        stage.drawHand(0, { ...hand, x: handL[0], y: handL[1], mirror: 1, angle: (wide ? .16 : .1) + pointer.easeY * -.03 });
        stage.drawHand(1, { ...hand, x: handR[0], y: handR[1], mirror: -1, angle: (wide ? -.1 : -.14) + pointer.easeY * .03 });
      }

      const radius = wide ? clamp(w * .0021, 2.2, 3.6) : 2;
      for (let i = 0; i < TAIL; i++) {
        const t = i / (TAIL - 1), sway = Math.sin(t * 5 + clock * .5) * size * .07 * Math.sin(Math.PI * t);
        // En vertical la punta izquierda sale por el costado para no cruzar la frase.
        if (wide) path.set([handL[0] - size * .22 * (1 - t) ** 1.6 + sway, mix(h + 40, handL[1], t), 0], i * 3);
        else path.set([mix(-30, handL[0], t), handL[1] + size * 1.15 * (1 - t) ** .6 * (1 - t * .3) + sway, 0], i * 3);
        path.set([handR[0] + size * .22 * t ** 1.6 - sway, mix(handR[1], h + 40, t), 0], (TAIL + MIDDLE + i) * 3);
      }
      knot(path, TAIL, MIDDLE, handL, handR, {
        turns: 4.6 * (1 - taut) ** 1.35,
        radius: (wide ? Math.min(w * .062, h * .115) : Math.min(w * .15, h * .075)) * (1 - .5 * tight),
        centerX: (handL[0] + handR[0]) / 2 + pointer.easeX * 10,
        centerY: (handL[1] + handR[1]) / 2 + size * (wide ? .16 : -.08) + pointer.easeY * 8,
        sag: size * .34 * (1 - taut) * (1 - .8 * tight), spin: clock * .16 + pointer.easeX * .5, tilt: .35 + pointer.easeY * .3,
      });
      pour();
      if (held) {
        const at = string.pointAt(held.node) * 3;
        const x = held.x + held.offX - path[at], y = held.y + held.offY - path[at + 1];
        // Cuanto más lejos, más resiste.
        const far = Math.hypot(x, y) || 1, limit = reach * 1.5, soft = limit * Math.tanh(far / limit) / far;
        string.step(dt, { node: held.node, x: x * soft, y: y * soft });
      } else string.step(dt);
      string.apply(path);
      stage.drawThread(path, radius * (1 - .22 * clamp(tight)), [.86, .16, .2], smooth(.66, 1, progress),
        steam ? mix(smooth(0, 1, steam), 1, smooth(0, .5, entrance)) : loading ? 0 : smooth(.3, 1, entrance));
    });

    // «Sobre mí» queda fijo debajo del hero: su enlace va a donde termina la apertura y el texto ya se lee.
    hilo.irASobreMi = behavior => {
      const top = intro.getBoundingClientRect().top + scrollY + intro.offsetHeight - frameBox.offsetHeight;
      const sewing = document.querySelector('.con-costura') ? frameBox.offsetHeight * .5 : 0;
      scrollTo({ top: reduced.matches ? document.getElementById('sobre-mi').getBoundingClientRect().top + scrollY : top + sewing, behavior });
    };
    document.addEventListener('click', event => {
      if (reduced.matches || !event.target.closest('a[href="#sobre-mi"]')) return;
      event.preventDefault();
      hilo.irASobreMi('smooth');
      document.getElementById('sobre-mi').focus({ preventScroll: true });
    });

    function syncMotion() { intro.classList.toggle('is-tearing', !reduced.matches); lastProgress = undefined; schedule(); }
    reduced.addEventListener('change', syncMotion);
    syncMotion();
    loader?.addEventListener('close', schedule, { once: true });
  }

  /* ── Servicios ──────────────────────────── */
  // Cada forma devuelve [x, y, z] para t de 0 a 1, en un espacio de radio 1 con y hacia abajo.
  const TAU = Math.PI * 2;
  const FORMS = {
    // Una sola hebra que vuelve sobre sí misma.
    espiral(t) { const a = t * TAU * 3.6, r = .1 + .9 * t; return [r * Math.cos(a), r * Math.sin(a), .5 * (1 - t) - .2]; },
    // Dos aros enlazados con el mismo hilo.
    enlace(t) {
      const side = t < .5 ? -1 : 1, r = .62, c = .36, meet = Math.acos(c / r);
      // Ambos aros parten del cruce de arriba y pasan por delante y por detrás en el de abajo.
      const a = (t < .5 ? t : 1 - t) * 2 * TAU * .985, angle = -meet + a;
      return [side * (c - r * Math.cos(angle)), r * Math.sin(angle), side * .3 * Math.sin(a / 2) * Math.sin(a + 1.2)];
    },
    ovillo(t) {
      const a = t * TAU * 11, b = a * .31, c = a * .173, r = .86 + .13 * Math.sin(a * .61);
      const x = Math.cos(a), y = Math.sin(a) * Math.cos(b), z = Math.sin(a) * Math.sin(b);
      return [r * (x * Math.cos(c) + z * Math.sin(c)), r * y, r * (z * Math.cos(c) - x * Math.sin(c))];
    },
    // Dos lugares lejanos, cada uno con su espiral, en la misma hebra (espiral de Euler).
    distancia(t) {
      const end = (t - .5) * 6.6, n = Math.ceil(Math.abs(end) * 45) + 1, step = end / n;
      let x = 0, y = 0;
      for (let i = 0; i < n; i++) { const u = (i + .5) * step, a = u * u * Math.PI / 2; x += Math.cos(a) * step; y += Math.sin(a) * step; }
      return [(x + y) * 1.02, (x - y) * 1.02, .22 * Math.sin(t * TAU)];
    },
    // Oleadas grandes que con el tiempo se vuelven más suaves. (Evitar aquí lazos o hebras que cuelguen.)
    olas(t) {
      const swell = .74 * (1 - t) ** 1.25 * smooth(0, .12, t) + .035;
      return [(t - .5) * 2.3, Math.sin(t * TAU * 4.5) * swell, Math.cos(t * TAU * 4.5) * swell * .55];
    },
    flor(t) { const a = t * TAU, r = .32 + .66 * Math.abs(Math.cos(a * 3)) ** .8; return [r * Math.cos(a), r * Math.sin(a), .26 * Math.sin(a * 6)]; },
    resorte(t) {
      const a = t * TAU * 11, squeeze = t + .05 * Math.sin(t * TAU * 2);
      return [(squeeze - .5) * 1.75 + Math.sin(a) * .2, Math.cos(a) * .52, Math.sin(a) * .42];
    },
    // Vueltas pesadas abajo, y una punta que encuentra la salida hacia arriba.
    peso(t) {
      const s = Math.min(1, t / .76), a = s * TAU * 5, r = .06 + .6 * Math.sqrt(s), out = clamp((t - .76) / .24);
      return [-.3 + r * Math.cos(a) + out * .85, .48 + r * Math.sin(a) * .34 - .95 * out ** 1.9 + .1 * Math.sin(out * Math.PI), r * Math.sin(a) * .6];
    },
  };

  function initServices() {
    const section = document.getElementById('servicios');
    const items = [...section.querySelectorAll('.service-list details')];
    const home = section.querySelector('.service-knot'), canvas = home.querySelector('canvas');

    // Al abrir un tema se cierra el anterior: el título tocado no debe saltar de lugar.
    for (const item of items) item.firstElementChild.addEventListener('click', () => {
      const before = item.getBoundingClientRect().top;
      requestAnimationFrame(() => {
        scrollBy({ top: item.getBoundingClientRect().top - before, behavior: 'instant' });
        // Si el contenido quedó bajo el borde, sube lo justo para leerlo sin perder el título.
        const box = item.getBoundingClientRect(), hidden = box.bottom - innerHeight + 24;
        if (item.open && hidden > 0) scrollBy({ top: Math.min(hidden, box.top - 88), behavior: reduced.matches ? 'instant' : 'smooth' });
      });
    });

    const stage = createStage(canvas);
    if (!stage) { home.hidden = true; return; }
    canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });

    const COUNT = 1600, path = new Float32Array(COUNT * 3), points = new Float32Array(COUNT * 3), origin = new Float32Array(COUNT * 3);
    const shapes = {};
    for (const [name, form] of Object.entries(FORMS)) {
      const shape = shapes[name] = new Float32Array(COUNT * 3);
      for (let i = 0; i < COUNT; i++) shape.set(form(i / (COUNT - 1)), i * 3);
      soften(shape, 0, COUNT, 5);
    }
    let shown = items.find(item => item.open)?.dataset.nudo ?? 'espiral', change = 1, clock = 0;
    points.set(shapes[shown]);
    const pointer = trackPointer(section);

    const schedule = loop(section, dt => {
      if (!stage.begin()) return;
      if (!reduced.matches) clock += dt;
      pointer.step(dt);
      change = reduced.matches ? 1 : Math.min(1, change + dt / 1.25);
      const shape = shapes[shown];
      const yaw = Math.sin(clock * .38) * .38 + pointer.easeX * .4, tilt = .16 + pointer.easeY * .25;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
      const { width: w, height: h } = stage, size = Math.min(w * .4, h * .38);
      for (let i = 0; i < COUNT; i++) {
        // El cambio corre a lo largo de la hebra, como si alguien tirara de la punta.
        const t = smooth(0, 1, change * 1.7 - i / COUNT * .7), k = i * 3;
        const x = points[k] = mix(origin[k], shape[k], t), y = points[k + 1] = mix(origin[k + 1], shape[k + 1], t), z = points[k + 2] = mix(origin[k + 2], shape[k + 2], t);
        const rx = x * cy + z * sy, rz = z * cy - x * sy;
        path[k] = w / 2 + rx * size; path[k + 1] = h / 2 + (y * ct - rz * st) * size; path[k + 2] = (y * st + rz * ct) * size;
      }
      const radius = clamp(size * .0135, 1.9, 4);
      stage.drawThread(path, radius, tinte);
      // Las dos puntas del nudo, y hacia dónde siguen, para que js/union.js las continúe.
      const loose = (tip, inner) => { const x = path[tip * 3] - path[inner * 3], y = path[tip * 3 + 1] - path[inner * 3 + 1], l = Math.hypot(x, y) || 1; return [path[tip * 3] + x / l * size * .3, path[tip * 3 + 1] + y / l * size * .3]; };
      puntas.servicios = { canvas, radius, start: [path[0], path[1]], before: loose(0, 12), end: [path[COUNT * 3 - 3], path[COUNT * 3 - 2]], after: loose(COUNT - 1, COUNT - 13) };
    });

    function show(name) {
      if (!name || name === shown) return;
      origin.set(points); shown = name; change = 0; schedule();
    }
    const settle = () => show(items.find(item => item.open)?.dataset.nudo);

    // En pantallas angostas el nudo vive dentro del tema abierto.
    const wide = matchMedia('(min-width: 900px)');
    function place() {
      settle();
      const open = items.find(item => item.open);
      if (wide.matches) home.append(canvas);
      else if (open) open.querySelector('.service-body').prepend(canvas);
      schedule();
    }
    for (const item of items) {
      item.addEventListener('toggle', () => { if (item.open) place(); });
      item.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && wide.matches) show(item.dataset.nudo); });
      item.addEventListener('pointerleave', settle);
    }
    wide.addEventListener('change', place);
    place();
  }

  /* ── Proceso ──────────────────────────────
     Una frase viaja montada en la hebra: entra enredada en el nudo y sale legible por la izquierda. */
  function initProcess() {
    const section = document.getElementById('proceso');
    // La hebra se dibuja en el lienzo común de js/union.js.
    const { stage, canvas } = union, scene = section.querySelector('.proceso-escena'), board = section.querySelector('.frase-letras');
    const roomy = matchMedia('(min-height: 540px) and (prefers-reduced-motion: no-preference)');
    if (!stage) return;

    const letters = [];
    for (const char of section.querySelector('.frase').textContent.trim()) {
      const el = document.createElement('span');
      el.textContent = char; if (char !== ' ') board.append(el);
      letters.push({ el, char, width: 0 });
    }
    const pointer = trackPointer(section), COUNT = 2200;
    const path = new Float32Array(COUNT * 3), arc = new Float32Array(COUNT);
    let clock = 0, eased, lineY = 0, lastY = null, pluck = 0, pluckTime = 0, loose = 1, size = 0, total = 0;

    section.addEventListener('pointermove', event => {
      const y = event.clientY;
      // Con la hebra casi suelta, cruzarla con el cursor la hace vibrar con letras y todo.
      if (lastY !== null && loose < 1.2 && (lastY - lineY) * (y - lineY) < 0) { pluck = clamp(y - lastY, -40, 40); pluckTime = 0; }
      lastY = y;
    }, { passive: true });
    section.addEventListener('pointerleave', () => { lastY = null; });

    function measure() {
      size = parseFloat(getComputedStyle(board).fontSize); total = 0;
      for (const letter of letters) { letter.width = letter.char === ' ' ? size * .3 : letter.el.offsetWidth - size * .035; total += letter.width; }
    }

    const schedule = loop(section, dt => {
      if (!section.classList.contains('hilo-story')) return;
      const progress = clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - innerHeight));
      eased = eased === undefined ? progress : eased + (progress - eased) * (1 - Math.exp(-8 * dt));
      clock += dt; pluckTime += dt; pointer.step(dt);
      if (!total) measure();

      const w = scene.clientWidth, h = scene.clientHeight, wide = w > 768, p = clamp(eased / .93);
      const turns = 5.2 * (1 - clamp(p / .9)) ** 1.15, slack = Math.min(1, turns);
      const centerX = w * (wide ? .7 : .62), radius = (wide ? Math.min(w * .17, h * .3) : Math.min(w * .36, h * .2)) * mix(.8, 1, smooth(0, 4, turns));
      lineY = h * (wide ? .56 : .5); loose = turns;
      knot(path, 0, COUNT, [-40, lineY + h * .03 * slack], [w + 40, lineY - h * .06 * slack], {
        turns, centerX, centerY: lineY - h * .02 * slack, radius,
        sag: h * .02 * slack, spin: clock * .1 + pointer.easeX * .4, tilt: .3 + pointer.easeY * .3,
        wave: pluck * Math.exp(-pluckTime * 2.4) * Math.cos(pluckTime * 30) + Math.sin(clock * 1.1) * 3 * (1 - slack),
      });
      union.proceso = { path, scene, radius: wide ? clamp(w * .0022, 2.6, 4) : 2 };
      union.pintar?.();

      for (let i = 1; i < COUNT; i++) arc[i] = arc[i - 1] + Math.hypot(path[i * 3] - path[i * 3 - 3], path[i * 3 + 1] - path[i * 3 - 2]);
      const length = arc[COUNT - 1];
      let k = 1;
      const at = s => {
        if (s <= 0) return [path[0] + s, path[1]];
        if (s >= length) return [path[COUNT * 3 - 3] + s - length, path[COUNT * 3 - 2]];
        while (k < COUNT - 1 && arc[k] < s) k++;
        while (k > 1 && arc[k - 1] > s) k--;
        const t = (s - arc[k - 1]) / (arc[k] - arc[k - 1] || 1), a = k * 3 - 3, b = k * 3;
        return [mix(path[a], path[b], t), mix(path[a + 1], path[b + 1], t)];
      };
      // Dentro del nudo las letras se achican; al salir recuperan su tamaño.
      const gate = centerX - radius * 1.25 + 40, room = radius * .9;
      let s = mix(w * (wide ? .12 : .1) + 40, w * .955 + 40 - total, p);
      for (const letter of letters) {
        const scale = mix(1, .36, smooth(gate - room, gate + room * .6, s) * slack), step = letter.width * scale;
        if (letter.char !== ' ') {
          const [x, y] = at(s + step / 2), hidden = x < -size || x > w + size;
          if (hidden !== letter.hidden) { letter.hidden = hidden; letter.el.style.visibility = hidden ? 'hidden' : ''; }
          if (!hidden) {
            const [ax, ay] = at(s), [bx, by] = at(s + step);
            letter.el.style.transform = `translate(${(x - letter.width / 2 - size * .0175).toFixed(1)}px,${(y - size * .9).toFixed(1)}px) rotate(${Math.atan2(by - ay, bx - ax).toFixed(3)}rad) scale(${scale.toFixed(3)})`;
          }
        }
        s += step;
      }
    });

    const arrange = () => { section.classList.toggle('hilo-story', roomy.matches && !canvas.hidden); total = 0; schedule(); };
    canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; arrange(); });
    roomy.addEventListener('change', arrange);
    addEventListener('resize', () => { total = 0; });
    document.fonts.ready.then(() => { total = 0; });
    arrange();
  }

  /* ── Contacto ───────────────────────────── */
  function initContact() {
    const section = document.getElementById('contacto');
    const canvas = section.querySelector('.contacto-hilo');
    const map = section.querySelector('.city-map svg');
    const title = document.getElementById('contacto-titulo');
    const route = map.dataset.ruta.split(' ').map(pair => pair.split(',').map(Number));
    const stage = createStage(canvas);
    if (!stage) return;
    canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; map.style.removeProperty('--trazo'); });

    const COUNT = 900, path = new Float32Array(COUNT * 3);
    let eased, clock = 0;

    // Reparte puntos a distancia pareja sobre una línea quebrada.
    function resample(points) {
      const lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
      let k = 1;
      for (let i = 0; i < COUNT; i++) {
        const at = lengths.at(-1) * i / (COUNT - 1);
        while (k < points.length - 1 && lengths[k] < at) k++;
        const t = (at - lengths[k - 1]) / (lengths[k] - lengths[k - 1] || 1), a = points[k - 1], b = points[k];
        path[i * 3] = mix(a[0], b[0], t); path[i * 3 + 1] = mix(a[1], b[1], t); path[i * 3 + 2] = 0;
      }
    }

    loop(section, dt => {
      if (!stage.begin()) return;
      const box = section.getBoundingClientRect(), frame = map.getBoundingClientRect(), text = title.getBoundingClientRect();
      const wide = text.left > frame.right - 40;
      // Se completa cuando el mapa ya está centrado, sin depender del alto de la sección.
      const target = reduced.matches ? 1 : clamp((innerHeight * .8 - frame.top) / (innerHeight * .8 - Math.max(innerHeight * .16, (innerHeight - frame.height) * .5)));
      eased = eased === undefined || reduced.matches ? target : eased + (target - eased) * (1 - Math.exp(-5 * dt));
      if (!reduced.matches) clock += dt;

      const zoom = frame.width / 1000, left = frame.left - box.left, top = frame.top - box.top;
      const points = route.map(([x, y]) => [left + x * zoom, top + y * zoom]);
      points.unshift([-40, points[0][1] - 14]);
      const bridge = points.at(-1);
      if (wide) {
        // Cruza el puente, subraya «con calma» y termina en un rulo junto al título.
        const x0 = text.left - box.left, y0 = text.bottom - box.top + 16, x1 = x0 + text.width * 1.07, r = clamp(text.width * .07, 18, 28);
        for (let i = 1; i <= 40; i++) { const t = i / 40; points.push([mix(bridge[0], x0, t), mix(bridge[1], y0, t * t * (3 - 2 * t))]); }
        for (let i = 1; i <= 40; i++) { const t = i / 40; points.push([mix(x0, x1, t), y0 + Math.sin(t * 6.28 + clock * .6) * 3 * Math.sin(Math.PI * t)]); }
        for (let i = 1; i <= 30; i++) { const a = i / 30 * 6.6; points.push([x1 + Math.sin(a) * r * 1.15 + i * 1.6, y0 - (1 - Math.cos(a)) * r]); }
      } else points.push([stage.width + 40, bridge[1] - 10]);
      resample(points);
      soften(path, 0, COUNT, 5);

      const tip = Math.round(clamp(eased) * (COUNT - 1)) * 3;
      map.style.setProperty('--trazo', eased > .995 ? '130%' : ((path[tip] - left) / frame.width * 100).toFixed(1) + '%');
      stage.drawThread(path, wide ? clamp(stage.width * .0021, 2.4, 3.6) : 2.2, tinte, 0, eased);
      puntas.contacto = { wide, ready: eased > .98, end: [path[COUNT * 3 - 3], path[COUNT * 3 - 2]] };
    });
  }

  // js/costura.js y js/colgados.js dibujan sus hilos con el mismo render.
  const puntas = {}, lienzo = document.querySelector('.hilo-union');
  const union = { canvas: lienzo, stage: createStage(lienzo), proceso: null, pintar: null };
  window.hilo = { tinte, puntas, union, createStage, loop, trackPointer, soften, clamp, mix, smooth };

  initHero();
  initServices();
  initProcess();
  initContact();
})();
