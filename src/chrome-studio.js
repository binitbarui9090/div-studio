import {
  BackSide,
  Color,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
} from 'three';

// Chrome has no look of its own: everything visible on it is this studio, lit in
// the four box model colours. Angles are in degrees. Azimuth 0 is behind the
// camera, 90 is screen right. A letter's flat face only ever sees a window about
// 25 degrees wide, so the soft edges and slants here become gradients on the metal.
const APRICOT = '#f6ae64';
const STRAW = '#ffe28c';
const CELERY = '#a3cf8b';
const SKY = '#79b0ee';
const WHITE = '#ffffff';

const LIGHTS = [
  // in front of the logo: these sit on the flat faces most of the time
  { color: WHITE, azimuth: -22, elevation: -5, width: 18, height: 12, soft: 7, slant: 1.2, power: 1 },
  { color: SKY, azimuth: 6, elevation: 4, width: 18, height: 8, soft: 5, slant: 1.6, power: 0.9 },
  // sides: narrow and bright, these flash past as the logo turns
  { color: WHITE, azimuth: 36, elevation: 4, width: 14, height: 90, soft: 6, slant: -0.6, power: 1.9 },
  { color: APRICOT, azimuth: 60, elevation: 0, width: 12, height: 120, soft: 5, slant: 0.3, power: 2 },
  { color: WHITE, azimuth: 108, elevation: 6, width: 24, height: 80, soft: 10, slant: 0.8, power: 1.8 },
  { color: CELERY, azimuth: 142, elevation: 0, width: 12, height: 100, soft: 6, slant: 0.4, power: 1.7 },
  { color: STRAW, azimuth: -52, elevation: 0, width: 9, height: 120, soft: 4, slant: -0.3, power: 1.9 },
  { color: WHITE, azimuth: -86, elevation: 0, width: 24, height: 110, soft: 8, slant: 0.5, power: 1.9 },
  // behind the logo
  { color: WHITE, azimuth: 176, elevation: 0, width: 12, height: 120, soft: 5, slant: -0.4, power: 2 },
  { color: SKY, azimuth: -138, elevation: -4, width: 34, height: 40, soft: 11, slant: -0.9, power: 1.5 },
  // ceiling and floor, seen by the bevels and serifs
  { color: WHITE, azimuth: 0, elevation: 72, width: 720, height: 40, soft: 10, slant: 0, power: 1.9 },
  { color: APRICOT, azimuth: 0, elevation: -46, width: 720, height: 14, soft: 6, slant: 0, power: 1.4 },
];
const AMBIENT = 0.015;

const rad = MathUtils.degToRad;

function createStudioMaterial() {
  return new ShaderMaterial({
    side: BackSide,
    toneMapped: false,
    defines: { LIGHT_COUNT: LIGHTS.length },
    uniforms: {
      ambient: { value: AMBIENT },
      // azimuth, elevation, half width, half height
      boxes: {
        value: LIGHTS.map(
          (l) => new Vector4(rad(l.azimuth), rad(l.elevation), rad(l.width / 2), rad(l.height / 2)),
        ),
      },
      // edge softness, slant, power
      looks: { value: LIGHTS.map((l) => new Vector3(rad(l.soft), l.slant, l.power)) },
      colors: { value: LIGHTS.map((l) => new Color(l.color)) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #define TAU 6.28318530718
      uniform float ambient;
      uniform vec4 boxes[LIGHT_COUNT];
      uniform vec3 looks[LIGHT_COUNT];
      uniform vec3 colors[LIGHT_COUNT];
      varying vec3 vDirection;

      float band(float distance, float halfSize, float soft) {
        return 1.0 - smoothstep(halfSize - soft, halfSize + soft, abs(distance));
      }

      void main() {
        vec3 dir = normalize(vDirection);
        float azimuth = atan(dir.x, dir.z);
        float elevation = asin(clamp(dir.y, -1.0, 1.0));
        vec3 light = vec3(ambient);
        for (int i = 0; i < LIGHT_COUNT; i++) {
          vec4 box = boxes[i];
          vec3 look = looks[i];
          float dy = elevation - box.y;
          float dx = mod(azimuth - box.x + look.y * dy + 0.5 * TAU, TAU) - 0.5 * TAU;
          light += band(dx, box.z, look.x) * band(dy, box.w, look.x) * look.z * colors[i];
        }
        gl_FragColor = vec4(light, 1.0);
      }
    `,
  });
}

export function createStudioEnvironment(renderer) {
  const room = new Scene();
  const dome = new Mesh(new SphereGeometry(10, 64, 32), createStudioMaterial());
  room.add(dome);

  const pmrem = new PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(room, 0, 0.1, 100, { size: 512 });
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return texture;
}

export function createChromeMaterial() {
  return new MeshPhysicalMaterial({
    color: 0xf2f2f4,
    metalness: 1,
    roughness: 0.09,
  });
}
