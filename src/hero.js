// The hero is one box model seen from above: margin, border, padding, content.
// The nested boxes lean with the pointer, and scrolling zooms through them until
// the content colour fills the screen.

const IDLE_SPIN = 0.45; // radians per second
const DRAG_SPIN = 0.008; // radians per dragged pixel
const SCROLL_SPIN = 0.0035; // radians per scrolled pixel
const MAX_SPIN = 6;
const LEAN = 0.5; // how far the inner boxes follow the pointer, 0 to 1
const ZOOM = 1.1; // extra scale at the end of the scroll

const LOGO_ASPECT = 2.25; // width by height of the chrome wordmark
const FLAT_WIDTH = 0.976; // the flat wordmark has no bevel, so it is slightly narrower

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const mix = (from, to, t) => from + (to - from) * t;
const damp = (from, to, rate, dt) => mix(from, to, 1 - Math.exp(-rate * dt));

export function initHero() {
  const hero = document.querySelector('[data-hero]');
  const stage = hero.querySelector('.hero-stage');
  const canvas = hero.querySelector('.hero-logo');
  const flat = hero.querySelector('.hero-flat');
  const copy = hero.querySelector('.hero-copy');
  const side = hero.querySelector('.hero-side');
  const layers = [...hero.querySelectorAll('.hero-box')];
  const readout = hero.querySelector('.hero-readout');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let width = 0;
  let height = 0;
  let depths = [0, 0, 0]; // distance from the stage edge to each nested box
  let gutter = 0;
  let copyPad = 0;
  let copyWidth = 0;
  let copyHeight = 0;
  let isStacked = false;
  let logo = null;

  const labels = ['margin', 'border', 'padding'].map((name) => {
    const label = document.createElement('span');
    label.textContent = name;
    readout.append(label);
    return label;
  });

  function layout() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    isStacked = width < 768;
    // Same numbers as --unit and the resting insets in home.css.
    const unit = clamp(width * 0.034, 15, 52);
    depths = [unit, unit * 1.8, unit * 3.25];
    gutter = Math.max(unit, 18);
    copyPad = clamp(width * 0.02, 14, 36);
    copyWidth = width - 2 * (depths[2] + copyPad);
    copy.style.width = `${copyWidth}px`;
    copyHeight = copy.offsetHeight;
    readout.hidden = unit * 0.8 < 24;

    const roomHeight = height - 2 * depths[2] - copyHeight - copyPad * 2;
    const byWidth = (width - 2 * depths[2]) * (isStacked ? 0.86 : 0.62);
    const byHeight = roomHeight * 0.74 * LOGO_ASPECT;
    const logoWidth = Math.max(Math.min(byWidth, byHeight), 120);
    flat.style.width = `${logoWidth * FLAT_WIDTH}px`;
    logo?.resize(width, height, logoWidth);
  }

  let spin = 0;
  let velocity = 0; // the logo starts at rest, facing front, then picks up speed
  let lean = { x: 0, y: 0 };
  const leanTarget = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0;
  let lastMove = 0;
  let lastScroll = window.scrollY;
  const idleSpin = () => (reducedMotion.matches ? 0 : IDLE_SPIN);

  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && !reducedMotion.matches) {
      const rect = stage.getBoundingClientRect();
      leanTarget.x = ((event.clientX - rect.left) / width) * 2 - 1;
      leanTarget.y = ((event.clientY - rect.top) / height) * 2 - 1;
    }
    if (!dragging) return;
    const delta = (event.clientX - lastX) * DRAG_SPIN;
    const elapsed = Math.max((event.timeStamp - lastMove) / 1000, 1 / 240);
    spin += delta;
    velocity = clamp(delta / elapsed, -MAX_SPIN, MAX_SPIN);
    lastX = event.clientX;
    lastMove = event.timeStamp;
  });
  stage.addEventListener('pointerleave', () => {
    leanTarget.x = 0;
    leanTarget.y = 0;
  });
  stage.addEventListener('pointerdown', (event) => {
    if (event.target.closest('a, button')) return;
    dragging = true;
    velocity = 0;
    lastX = event.clientX;
    lastMove = event.timeStamp;
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  });
  const endDrag = (event) => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('is-dragging');
    if (event.timeStamp - lastMove > 80) velocity = 0; // held still: no throw
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /** Insets [top, right, bottom, left] of box `index` at this moment. */
  function insetsOf(index, zoom) {
    const depth = depths[index];
    const shiftX = lean.x * depth * LEAN;
    const shiftY = lean.y * depth * LEAN;
    const grow = (inset, half) => half - (half - inset) * zoom;
    return [
      grow(depth + shiftY, height / 2),
      grow(depth - shiftX, width / 2),
      grow(depth - shiftY, height / 2),
      grow(depth + shiftX, width / 2),
    ];
  }

  function drawReadout(insets) {
    if (readout.hidden) return;
    const edges = [[0, 0, 0, 0], ...insets];
    labels.forEach((label, i) => {
      const [top, , , left] = edges[i];
      const middle = (top + edges[i + 1][0]) / 2;
      label.style.transform = `translate(${left + 12}px, ${middle}px) translateY(-50%)`;
    });
  }

  function frame(dt, pose) {
    const travel = hero.offsetHeight - height;
    const progress = travel > 0 ? clamp((window.scrollY - hero.offsetTop) / travel, 0, 1) : 0;
    const zoom = 1 + ZOOM * progress ** 1.4;

    lean = {
      x: damp(lean.x, leanTarget.x, 5, dt),
      y: damp(lean.y, leanTarget.y, 5, dt),
    };

    const insets = layers.map((layer, i) => {
      const box = insetsOf(i, zoom);
      layer.style.clipPath = `inset(${box.map((v) => `${v.toFixed(2)}px`).join(' ')})`;
      return box;
    });
    drawReadout(insets);

    // Which layer has reached the top edge: the bar takes its colour from this.
    const touching = ['content', 'padding', 'border'].find((_, i) => insets[2 - i][0] <= 0);
    const room = touching ?? 'margin';
    if (hero.dataset.room !== room) {
      hero.dataset.room = room;
      hero.dispatchEvent(new Event('roomchange', { bubbles: true }));
    }

    // The headline rides on the bottom left corner of the content box and the text
    // beside it on the bottom right, until both reach the page gutter.
    const [top, right, bottom, left] = insets[2];
    const copyX = Math.max(left + copyPad, gutter);
    const copyY = Math.max(bottom + copyPad, gutter);
    const copyEnd = width - Math.max(right + copyPad, gutter);
    copy.style.transform = `translate(${copyX}px, ${-copyY}px)`;
    side.style.transform = isStacked ? '' : `translateX(${copyEnd - copyX - copyWidth}px)`;

    const contentTop = Math.max(top, 0);
    const contentBottom = height - copyY - copyHeight;
    const place = {
      x: (left - right) / 2,
      y: (contentTop + contentBottom) / 2 - height / 2,
      scale: mix(1, 1.3, progress),
    };
    flat.style.transform = `translate(${place.x}px, ${place.y}px) translate(-50%, -50%) scale(${place.scale})`;

    if (!logo) return;
    if (!dragging) {
      velocity = damp(velocity, idleSpin(), 1.6, dt);
      spin += velocity * dt;
      if (!reducedMotion.matches) spin += (window.scrollY - lastScroll) * SCROLL_SPIN;
    }
    lastScroll = window.scrollY;

    logo.render({
      ...place,
      spin: pose ?? spin,
      tilt: lean.y * 0.16,
      light: lean.x * 0.5,
    });
  }

  let running = false;
  let previous = 0;
  function tick(now) {
    if (!running) return;
    const dt = clamp((now - previous) / 1000, 0, 0.05);
    previous = now;
    frame(dt);
    requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running) {
      running = true;
      previous = performance.now();
      requestAnimationFrame(tick);
    } else if (!entry.isIntersecting) {
      running = false;
    }
  }).observe(hero);

  // The copy is watched too: it changes height when the web fonts arrive.
  const resizeObserver = new ResizeObserver(layout);
  resizeObserver.observe(stage);
  resizeObserver.observe(copy);
  layout();
  frame(0);
  hero.classList.add('is-live');

  // The 3D part is heavy, so it downloads behind the readable page and is built
  // once the opening has finished moving. Until then, or without WebGL, the flat
  // wordmark stands in.
  const opening = layers.flatMap((layer) => layer.getAnimations()).map((a) => a.finished);
  Promise.all([import('./logo.js'), Promise.allSettled(opening)])
    .then(([{ createLogo }]) => {
      logo = createLogo(canvas);
      lastScroll = window.scrollY;
      layout();
      frame(0);
      hero.classList.add('has-logo');
      if (import.meta.env.DEV) {
        // Lets a fixed angle be inspected from the console: __hero.pose(0.6)
        window.__hero = { pose: (angle) => frame(0, angle) };
      }
    })
    .catch((error) => console.warn('3D logo unavailable, showing the flat wordmark.', error));
}
