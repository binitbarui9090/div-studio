// The smallest useful WebGL set-up: one rectangle that fills its canvas and one
// fragment shader that colours it.

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** Returns null when WebGL is not available, so callers can leave the page as it is. */
export function createPlane(canvas, fragment, options) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, ...options });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  const places = new Map();
  const place = (name) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name);
  };

  return {
    gl,
    resize(width, height, density) {
      canvas.width = Math.max(Math.round(width * density), 1);
      canvas.height = Math.max(Math.round(height * density), 1);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    /** Uniforms by name: a number, or an array of 2 to 4 numbers. */
    draw(uniforms) {
      for (const [name, value] of Object.entries(uniforms)) {
        if (typeof value === 'number') gl.uniform1f(place(name), value);
        else gl[`uniform${value.length}fv`](place(name), value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** A CSS custom property such as --margin as three numbers from 0 to 1. */
export function colourOf(name) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const full = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
  return [1, 3, 5].map((at) => parseInt(full.slice(at, at + 2), 16) / 255);
}
