// The corner of a box model that will not hold its shape: the page's own colour on
// the outside and the next three layers inside it, flowing slowly and giving way to
// the pointer. It stays in the bottom right corner, clear of the text.

import { colourOf, createPlane } from './gl.js';

const ORDER = ['margin', 'border', 'padding', 'content'];

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uReach; // how far the layers come out of the corner
uniform float uDensity;
uniform float uTime;
uniform vec3 uPointer; // x, y and how much it presses
uniform vec3 uOuter;
uniform vec3 uFirst;
uniform vec3 uSecond;
uniform vec3 uThird;
out vec4 colour;

// 1.0 on the edge of a soft-cornered box, less inside it, more outside.
float field(vec2 at, float drift) {
  vec2 p = abs(at - uSize) / uReach;
  p += 0.075 * sin(p.yx * vec2(2.3, 2.9) + uTime * vec2(0.34, 0.27) + drift);
  p += 0.035 * sin(p.yx * 4.6 - uTime * vec2(0.22, 0.3) + drift * 2.0);
  p = max(p, 0.0);
  p *= p;
  return sqrt(sqrt(dot(p, p)));
}

void lay(vec3 paint, float edge, float drift, vec2 at) {
  float d = field(at, drift) - edge;
  float soft = fwidth(d) * 0.8;
  // Each layer lies on the one before: a soft shadow under it, light on its lip.
  colour.rgb *= 1.0 - 0.13 * exp(-max(d, 0.0) * 15.0);
  vec3 lit = paint + 0.1 * exp(min(d, 0.0) * 34.0);
  colour.rgb = mix(colour.rgb, lit, smoothstep(soft, -soft, d));
}

void main() {
  vec2 at = gl_FragCoord.xy / uDensity;
  at.y = uSize.y - at.y;

  // The pointer pushes the liquid away from itself.
  vec2 away = at - uPointer.xy;
  float width = 0.3 * min(uSize.x, uSize.y * 1.6);
  at -= away * exp(-dot(away, away) / (width * width)) * uPointer.z * 0.5;

  colour = vec4(uOuter, 1.0);
  lay(uFirst, 1.0, 0.0, at);
  lay(uSecond, 0.72, 0.9, at);
  lay(uThird, 0.43, 1.8, at);
}`;

export function initLiquid() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.querySelectorAll('[data-liquid]').forEach((room) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'liquid';
    canvas.setAttribute('aria-hidden', 'true');
    const plane = createPlane(canvas, FRAGMENT, { alpha: false });
    if (!plane) return; // the flat colour underneath stays
    room.prepend(canvas);

    const from = ORDER.indexOf(room.dataset.liquid);
    const [uOuter, uFirst, uSecond, uThird] = ORDER.map((_, i) => colourOf(ORDER[(from + i) % 4]));

    let size = [1, 1];
    let reach = [1, 1];
    let density = 1;
    let time = 20;
    let previous = 0;
    let running = false;
    const pointer = [0, 0, 0];
    const target = [0, 0, 0];

    const draw = () => {
      plane.draw({
        uSize: size,
        uReach: reach,
        uDensity: density,
        uTime: time + window.scrollY * 0.004,
        uPointer: pointer,
        uOuter,
        uFirst,
        uSecond,
        uThird,
      });
    };

    function tick(now) {
      if (!running) return;
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      time += dt;
      pointer.forEach((value, i) => {
        pointer[i] = value + (target[i] - value) * (1 - Math.exp(-(i === 2 ? 3 : 7) * dt));
      });
      draw();
      requestAnimationFrame(tick);
    }

    new ResizeObserver(() => {
      size = [room.clientWidth, room.clientHeight];
      const [width, height] = size;
      reach = width > 900 ? [width * 0.44, height * 0.8] : [width * 0.62, width * 0.3];
      density = Math.min(window.devicePixelRatio, 1.5);
      plane.resize(...size, density);
      draw();
    }).observe(room);

    new IntersectionObserver(([entry]) => {
      const run = entry.isIntersecting && !still.matches;
      if (run && !running) {
        previous = performance.now();
        requestAnimationFrame(tick);
      }
      running = run;
    }).observe(room);

    room.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const { left, top } = room.getBoundingClientRect();
      target[0] = event.clientX - left;
      target[1] = event.clientY - top;
      if (target[2] === 0) pointer.splice(0, 2, target[0], target[1]);
      target[2] = 1;
    });
    room.addEventListener('pointerleave', () => {
      target[2] = 0;
    });
  });
}
