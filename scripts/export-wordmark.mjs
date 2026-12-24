// Writes the flat wordmark used in the header from the same shapes as the 3D logo.
import { writeFile } from 'node:fs/promises';
import { createLogoShapes } from '../src/logo-geometry.js';

const n = (value) => Number(value.toFixed(2));
const at = (point) => `${n(point.x)} ${n(100 - point.y)}`; // SVG y runs downwards

function toPath(shape) {
  const steps = shape.curves.map((curve) => {
    if (curve.isLineCurve) return `L${at(curve.v2)}`;
    if (curve.isQuadraticBezierCurve) return `Q${at(curve.v1)} ${at(curve.v2)}`;
    if (curve.isCubicBezierCurve) return `C${at(curve.v1)} ${at(curve.v2)} ${at(curve.v3)}`;
    throw new Error(`Unhandled curve: ${curve.type}`);
  });
  return `M${at(shape.curves[0].getPoint(0))}${steps.join('')}Z`;
}

const d = createLogoShapes().map(toPath).join('');
const svg = `<svg class="wordmark" viewBox="0 0 239 103" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>\n`;
await writeFile(new URL('../partials/wordmark.html', import.meta.url), svg);
console.log(`wordmark.html  ${svg.length} bytes`);
