// One box that takes the shape of every format the studio works in. The layout
// inside is chosen by the box's own proportions, so dragging it shows the same
// content rearranging itself.

const MIN_SIZE = 130;
const CYCLE_MS = 2600;

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

function layoutFor(ratio) {
  if (ratio > 1.2) return 'wide';
  if (ratio > 0.88) return 'square';
  if (ratio > 0.62) return 'portrait';
  return 'phone';
}

export function initFormats() {
  const root = document.querySelector('[data-formats]');
  const stage = root.querySelector('.formats-stage');
  const box = root.querySelector('.fbox');
  const title = root.querySelector('.fbox-title');
  const titleText = title.firstElementChild;
  const size = root.querySelector('.fbox-size');
  const handle = root.querySelector('.fbox-handle');
  const buttons = [...root.querySelectorAll('[data-w]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let limit = { w: 600, h: 500 };
  let active = buttons[0];
  let custom = null; // { w, h } while the visitor sets the size by hand
  let current = null;
  let target = null;
  let frameId = 0;
  let previous = 0;
  let cycle = 0;

  // Headline width per 1px of font size, at the narrow and wide end of the font.
  let narrow = 3;
  let wide = 8;
  function measureHeadline() {
    const probe = titleText.cloneNode();
    probe.textContent = titleText.textContent;
    probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;width:auto';
    title.append(probe);
    probe.style.fontStretch = '50%';
    narrow = probe.offsetWidth / 100;
    probe.style.fontStretch = '150%';
    wide = probe.offsetWidth / 100;
    probe.remove();
  }

  /** Stretches the headline until it fills its cell in both directions. */
  function fitHeadline() {
    const w = title.clientWidth;
    const h = title.clientHeight;
    if (!w || !h) return;
    let fontSize = h * 1.02;
    const stretch = clamp(50 + (100 * (w / fontSize - narrow)) / (wide - narrow), 50, 150);
    const widthPerPixel = narrow + ((wide - narrow) * (stretch - 50)) / 100;
    fontSize = Math.min(fontSize, w / widthPerPixel);
    titleText.style.fontSize = `${fontSize}px`;
    titleText.style.fontStretch = `${stretch}%`;
  }

  function draw() {
    box.style.width = `${current.w}px`;
    box.style.height = `${current.h}px`;
    box.dataset.layout = layoutFor(current.w / current.h);
    fitHeadline();
  }

  function fit(w, h) {
    const scale = Math.min(limit.w / w, limit.h / h);
    return { w: w * scale, h: h * scale };
  }

  function tick(now) {
    const dt = clamp((now - previous) / 1000, 0, 0.05);
    previous = now;
    const t = reducedMotion.matches ? 1 : 1 - Math.exp(-9 * dt);
    current.w += (target.w - current.w) * t;
    current.h += (target.h - current.h) * t;
    const settled = Math.abs(target.w - current.w) + Math.abs(target.h - current.h) < 0.4;
    if (settled) current = { ...target };
    draw();
    frameId = settled ? 0 : requestAnimationFrame(tick);
  }

  function animate() {
    if (frameId || !current) return; // not measured yet
    previous = performance.now();
    frameId = requestAnimationFrame(tick);
  }

  function select(button) {
    active = button;
    custom = null;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    target = fit(Number(button.dataset.w), Number(button.dataset.h));
    size.textContent = `${button.dataset.w} × ${button.dataset.h}${button.dataset.unit ?? ''}`;
    animate();
  }

  function setCustom(w, h) {
    custom = { w: clamp(w, MIN_SIZE, limit.w), h: clamp(h, MIN_SIZE, limit.h) };
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    target = custom;
    size.textContent = `${Math.round(custom.w)} × ${Math.round(custom.h)}`;
    animate();
  }

  const stopCycle = () => {
    clearInterval(cycle);
    cycle = -1;
  };

  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      stopCycle();
      select(button);
    }),
  );

  // The box is centred, so its corner moves half as far as its size changes.
  let grab = null;
  handle.addEventListener('pointerdown', (event) => {
    stopCycle();
    grab = { x: event.clientX, y: event.clientY, w: current.w, h: current.h };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', (event) => {
    if (!grab) return;
    setCustom(grab.w + (event.clientX - grab.x) * 2, grab.h + (event.clientY - grab.y) * 2);
    current = { ...target };
  });
  const release = () => {
    grab = null;
  };
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);
  handle.addEventListener('keydown', (event) => {
    const step = { ArrowRight: [24, 0], ArrowLeft: [-24, 0], ArrowDown: [0, 24], ArrowUp: [0, -24] };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    stopCycle();
    setCustom(target.w + move[0], target.h + move[1]);
  });

  new ResizeObserver(() => {
    const style = getComputedStyle(stage);
    limit = {
      w: stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      h: stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
    };
    if (custom) setCustom(custom.w, custom.h);
    else target = fit(Number(active.dataset.w), Number(active.dataset.h));
    current ??= { ...target };
    animate();
  }).observe(stage);

  document.fonts.load('600 100px "Anybody Variable"').then(() => {
    measureHeadline();
    if (current) draw();
  });

  // Runs through the formats by itself until someone takes over.
  if (!reducedMotion.matches) {
    new IntersectionObserver(
      ([entry]) => {
        if (cycle === -1) return;
        clearInterval(cycle);
        cycle = 0;
        if (!entry.isIntersecting) return;
        cycle = setInterval(() => {
          select(buttons[(buttons.indexOf(active) + 1) % buttons.length]);
        }, CYCLE_MS);
      },
      { threshold: 0.5 },
    ).observe(stage);
  }
}
