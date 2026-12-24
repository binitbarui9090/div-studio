// Writes the logo to public/models/div-logo.glb for Blender, Spline, Figma plugins etc.
import { mkdir, writeFile } from 'node:fs/promises';
import { Mesh, MeshStandardMaterial, Scene } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLogoGeometry } from '../src/logo-geometry.js';

// GLTFExporter expects the browser's FileReader; Node only has Blob.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const geometry = createLogoGeometry();
geometry.deleteAttribute('uv');

const logo = new Mesh(
  mergeVertices(geometry, 1e-5),
  new MeshStandardMaterial({ name: 'Chrome', color: 0xe9e9ec, metalness: 1, roughness: 0.09 }),
);
logo.name = 'DIV_logo';
const scene = new Scene();
scene.add(logo);

const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
const directory = new URL('../public/models/', import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL('div-logo.glb', directory), Buffer.from(glb));
console.log(`div-logo.glb  ${(glb.byteLength / 1024).toFixed(0)} KB`);
