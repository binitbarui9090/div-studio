import {
  Group,
  MathUtils,
  Mesh,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { createLogoGeometry } from './logo-geometry.js';
import { createChromeMaterial, createStudioEnvironment } from './chrome-studio.js';

const FOV = 38;

/**
 * The chrome wordmark on a transparent canvas. The caller owns the animation loop
 * and places the logo in CSS pixels, measured from the centre of the canvas.
 */
export function createLogo(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;

  const scene = new Scene();
  scene.environment = createStudioEnvironment(renderer);

  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  const mesh = new Mesh(createLogoGeometry(), createChromeMaterial());
  const rig = new Group();
  rig.add(mesh);
  scene.add(rig);

  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  const modelWidth = max.x - min.x;
  const aspect = modelWidth / (max.y - min.y);
  let unitsPerPixel = 1;

  return {
    aspect,

    /** `logoWidth` is how wide the logo should appear when it faces the camera. */
    resize(width, height, logoWidth) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      unitsPerPixel = modelWidth / logoWidth;
      camera.aspect = width / height;
      camera.position.z = (height * unitsPerPixel) / (2 * Math.tan(MathUtils.degToRad(FOV / 2)));
      camera.updateProjectionMatrix();
    },

    render({ x, y, scale, spin, tilt, light }) {
      rig.position.set(x * unitsPerPixel, -y * unitsPerPixel, 0);
      rig.scale.setScalar(scale);
      rig.rotation.set(tilt, spin, 0);
      scene.environmentRotation.y = light;
      renderer.render(scene, camera);
    },
  };
}
