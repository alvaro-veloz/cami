const agenda = document.querySelector('#agenda');
const monthNav = agenda.querySelector('.agenda-months');
const days = agenda.querySelector('.agenda-days');
const monthHeading = agenda.querySelector('#agenda-month');
const dateHeading = agenda.querySelector('#agenda-date');
const monthFormat = new Intl.DateTimeFormat('es-PY', { month: 'long', year: 'numeric' });
const dayFormat = new Intl.DateTimeFormat('es-PY', { dateStyle: 'full' });
const shortDayFormat = new Intl.DateTimeFormat('es-PY', { day: 'numeric', month: 'long' });
const now = new Date();
const decemberYear = now.getFullYear() - Number(now.getMonth() < 2);
const firstMonth = new Date(decemberYear, 11, 1);
// Law 7544/2025 and the additional national holiday in Decree 7285/26.
const fixedHolidays = new Set(['0-1', '11-8', '11-25']);
const additionalHolidays = new Set(['2026-11-7']);
// Cada mes tiene su clima: fondo, texto e hilo.
const monthColors = [['#4a0f2b', '#ffe7da', '#ff6a55'], ['#2a49c7', '#f4efff', '#ffb3c7'], ['#f2b33d', '#3a0f2a', '#bd1f1f']];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let selectedDay, redrawThread;
const threadColor = [1, .42, .33], threadGoal = [...threadColor];

function selectDay(button, date) {
  selectedDay?.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  selectedDay = button;
  dateHeading.textContent = shortDayFormat.format(date);
  dateHeading.classList.remove('cambia'); void dateHeading.offsetWidth; dateHeading.classList.add('cambia');
  redrawThread?.();
}

function renderMonth(date, monthButton) {
  for (const button of monthNav.children) button.setAttribute('aria-pressed', String(button === monthButton));
  monthHeading.textContent = monthFormat.format(date);
  const [paper, ink, thread] = monthColors[[...monthNav.children].indexOf(monthButton)];
  agenda.style.setProperty('--fondo', paper); agenda.style.setProperty('--tinta', ink); agenda.style.setProperty('--puntada', thread);
  [1, 3, 5].forEach((at, i) => { threadGoal[i] = parseInt(thread.slice(at, at + 2), 16) / 255; });
  const year = date.getFullYear();
  const month = date.getMonth();
  const count = new Date(year, month + 1, 0).getDate();
  days.replaceChildren();
  selectedDay = null;
  for (let day = 1; day <= count; day++) {
    const current = new Date(year, month, day);
    const weekday = current.getDay();
    if (weekday === 0 || weekday === 6 ||
        fixedHolidays.has(`${month}-${day}`) ||
        additionalHolidays.has(`${year}-${month}-${day}`)) continue;
    const item = document.createElement('li');
    const button = document.createElement('button');
    item.style.gridColumnStart = weekday;
    item.style.setProperty('--i', day);
    item.style.gridRowStart = 1 + Math.floor((day - 1 + (date.getDay() + 6) % 7) / 7);
    button.type = 'button';
    button.textContent = day;
    button.setAttribute('aria-label', dayFormat.format(current) + ', todo reservado');
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectDay(button, current));
    item.append(button);
    days.append(item);
    if (!selectedDay) selectDay(button, current);
  }
}

for (let index = 0; index < 3; index++) {
  const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = monthFormat.format(date).split(' ')[0];
  button.addEventListener('click', () => renderMonth(date, button));
  monthNav.append(button);
  if (index === 2) renderMonth(firstMonth, monthNav.firstElementChild);
}

document.querySelectorAll('#open-agenda, [data-open-agenda]').forEach(trigger => {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    openAgenda(event.currentTarget);
  });
});

// Se abre como una mancha de color que nace del botón, y se recoge hacia él.
let origin = '50% 50%';
const reveal = (from, to, easing) => agenda.animate({ clipPath: [`circle(${from} at ${origin})`, `circle(${to} at ${origin})`] }, { duration: calm.matches ? 0 : 750, easing, fill: 'both' });
function openAgenda(trigger) {
  if (agenda.open) return;
  const box = trigger.getBoundingClientRect();
  origin = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
  agenda.showModal(); agenda.scrollTop = 0;
  reveal('0px', '150vmax', 'cubic-bezier(.6,0,.2,1)').finished.then(motion => motion.cancel(), () => {});
  startThread();
}
function closeAgenda(event) {
  event.preventDefault();
  if (agenda.dataset.closing) return;
  agenda.dataset.closing = 'true';
  const motion = reveal('150vmax', '0px', 'cubic-bezier(.6,0,.3,1)');
  motion.finished.catch(() => {}).then(() => { agenda.close(); motion.cancel(); delete agenda.dataset.closing; });
}
agenda.querySelector('form').addEventListener('submit', closeAgenda);
agenda.addEventListener('cancel', closeAgenda);

// El hilo entra por la izquierda, da dos vueltas al día elegido y sale hacia los horarios.
// Corre entre las filas para no tachar los demás días.
// Su lienzo se crea al abrirla: los teléfonos limitan cuántos WebGL pueden convivir.
function startThread() {
  const canvas = agenda.querySelector('.agenda-hilo'), stage = window.hilo?.createStage(canvas);
  if (!stage) { canvas.hidden = true; return; }
  const { mix, clamp, smooth, soften } = hilo, COUNT = 900, path = new Float32Array(COUNT * 3);
  let spot, speed, drawn = 0, clock = 0;
  startThread = () => { spot = undefined; drawn = 0; redrawThread(); };
  redrawThread = hilo.loop(canvas, dt => {
    if (!agenda.open || !selectedDay || !stage.begin()) return;
    clock += dt;
    const base = canvas.getBoundingClientRect(), day = selectedDay.getBoundingClientRect(), title = dateHeading.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(selectedDay).fontSize), goal = [day.left + day.width / 2 - base.left, day.top + day.height / 2 - base.top];
    if (!spot || calm.matches) { spot = [...goal]; speed = [0, 0]; }
    for (let i = 0; i < 2; i++) { speed[i] += ((goal[i] - spot[i]) * 95 - speed[i] * 13) * dt; spot[i] += speed[i] * dt; }
    for (let i = 0; i < 3; i++) threadColor[i] += (threadGoal[i] - threadColor[i]) * (calm.matches ? 1 : 1 - Math.exp(-6 * dt));
    drawn = calm.matches ? 1 : Math.min(1, drawn + dt / 1.7);
    window.sonido?.tensar(Math.min(.7, Math.hypot(...speed) / 1500 + (drawn < 1 ? .35 * Math.sin(Math.PI * drawn) : 0)));

    const { width: w } = stage, [x, y] = spot, side = title.left - base.left > x + size, end = title.bottom - base.top + 12;
    const rx = size * .86, ry = size * .64, turns = 2.12, lean = clamp(speed[0] * .0006, -.35, .35);
    const lane = y + selectedDay.offsetHeight / 2 + (parseFloat(getComputedStyle(days).rowGap) || 0) / 2, edge = days.getBoundingClientRect().right - base.left;
    for (let i = 0; i < COUNT; i++) {
      const u = i / (COUNT - 1), k = i * 3;
      let px, py, pz = 0;
      if (u < .26) { const t = u / .26; px = mix(-30, x, t); py = mix(lane, y + ry, smooth(x - rx * 1.5, x, px)) + Math.sin(t * 7 + clock) * 2; }
      else if (u < .72) {
        const t = (u - .26) / .46, a = Math.PI / 2 - t * Math.PI * 2 * turns, grow = 1 + .13 * Math.sin(t * 9 + clock * .8);
        px = x + Math.cos(a) * rx * grow + Math.sin(a) * lean * size; py = y + Math.sin(a) * ry * grow; pz = Math.sin(a * .5) * 6;
      } else {
        const t = (u - .72) / .28, a = Math.PI / 2 - Math.PI * 2 * turns, grow = 1 + .13 * Math.sin(9 + clock * .8);
        const sx = x + Math.cos(a) * rx * grow, sy = y + Math.sin(a) * ry * grow, climb = side ? smooth(edge - size * .3, title.left - base.left, mix(sx, w + 30, t)) : 0;
        px = mix(sx, w + 30, t); py = mix(mix(sy, lane, smooth(sx, x + rx * 1.5, px)), end, climb) + Math.sin(t * 8 - clock) * 2;
      }
      path[k] = px; path[k + 1] = py; path[k + 2] = pz;
    }
    soften(path, 0, COUNT, 9);
    stage.drawThread(path, w > 768 ? 2.7 : 2, threadColor, 0, smooth(0, 1, drawn));
  });
}

const book = document.querySelector('.appointment-book');
const hideBook = () => { book.hidden = true; };
book.addEventListener('error', hideBook);
import('https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js').catch(hideBook);

const letter = document.querySelector('.city-letter');
const receipt = letter.querySelector('.letter-receipt');
const receiptMessage = receipt.querySelector('span');
letter.addEventListener('submit', event => {
  event.preventDefault();
  if (letter.classList.contains('is-confirmed')) return;
  letter.classList.add('is-confirmed');
  receiptMessage.textContent = 'Por ahora no estamos recibiendo mensajes. Intenta más tarde.';
});
letter.addEventListener('input', () => {
  letter.classList.remove('is-confirmed');
  receiptMessage.textContent = '';
});
