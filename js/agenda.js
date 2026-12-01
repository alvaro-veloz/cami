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
let selectedDay;

function selectDay(button, date) {
  selectedDay?.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  selectedDay = button;
  dateHeading.textContent = shortDayFormat.format(date);
}

function renderMonth(date, monthButton) {
  for (const button of monthNav.children) button.setAttribute('aria-pressed', String(button === monthButton));
  monthHeading.textContent = monthFormat.format(date);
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
    if (!agenda.open) agenda.showModal();
  });
});

const book = document.querySelector('.appointment-book');
const hideBook = () => { book.hidden = true; book.dispatchEvent(new Event('book-unavailable')); };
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
