const carousel = document.querySelector('[data-poster-deck]');
const buttons = [...carousel.querySelectorAll('.poster-card')];
const viewer = document.querySelector('#poster-viewer');
const viewerImage = viewer.querySelector('img');
const closeViewer = viewer.querySelector('[data-poster-close]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const interval = 2000;
let active = buttons.findIndex(button => button.classList.contains('is-active'));
let onScreen = false;
let rotationTimer;

function scheduleRotation() {
  window.clearTimeout(rotationTimer);
  const readingCard = document.activeElement?.matches('.poster-card:focus-visible');
  const canRotate = onScreen && !reducedMotion.matches && !document.hidden && !viewer.open && !readingCard;
  if (canRotate) rotationTimer = window.setTimeout(() => select(active + 1), interval);
}

function select(index, moveFocus = false) {
  active = (index + buttons.length) % buttons.length;
  const half = Math.floor(buttons.length / 2);
  buttons.forEach((button, order) => {
    const offset = (order - active + half + buttons.length) % buttons.length - half;
    const distance = Math.abs(offset);
    const selected = order === active;
    button.style.setProperty('--offset', offset);
    button.style.setProperty('--distance', distance);
    button.classList.toggle('is-active', selected);
    button.classList.toggle('is-outside', distance > 3);
    button.inert = distance > 3;
    button.tabIndex = selected ? 0 : -1;
    button.setAttribute('aria-label', `${selected ? '查看大图' : '切换到'}：${button.dataset.title}`);
  });
  if (moveFocus) buttons[active].focus({ preventScroll: true });
  scheduleRotation();
}

for (const [i, button] of buttons.entries()) {
  button.addEventListener('click', () => {
    if (i !== active) {
      select(i, true);
      return;
    }
    const image = button.querySelector('img');
    viewerImage.src = image.src;
    viewerImage.alt = image.alt;
    viewer.showModal();
    scheduleRotation();
  });
}

carousel.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  select(active + (event.key === 'ArrowRight' ? 1 : -1), event.target.classList.contains('poster-card'));
});
closeViewer.addEventListener('click', () => viewer.close());
viewer.addEventListener('close', scheduleRotation);
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close();
});
document.addEventListener('visibilitychange', scheduleRotation);
carousel.addEventListener('focusin', scheduleRotation);
carousel.addEventListener('focusout', () => queueMicrotask(scheduleRotation));
reducedMotion.addEventListener('change', scheduleRotation);

const visibility = new IntersectionObserver(([entry]) => {
  onScreen = entry.intersectionRatio >= .53;
  scheduleRotation();
}, { threshold: .53 });
visibility.observe(carousel);

select(active >= 0 ? active : 0);
