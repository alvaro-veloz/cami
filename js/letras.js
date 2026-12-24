/* Títulos vivos: las letras entran saltando y engordan cuando el cursor se acerca. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const titles = [...document.querySelectorAll('.hero-title-words > span, #encuentros-titulo, .sobre-mi-nombre span, #servicios-titulo, .portrait-line p, #contacto-titulo, .footer-signature, .footer-estudio')];
  const words = [];

  // «Sobre mí» espera quieto debajo de la portada: recién se anima cuando esta se abre.
  const intro = document.querySelector('.hero-transition');
  window.alDescubrir = (element, play) => {
    const covered = () => intro?.classList.contains('is-tearing') && element.closest('.sobre-mi') && intro.getBoundingClientRect().bottom > innerHeight * 1.12;
    function check() { if (covered()) return; removeEventListener('scroll', check); play(); }
    addEventListener('scroll', check, { passive: true }); check();
  };

  // El texto original queda para lectores de pantalla; lo visible se parte en letras.
  function split(title) {
    const plain = document.createElement('span'), view = document.createElement('span');
    plain.className = 'solo-lector'; plain.textContent = title.textContent.replace(/\s+/g, ' ').trim();
    view.setAttribute('aria-hidden', 'true'); view.append(...title.childNodes);
    const letters = [], walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT), texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const text of texts) {
      const parts = document.createDocumentFragment();
      for (const chunk of text.data.split(/(\s+)/)) {
        if (!chunk) continue;
        if (/^\s/.test(chunk)) { parts.append(' '); continue; }
        const word = document.createElement('span'); word.className = 'palabra';
        for (const char of chunk) {
          const letter = document.createElement('span');
          letter.className = 'letra'; letter.textContent = char; letter.style.setProperty('--i', letters.length);
          word.append(letter); letters.push(letter);
        }
        parts.append(word);
      }
      text.replaceWith(parts);
    }
    title.classList.add('letras');
    title.replaceChildren(plain, view);
    return letters;
  }
  for (const title of titles) words.push({ title, letters: split(title), near: [], seen: false, spots: null, weights: null, grow: null });

  let frame = 0, previous = 0, pointerX = -1e4, pointerY = -1e4;
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const word = words.find(item => item.title === entry.target);
      word.seen = entry.isIntersecting; word.spots = null;
      if (entry.isIntersecting && !word.waiting) { word.waiting = true; alDescubrir(word.title, () => { word.title.classList.add('ya-entro'); setTimeout(() => { word.spots = null; }, 2200); }); }
    }
  }, { threshold: .15 });
  for (const { title } of words) watch.observe(title);

  if (!matchMedia('(hover: hover)').matches) return;
  function measure(word) {
    const { title, letters } = word;
    if (!word.weights) {
      // Cada letra guarda su propio grosor («Camila» y «Bento» no pesan lo mismo) y un ancho fijo:
      // así engorda en su lugar, sin empujar a las vecinas.
      const widths = () => letters.map(letter => parseFloat(getComputedStyle(letter).width));
      const size = parseFloat(getComputedStyle(letters[0]).fontSize), thin = widths();
      word.weights = letters.map(letter => +getComputedStyle(letter).fontWeight);
      for (const letter of letters) letter.style.fontWeight = 900;
      word.grow = widths().map((width, i) => (width - thin[i]) / size);
      letters.forEach((letter, i) => { letter.style.fontWeight = ''; letter.style.width = `${(thin[i] / size).toFixed(4)}em`; letter.style.textAlign = 'left'; });
    }
    const box = title.getBoundingClientRect();
    word.size = parseFloat(getComputedStyle(letters[0]).fontSize);
    word.spots = word.letters.map(letter => { const at = letter.getBoundingClientRect(); return [at.left + at.width / 2 - box.left, at.top + at.height / 2 - box.top]; });
  }
  function tick(now) {
    // Mismo ritmo en cualquier pantalla: 60, 120 Hz o con algún cuadro perdido.
    const pace = 1 - Math.exp(-10.5 * Math.min(previous ? now - previous : 16, 50) / 1000);
    frame = 0; previous = now;
    let moving = false;
    for (const word of words) {
      if (!word.seen) continue;
      if (!word.spots) measure(word);
      const box = word.title.getBoundingClientRect(), reach = word.size * .95;
      word.letters.forEach((letter, i) => {
        const away = Math.hypot(pointerX - box.left - word.spots[i][0], (pointerY - box.top - word.spots[i][1]) * .8) / reach;
        const goal = away < 1 ? (1 - away * away) ** 2 : 0, was = word.near[i] ?? 0, next = was + (goal - was) * pace;
        if (!goal && was < .004) { if (was) { word.near[i] = 0; letter.style.transform = letter.style.fontWeight = ''; } return; }
        word.near[i] = next; moving = true;
        letter.style.fontWeight = (word.weights[i] + (900 - word.weights[i]) * next).toFixed(1);
        letter.style.transform = `translate(${(-next * word.grow[i] / 2).toFixed(4)}em,${(-next * .075).toFixed(4)}em) rotate(${(next * (i % 2 ? 5 : -5)).toFixed(2)}deg)`;
      });
    }
    if (moving) schedule(); else previous = 0;
  }
  function schedule() { frame ||= requestAnimationFrame(tick); }
  addEventListener('pointermove', event => { if (event.pointerType === 'mouse') { pointerX = event.clientX; pointerY = event.clientY; schedule(); } }, { passive: true });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { for (const word of words) word.spots = null; });
})();
