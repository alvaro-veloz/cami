/* El sonido: música ambiental, la soga que cruje al tensarse y la aguja que cose.
   Cada audio es un bucle con medio segundo repetido a cada lado, para que la vuelta no se note.
   Cada módulo que dibuja una hebra avisa en cada cuadro cuánto se mueve el hilo; si dejan de avisar, se calla. */
(() => {
  const button = document.getElementById('sonidoBoton'), Context = window.AudioContext || window.webkitAudioContext;
  if (!button) return;
  if (!Context) { button.remove(); return; }
  const PAD = .5, MUSIC = .34;
  const LOOPS = { ambiente: 70, cuerda: 2.9, soga: 2.2, coser: 5.6, desliza: 6, lapiz: 5.4 };
  // Las bocinas de un teléfono no llegan a los graves: ahí la música sube de tono y de volumen.
  const phone = matchMedia('(hover:none) and (pointer:coarse)').matches;
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let audio, master, ear, hush, wanted = true;
  const voices = {}, files = {};
  try { wanted = localStorage.getItem('sonido') !== 'no'; } catch { /* sin almacenamiento, vale para esta visita */ }

  const bring = name => files[name] ??= fetch(`audio/${name}.mp3`).then(response => {
    if (!response.ok) throw new Error(`No se pudo cargar ${name}`);
    return response.arrayBuffer();
  }).catch(error => { delete files[name]; throw error; });

  async function load(name) {
    const data = await bring(name); delete files[name];
    // La forma con funciones también sirve en Safari antiguos.
    const buffer = await new Promise((done, fail) => audio.decodeAudioData(data, done, fail));
    const source = audio.createBufferSource(), level = audio.createGain();
    source.buffer = buffer; source.loop = true; source.loopStart = PAD; source.loopEnd = PAD + LOOPS[name];
    level.gain.value = 0;
    if (phone && name === 'ambiente') {
      const low = audio.createBiquadFilter(), high = audio.createBiquadFilter();
      low.type = 'highpass'; low.frequency.value = 140;
      high.type = 'highshelf'; high.frequency.value = 420; high.gain.value = 12;
      source.connect(low).connect(high).connect(level);
    } else source.connect(level);
    level.connect(master); source.start(0, PAD);
    voices[name] = { source, level, timer: 0 };
    if (name === 'ambiente') level.gain.setTargetAtTime(phone ? .55 : MUSIC, audio.currentTime, phone ? .7 : 1.4);
  }

  const sounding = () => wanted && audio?.state === 'running';
  function show() {
    const on = sounding();
    button.setAttribute('aria-pressed', String(on)); button.title = on ? 'Silenciar' : 'Activar sonido'; wake();
  }
  // El interruptor de silencio del iPhone calla el audio de las webs. Quien pidió sonido lo oye igual, como un video.
  function speak() {
    if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch { /* se queda como estaba */ } return; }
    if (!apple) return;
    if (!hush) { // Sin esa opción (iOS antiguos), un audio mudo en bucle consigue lo mismo.
      const bytes = new Uint8Array(44 + 8000).fill(128), view = new DataView(bytes.buffer);
      const word = (at, text) => { for (let i = 0; i < 4; i++) bytes[at + i] = text.charCodeAt(i); };
      word(0, 'RIFF'); view.setUint32(4, 8036, true); word(8, 'WAVE'); word(12, 'fmt '); view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 8000, true); view.setUint32(28, 8000, true);
      view.setUint16(32, 1, true); view.setUint16(34, 8, true); word(36, 'data'); view.setUint32(40, 8000, true);
      hush = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))); hush.loop = true;
    }
    hush.play().catch(() => {});
  }
  // Los navegadores solo dejan sonar después de un toque o un clic.
  function start() {
    if (!wanted || document.hidden) return;
    speak();
    if (!audio) {
      audio = new Context();
      const limit = audio.createDynamicsCompressor();
      master = audio.createGain(); master.connect(limit).connect(audio.destination);
      ear = audio.createAnalyser(); ear.fftSize = 1024; master.connect(ear);
      audio.addEventListener('statechange', show);
      // De uno en uno y con la música primero, para no trabar la entrada.
      (async () => { for (const name of ['ambiente', 'soga', 'cuerda', 'coser', 'desliza', 'lapiz']) await load(name).catch(error => console.warn(error)); })();
    }
    master.gain.cancelScheduledValues(audio.currentTime); master.gain.setTargetAtTime(1, audio.currentTime, .25);
    if (audio.state !== 'running') audio.resume().then(show, () => {});
    show();
  }
  function quiet() {
    hush?.pause();
    if (!audio) return;
    master.gain.cancelScheduledValues(audio.currentTime); master.gain.setTargetAtTime(0, audio.currentTime, .08);
    setTimeout(() => { if (!wanted) audio.suspend().catch(() => {}); }, 450);
  }

  /* La hebra del botón: tacha la palabra o, suelta debajo, vibra con el volumen real de lo que suena */
  const path = button.querySelector('path'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const heard = new Float32Array(1024);
  let strike = 1, slide = 0, loud = 0, clock = 0, frame = 0, previous = 0;
  function string(now) {
    frame = 0;
    if (window.hilo?.pulse && !hilo.pulse(now)) { wake(); return; }
    const dt = previous ? Math.min(now - previous, 50) / 1000 : 0, on = sounding(), goal = on ? 0 : 1;
    previous = now; clock += dt;
    if (calm.matches) { strike = goal; slide = 0; }
    else for (let left = dt; left > 0; left -= .008) { const step = Math.min(left, .008); slide += ((goal - strike) * 240 - slide * 13) * step; strike += slide * step; }
    let power = 0;
    if (on && ear?.getFloatTimeDomainData) { ear.getFloatTimeDomainData(heard); for (const value of heard) power += value * value; power = Math.sqrt(power / heard.length); }
    loud += (power - loud) * (1 - Math.exp(-(power > loud ? 16 : 5) * dt));
    const swing = calm.matches ? 0 : Math.min(6.5, .7 + loud * 75) * (1 - Math.min(1, Math.max(0, strike)));
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, hold = Math.sin(Math.PI * t);
      const wave = hold * swing * (Math.sin(t * 9.4) * Math.cos(clock * 13) + .5 * Math.sin(t * 18.8 + 1) * Math.cos(clock * 21));
      d += `${i ? 'L' : 'M'}${(t * 100).toFixed(1)} ${(37 - 11 * strike + Math.sin(t * 38) * 2 * strike + wave).toFixed(2)}`;
    }
    path.setAttribute('d', d);
    if (!calm.matches && (on || Math.abs(goal - strike) > .002 || Math.abs(slide) > .02)) wake(); else previous = 0;
  }
  function wake() { if (!frame) frame = requestAnimationFrame(string); }

  // force 0–1: volumen y velocidad del roce.
  function rub(name, force, loud, slow, fast) {
    const voice = voices[name];
    if (!voice || !sounding() || force < .04) return;
    const now = audio.currentTime, amount = Math.min(1, Math.max(0, force));
    voice.level.gain.setTargetAtTime(amount * loud, now, amount ? .05 : .12);
    voice.source.playbackRate.setTargetAtTime(slow + (fast - slow) * amount, now, .08);
    clearTimeout(voice.timer);
    if (amount) voice.timer = setTimeout(() => voice.level.gain.setTargetAtTime(0, audio.currentTime, .12), 140);
  }
  window.sonido = {
    // La cuerda es ligera y seca; la soga, más gruesa, suena donde el hilo carga peso.
    tensar: force => rub('cuerda', force, .6, .8, 1.25),
    cargar: force => rub('soga', force, .5, .78, 1.15),
    coser: force => rub('coser', force, .5, .9, 1.2),
    // La hebra que corre entre las fotos roza como tela; la que traza la ruta del mapa, como lápiz.
    deslizar: force => rub('desliza', force, .55, .85, 1.15),
    trazar: force => rub('lapiz', force, .38, .85, 1.2),
    preparar() { bring('ambiente').catch(() => {}); },
    entrar(yes) { wanted = yes; if (yes) start(); else quiet(); show(); },
  };

  button.addEventListener('click', () => {
    wanted = !sounding();
    try { localStorage.setItem('sonido', wanted ? 'si' : 'no'); } catch { /* solo dura esta visita */ }
    if (wanted) start(); else quiet();
    show();
  });
  const intro = document.querySelector('.coffee-intro');
  const touched = event => { if (!intro?.classList.contains('pregunta') && !sounding() && !button.contains(event.target)) start(); };
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, touched, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) { hush?.pause(); audio.suspend().catch(() => {}); } else start();
  });
  show();
  if (intro?.dataset.sonido) window.sonido.entrar(intro.dataset.sonido === 'si');
})();
