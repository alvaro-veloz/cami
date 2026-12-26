/* La carta: los renglones del formulario son hebras. Cuelgan flojas, se tensan al escribir encima
   y vibran con cada tecla, que además suena a lápiz. */
(() => {
  const letter = document.querySelector('.city-letter');
  if (!letter) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), NS = 'http://www.w3.org/2000/svg';
  const sheets = [...letter.querySelectorAll('.renglon')].map((el, index) => {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); el.append(svg);
    return { el, svg, index, field: el.querySelector('input,textarea'), strings: [], width: 0, step: 0 };
  });
  let frame = 0, previous = 0;

  function draw(sheet) {
    sheet.strings.forEach((string, i) => {
      const { width: w } = sheet, y = sheet.step * (i + 1) - 3;
      let d = '';
      for (let k = 0; k <= 48; k++) {
        const t = k / 48, hold = Math.sin(Math.PI * t);
        const lift = hold * (string.sag + Math.sin(t * 9 + i * 2 + sheet.index) * .7) + hold * Math.sin(t * Math.PI * 3) * string.shake;
        d += `${k ? 'L' : 'M'}${(t * w).toFixed(1)} ${(y + lift).toFixed(2)}`;
      }
      for (const path of string.paths) path.setAttribute('d', d);
    });
  }
  function measure(sheet) {
    const { field, el, svg } = sheet, style = getComputedStyle(field);
    if (field.tagName === 'TEXTAREA') { field.style.height = 'auto'; field.style.height = `${field.scrollHeight}px`; }
    sheet.width = el.clientWidth; sheet.step = field.tagName === 'TEXTAREA' ? parseFloat(style.lineHeight) : field.offsetHeight;
    const rows = Math.max(1, Math.round(field.offsetHeight / sheet.step));
    while (sheet.strings.length > rows) for (const path of sheet.strings.pop().paths) path.remove();
    while (sheet.strings.length < rows) {
      const paths = ['hebra', 'torsion'].map(name => { const path = document.createElementNS(NS, 'path'); path.setAttribute('class', name); svg.append(path); return path; });
      sheet.strings.push({ paths, sag: 5, speed: 0, shake: 0, shakeSpeed: 0 });
    }
    draw(sheet);
  }
  // Cada renglón busca su caída (floja si está vacío) y se le pasa la vibración.
  const rest = (sheet, i) => {
    const { field, strings } = sheet, written = field.value ? Math.ceil((field.scrollHeight - 2) / sheet.step) : 0;
    return field.value && (strings.length === 1 || i < written) ? .4 : document.activeElement === field ? 2.4 : 5;
  };
  function tick(now) {
    frame = 0;
    if (window.hilo?.pulse && !hilo.pulse(now)) { wake(); return; }
    const dt = previous ? Math.min(now - previous, 50) / 1000 : .016; previous = now;
    let moving = false;
    for (const sheet of sheets) {
      let stirred = false;
      sheet.strings.forEach((string, i) => {
        const goal = rest(sheet, i);
        if (Math.abs(goal - string.sag) + Math.abs(string.shake) < .03 && Math.abs(string.speed) + Math.abs(string.shakeSpeed) < 1) return;
        for (let left = dt; left > 1e-5; left -= .004) {
          const step = Math.min(left, .004);
          string.speed += ((goal - string.sag) * 260 - string.speed * 12) * step; string.sag += string.speed * step;
          string.shakeSpeed += (-string.shake * 3400 - string.shakeSpeed * 9) * step; string.shake += string.shakeSpeed * step;
        }
        stirred = true;
      });
      if (stirred) { draw(sheet); moving = true; }
    }
    if (moving) wake(); else previous = 0;
  }
  function wake() {
    if (calm.matches) { for (const sheet of sheets) { sheet.strings.forEach((string, i) => { string.sag = rest(sheet, i); string.shake = 0; }); draw(sheet); } return; }
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function pluck(sheet, force, row = sheet.strings.length - 1) {
    const string = sheet.strings[Math.min(row, sheet.strings.length - 1)];
    if (string && !calm.matches) string.shakeSpeed += force * (Math.random() < .5 ? -1 : 1);
    wake();
  }

  const receipt = letter.querySelector('.letter-receipt span');
  for (const sheet of sheets) {
    const { field } = sheet;
    field.addEventListener('input', () => {
      measure(sheet); field.removeAttribute('aria-invalid');
      const before = field.value.slice(0, field.selectionStart ?? 0), share = field.value ? before.length / field.value.length : 0;
      pluck(sheet, 150, Math.floor(share * (rowsOf(sheet) - .01)));
      window.sonido?.trazar?.(.75);
    });
    for (const type of ['focus', 'blur']) field.addEventListener(type, () => pluck(sheet, type === 'focus' ? 120 : 40, 0));
    new ResizeObserver(() => { if (sheet.el.clientWidth !== sheet.width) measure(sheet); }).observe(sheet.el);
    measure(sheet);
  }
  function rowsOf(sheet) { return Math.max(1, Math.min(sheet.strings.length, Math.round(sheet.field.scrollHeight / sheet.step))); }
  letter.addEventListener('change', event => { if (event.target.type === 'radio') window.sonido?.tensar?.(.5); });
  document.fonts?.ready.then(() => sheets.forEach(measure));

  // Si falta algo, el renglón vacío se sacude en vez de mostrar el globo del navegador.
  letter.noValidate = true;
  letter.addEventListener('submit', event => {
    const missing = sheets.filter(({ field }) => !field.value.trim());
    if (!missing.length) return;
    event.preventDefault(); event.stopImmediatePropagation();
    for (const sheet of missing) { sheet.field.setAttribute('aria-invalid', 'true'); sheet.strings.forEach((string, i) => pluck(sheet, 520, i)); }
    window.sonido?.tensar?.(.8);
    missing[0].field.focus();
    receipt.textContent = missing.length > 1 ? 'Falta tu nombre y lo que quieras contarme.' : missing[0].field.tagName === 'INPUT' ? '¿Cómo te llamas?' : 'Cuéntame algo, aunque sea una línea.';
  }, true);
})();
