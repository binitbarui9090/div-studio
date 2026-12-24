// A soft magnifier over the pictures: a square of jelly that follows the pointer,
// framed by the same box-model rings the site uses for hover and focus.

import { colourOf, createPlane } from './gl.js';

const SIZE = 300; // canvas, with room for the box to bend
const HALF = 92; // half the width of the clear part of the box
const ZOOM = 1.7;
const KEEP = 6; // pictures held in graphics memory

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uPicture;
uniform float uDensity;
uniform float uGrow; // 0 closed, 1 open
uniform vec2 uBend;
uniform vec2 uCentre; // of the box, in page pixels
uniform vec4 uFrame; // left, top, width and height of the picture
uniform vec3 uMat;
uniform vec3 uMargin;
uniform vec3 uBorder;
uniform vec3 uPadding;
out vec4 colour;

const float SIZE = ${SIZE}.0;
const float HALF = ${HALF}.0;

vec3 look(vec2 at) {
  vec2 uv = (at - uFrame.xy) / uFrame.zw;
  vec3 seen = texture(uPicture, clamp(uv, 0.0, 1.0)).rgb;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return mix(uMat, seen, inside.x * inside.y);
}

void main() {
  vec2 p = gl_FragCoord.xy / uDensity - SIZE * 0.5;
  p.y = -p.y;

  // The corners arrive a little later than the middle.
  p += uBend * dot(p, p) / (HALF * HALF);
  p /= max(uGrow, 0.001);

  vec2 q = abs(p) - HALF;
  float d = max(q.x, q.y);
  float soft = 0.75 / (uDensity * max(uGrow, 0.001));

  // Flat glass in the middle, bent at the rim, where the colours part slightly.
  vec2 rim = pow(clamp(abs(p) / HALF, 0.0, 1.0), vec2(7.0)) * sign(p);
  vec2 straight = p / ${ZOOM.toFixed(2)};
  vec3 seen = vec3(
    look(uCentre + straight + rim * 30.0).r,
    look(uCentre + straight + rim * 33.0).g,
    look(uCentre + straight + rim * 36.0).b
  );

  seen = mix(seen, uPadding, smoothstep(-soft, soft, d));
  seen = mix(seen, uBorder, smoothstep(-soft, soft, d - 4.0));
  seen = mix(seen, uMargin, smoothstep(-soft, soft, d - 7.0));
  float cover = 1.0 - smoothstep(-soft, soft, d - 12.0);
  colour = vec4(seen * cover, cover);
}`;

export function initLens() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let plane = null;
  let canvas = null;
  let rings = null;
  const textures = new Map();

  let picture = null; // the picture under the pointer
  let shown = null; // the picture in the box
  let mat = [1, 1, 1];
  const pointer = { x: 0, y: 0 };
  const centre = { x: 0, y: 0 };
  const speed = { x: 0, y: 0 };
  let grow = 0;
  let running = false;
  let previous = 0;

  function open() {
    canvas = document.createElement('canvas');
    canvas.className = 'lens';
    canvas.setAttribute('aria-hidden', 'true');
    plane = createPlane(canvas, FRAGMENT);
    if (!plane) return false;
    rings = {
      uMargin: colourOf('margin'),
      uBorder: colourOf('border'),
      uPadding: colourOf('padding'),
    };
    document.body.append(canvas);
    return true;
  }

  async function load(image) {
    if (textures.has(image)) return textures.get(image);
    const bitmap = await createImageBitmap(image);
    const { gl } = plane;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    bitmap.close();
    textures.set(image, texture);
    if (textures.size > KEEP) {
      const [oldest] = [...textures.keys()].filter((key) => key !== image && key !== shown);
      gl.deleteTexture(textures.get(oldest));
      textures.delete(oldest);
    }
    return texture;
  }

  /** Where the picture itself is, without the empty space object-fit leaves. */
  function frameOf(image) {
    const box = image.getBoundingClientRect();
    const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    return [
      box.left + (box.width - width) / 2,
      box.top + (box.height - height) / 2,
      width,
      height,
    ];
  }

  async function enter(image) {
    picture = image;
    if (!image.complete || !image.naturalWidth) return;
    if (!plane && !open()) return;
    let texture;
    try {
      texture = await load(image);
    } catch {
      return; // the picture cannot be read: leave it as it is
    }
    if (picture !== image) return;
    shown = image;
    plane.gl.bindTexture(plane.gl.TEXTURE_2D, texture);
    const [r, g, b] = getComputedStyle(image.closest('.mat')).backgroundColor.match(/[\d.]+/g);
    mat = [r / 255, g / 255, b / 255];
    if (grow < 0.02) {
      Object.assign(centre, pointer);
      Object.assign(speed, { x: 0, y: 0 });
    }
    if (running) return;
    running = true;
    plane.resize(SIZE, SIZE, Math.min(window.devicePixelRatio, 2));
    canvas.classList.add('is-open');
    previous = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(now) {
    const dt = Math.min((now - previous) / 1000, 0.032);
    previous = now;
    const isOpen = picture === shown && !document.documentElement.classList.contains('is-inspecting');
    grow += ((isOpen ? 1 : 0) - grow) * (1 - Math.exp(-(isOpen ? 11 : 16) * dt));

    // A loose spring towards the pointer, in small steps so it never blows up.
    for (let step = 0; step < 4; step++) {
      for (const axis of ['x', 'y']) {
        speed[axis] += ((pointer[axis] - centre[axis]) * 260 - speed[axis] * 25) * (dt / 4);
        centre[axis] += speed[axis] * (dt / 4);
      }
    }

    if (grow < 0.02 && !isOpen) {
      running = false;
      canvas.classList.remove('is-open');
      return;
    }

    const bend = (value) => Math.max(Math.min(value * 0.014, 13), -13);
    canvas.style.transform = `translate(${centre.x - SIZE / 2}px, ${centre.y - SIZE / 2}px)`;
    plane.draw({
      uDensity: canvas.width / SIZE,
      uGrow: grow,
      uBend: [bend(speed.x), bend(speed.y)],
      uCentre: [centre.x, centre.y],
      uFrame: frameOf(shown),
      uMat: mat,
      ...rings,
    });
    requestAnimationFrame(tick);
  }

  document.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }, { passive: true });
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || still.matches) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const image = event.target.closest?.('.mat img');
    if (!image) picture = null;
    else if (image !== picture) enter(image);
  });
  document.documentElement.addEventListener('pointerleave', () => {
    picture = null;
  });
}
