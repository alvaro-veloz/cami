/* Títulos vivos: las letras entran saltando y engordan cuando el cursor se acerca. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const titles = [...document.querySelectorAll('.hero-title-words > span, #encuentros-titulo, .sobre-mi-nombre span, #servicios-titulo, .proceso .step-title, .portrait-line p, #contacto-titulo, .footer-signature')];
  const words = [];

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
  for (const title of titles) words.push({ title, letters: split(title), near: [], seen: false, spots: null, weight: 0 });

  let frame = 0, pointerX = -1e4, pointerY = -1e4;
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const word = words.find(item => item.title === entry.target);
      word.seen = entry.isIntersecting; word.spots = null;
      if (entry.isIntersecting) word.title.classList.add('ya-entro');
    }
  }, { threshold: .15 });
  for (const { title } of words) watch.observe(title);

  if (!matchMedia('(hover: hover)').matches) return;
  function measure(word) {
    const box = word.title.getBoundingClientRect(), style = getComputedStyle(word.letters[0]);
    word.size = parseFloat(style.fontSize); word.weight ||= +style.fontWeight;
    word.spots = word.letters.map(letter => { const at = letter.getBoundingClientRect(); return [at.left + at.width / 2 - box.left, at.top + at.height / 2 - box.top]; });
  }
  function tick() {
    frame = 0;
    let moving = false;
    for (const word of words) {
      if (!word.seen) continue;
      if (!word.spots) measure(word);
      const box = word.title.getBoundingClientRect(), reach = word.size * .95;
      word.letters.forEach((letter, i) => {
        const away = Math.hypot(pointerX - box.left - word.spots[i][0], (pointerY - box.top - word.spots[i][1]) * .8) / reach;
        const goal = away < 1 ? (1 - away * away) ** 2 : 0, was = word.near[i] ?? 0, next = was + (goal - was) * .16;
        if (!goal && was < .004) { if (was) { word.near[i] = 0; letter.style.transform = letter.style.fontWeight = ''; } return; }
        word.near[i] = next; moving = true;
        letter.style.fontWeight = Math.round(word.weight + (900 - word.weight) * next);
        letter.style.transform = `translateY(${(-next * .075).toFixed(4)}em) rotate(${(next * (i % 2 ? 5 : -5)).toFixed(2)}deg)`;
      });
    }
    if (moving) schedule();
  }
  function schedule() { frame ||= requestAnimationFrame(tick); }
  addEventListener('pointermove', event => { if (event.pointerType === 'mouse') { pointerX = event.clientX; pointerY = event.clientY; schedule(); } }, { passive: true });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { for (const word of words) word.spots = null; });
})();
