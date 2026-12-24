// Inspect mode: hover anything to see the margin, border, padding and content it
// is really made of, read live from the browser.

const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
const STORAGE_KEY = 'div-inspect';

export function initInspect() {
  const toggle = document.querySelector('.inspect-toggle');
  if (!toggle || !window.matchMedia('(hover: hover)').matches) return;
  toggle.hidden = false;

  const layer = document.createElement('div');
  layer.className = 'inspect-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;
  const boxes = Object.fromEntries(
    ['margin', 'border', 'padding', 'content'].map((name) => {
      const element = document.createElement('div');
      element.className = `inspect-box inspect-box--${name}`;
      layer.append(element);
      return [name, element];
    }),
  );
  const tip = document.createElement('div');
  tip.className = 'inspect-tip';
  const tipName = document.createElement('strong');
  const tipSize = document.createElement('span');
  tip.append(tipName, tipSize);
  layer.append(tip);
  document.body.append(layer);

  let active = false;
  let pointer = null;

  function place(element, rect, widths) {
    element.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
    element.style.width = `${Math.max(rect.width, 0)}px`;
    element.style.height = `${Math.max(rect.height, 0)}px`;
    if (widths) element.style.borderWidth = widths.map((w) => `${w}px`).join(' ');
  }

  const inset = (rect, [top, right, bottom, left]) => ({
    left: rect.left + left,
    top: rect.top + top,
    width: rect.width - left - right,
    height: rect.height - top - bottom,
  });

  function draw() {
    if (!active || !pointer) return;
    const target = document.elementFromPoint(pointer.x, pointer.y);
    if (!target) return;
    const style = getComputedStyle(target);
    const read = (name) =>
      SIDES.map((side) => {
        const key = name === 'border' ? `border${side}Width` : `${name}${side}`;
        return Math.max(parseFloat(style[key]) || 0, 0);
      });
    const margin = read('margin');
    const border = read('border');
    const padding = read('padding');
    const { left, top, width, height } = target.getBoundingClientRect();
    const borderBox = { left, top, width, height };
    const paddingBox = inset(borderBox, border);

    place(boxes.margin, inset(borderBox, margin.map((m) => -m)), margin);
    place(boxes.border, borderBox, border);
    place(boxes.padding, paddingBox, padding);
    place(boxes.content, inset(paddingBox, padding));

    const className = target.classList[0] ? `.${target.classList[0]}` : '';
    tipName.textContent = `${target.localName}${className}`;
    tipSize.textContent = `${Math.round(width)} × ${Math.round(height)}`;
    const x = Math.min(pointer.x + 16, window.innerWidth - tip.offsetWidth - 8);
    const below = pointer.y + 22;
    const y = below + tip.offsetHeight > window.innerHeight ? pointer.y - 44 : below;
    tip.style.transform = `translate(${x}px, ${y}px)`;
    layer.hidden = false;
  }

  function setActive(value) {
    active = value;
    toggle.setAttribute('aria-pressed', String(value));
    document.documentElement.classList.toggle('is-inspecting', value);
    if (!value) layer.hidden = true;
    try {
      sessionStorage.setItem(STORAGE_KEY, value ? '1' : '');
    } catch {
      // Storage can be blocked; the mode then simply resets on the next page.
    }
  }

  toggle.addEventListener('click', () => setActive(!active));
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && active) setActive(false);
  });
  window.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    draw();
  });
  window.addEventListener('scroll', draw, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    layer.hidden = true;
  });

  try {
    if (sessionStorage.getItem(STORAGE_KEY)) setActive(true);
  } catch {
    // See above.
  }
}
