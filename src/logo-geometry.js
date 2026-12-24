import { ExtrudeGeometry, Float32BufferAttribute, Shape, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Letters are drawn on a 100-unit cap height, y up, baseline at 0.
const CAP_HEIGHT = 100;
const DEPTH = 24;
const BEVEL = 3;

const EXTRUDE = {
  depth: DEPTH,
  bevelEnabled: true,
  bevelThickness: BEVEL,
  bevelSize: BEVEL,
  bevelOffset: -0.8,
  bevelSegments: 8,
  curveSegments: 20,
};

const SERIF = 2.6; // thickness of the serif at its tip
const BRACKET = 12; // height of the curve that joins serif and stem

/** Upright stem with bracketed serifs. `stem`, `foot` and `head` are [left, right]. */
function stemShape({ stem, foot, head }) {
  const [sl, sr] = stem;
  const [fl, fr] = foot;
  const [hl, hr] = head;
  const top = CAP_HEIGHT;
  const s = new Shape();
  s.moveTo(fl, 0);
  s.lineTo(fr, 0);
  s.lineTo(fr, SERIF);
  s.quadraticCurveTo(sr, SERIF + 1, sr, BRACKET);
  s.lineTo(sr, top - BRACKET);
  s.quadraticCurveTo(sr, top - SERIF - 1, hr, top - SERIF);
  s.lineTo(hr, top);
  s.lineTo(hl, top);
  s.lineTo(hl, top - SERIF);
  s.quadraticCurveTo(sl, top - SERIF - 1, sl, top - BRACKET);
  s.lineTo(sl, BRACKET);
  s.quadraticCurveTo(sl, SERIF + 1, fl, SERIF);
  s.closePath();
  return s;
}

/** Bowl of the D: a hairline off the top serif that swells, then ends in a blade. */
function bowlShape() {
  const s = new Shape();
  s.moveTo(42, 100);
  s.lineTo(42, 100 - SERIF);
  s.lineTo(47, 100 - SERIF);
  s.bezierCurveTo(69, 100 - SERIF, 79, 80, 79, 50);
  s.bezierCurveTo(79, 27, 72, 10, 56, -1);
  s.bezierCurveTo(84, 1, 101, 21, 101, 50);
  s.bezierCurveTo(101, 80, 82, 100, 50, 100);
  s.closePath();
  return s;
}

/** Heavy stroke of the V: springs from the serif of the I, blade at the baseline. */
function vStrokeShape() {
  const s = new Shape();
  s.moveTo(153, 100);
  s.lineTo(176, 100);
  s.lineTo(209.5, 24);
  s.lineTo(199, -3);
  s.closePath();
  return s;
}

/**
 * Light arm of the V. Its outer edge continues the blade of the heavy stroke, and
 * its lower end is cut parallel to that stroke so an even gap stays between them.
 */
function vArmShape() {
  const s = new Shape();
  s.moveTo(211, 100);
  s.lineTo(211, 100 - SERIF);
  s.quadraticCurveTo(224.5, 99 - SERIF, 221, 84);
  s.lineTo(207.5, 48);
  s.lineTo(213.4, 34.5);
  s.lineTo(239, 100);
  s.closePath();
  return s;
}

/**
 * Smooths the rounded bevel without disturbing the flat faces next to it.
 * Averaging evenly would bend the big faces at their edges, and on chrome that
 * shows up as visible triangles, so faces are weighted by area and the front
 * and back are pinned to exactly +z / -z.
 */
function applyBevelNormals(geometry, creaseAngle) {
  const position = geometry.attributes.position;
  const minDot = Math.cos(creaseAngle);
  const faces = [];
  const facesAt = new Map();
  const keys = [];

  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, i + k));
    const weighted = b.clone().sub(a).cross(c.clone().sub(a));
    const face = { weighted, unit: weighted.clone().normalize() };
    faces.push(face);
    for (const v of [a, b, c]) {
      const key = v.toArray().map((n) => Math.round(n * 1e4)).join();
      keys.push(key);
      if (!facesAt.has(key)) facesAt.set(key, []);
      facesAt.get(key).push(face);
    }
  }

  const normals = [];
  const normal = new Vector3();
  keys.forEach((key, i) => {
    const own = faces[Math.floor(i / 3)];
    const near = facesAt.get(key).filter((face) => face.unit.dot(own.unit) > minDot);
    const cap = near.find((face) => Math.abs(face.unit.z) > 0.9999);
    if (cap) {
      normal.copy(cap.unit);
    } else {
      normal.set(0, 0, 0);
      near.forEach((face) => normal.add(face.weighted));
      normal.normalize();
    }
    normals.push(normal.x, normal.y, normal.z);
  });
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
}

/** The five pieces of the wordmark, left to right. */
export function createLogoShapes() {
  return [
    stemShape({ stem: [9, 28], foot: [0, 37], head: [0, 37] }),
    bowlShape(),
    stemShape({ stem: [121, 140], foot: [112, 149], head: [112, 149] }),
    vStrokeShape(),
    vArmShape(),
  ];
}

/** Returns one merged geometry, centred on the origin, with a cap height of 1. */
export function createLogoGeometry() {
  const parts = createLogoShapes().map((shape) => {
    const part = new ExtrudeGeometry(shape, EXTRUDE);
    part.clearGroups();
    applyBevelNormals(part, Math.PI / 6);
    return part;
  });

  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  geometry.scale(1 / CAP_HEIGHT, 1 / CAP_HEIGHT, 1 / CAP_HEIGHT);
  geometry.center();
  return geometry;
}
