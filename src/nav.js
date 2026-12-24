// The bar wears the colour of whatever is under it, steps aside while you read on,
// and comes back as soon as you scroll up. One box slides between its links.

const TURN = 8; // pixels of scroll before a change of direction counts

export function initNav() {
  const bar = document.querySelector('.bar');
  const nav = bar.querySelector('.bar-nav');
  const box = nav.querySelector('.bar-box');
  const current = nav.querySelector('[aria-current]');
  const theme = document.querySelector('meta[name="theme-color"]');
  const rooms = [...document.querySelectorAll('main > *, .footer')];
  const home = document.querySelector('[data-hero]');

  // The sliding box
  let boxed = null;
  function moveBox(link) {
    boxed?.classList.remove('is-boxed');
    boxed = link;
    box.classList.toggle('is-shown', Boolean(link));
    if (!link) return;
    link.classList.add('is-boxed');
    box.style.width = `${link.offsetWidth}px`;
    box.style.translate = `${link.offsetLeft}px 0`;
  }
  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') moveBox(link);
    });
    link.addEventListener('focus', () => moveBox(link));
    link.addEventListener('blur', () => moveBox(current));
  });
  nav.addEventListener('pointerleave', () => moveBox(current));
  new ResizeObserver(() => moveBox(boxed)).observe(nav);
  // Placed before it may move, so it never slides in from the side on arrival.
  moveBox(current);
  box.getBoundingClientRect();
  nav.classList.add('is-live');

  // The colour underneath
  const probe = document.createElement('i');
  function colourOf(room) {
    if (room.dataset.room) {
      probe.style.color = `var(--${room.dataset.room})`;
      bar.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }
    const source = (room.matches('.shot--full, .next') && room.querySelector('.mat')) || room;
    const { backgroundColor } = getComputedStyle(source);
    return /, 0\)$/.test(backgroundColor) ? 'rgb(255, 255, 255)' : backgroundColor;
  }

  let worn = '';
  function wear(room) {
    const colour = colourOf(room);
    if (colour === worn) return;
    worn = colour;
    const [r, g, b] = colour.match(/[\d.]+/g).map(Number);
    const isDark = 0.299 * r + 0.587 * g + 0.114 * b < 110;
    bar.style.setProperty('--bar-bg', colour);
    bar.style.setProperty('--bar-ink', isDark ? 'var(--paper)' : 'var(--ink)');
    if (theme) theme.content = colour;
  }

  let turnedAt = window.scrollY;
  let queued = false;
  function update() {
    queued = false;
    const y = window.scrollY;
    const line = bar.offsetHeight / 2;
    const under = rooms.findLast((room) => room.getBoundingClientRect().top <= line) ?? rooms[0];
    wear(under);

    // The opening of the home page is measured from the bar, so it stays there.
    if (y < 160 || under === home) {
      bar.classList.remove('is-away');
      turnedAt = y;
    } else if (y > turnedAt + TURN) {
      bar.classList.add('is-away');
      turnedAt = y;
    } else if (y < turnedAt - TURN) {
      bar.classList.remove('is-away');
      turnedAt = y;
    }
  }
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  document.addEventListener('roomchange', queue);
  update();
}
