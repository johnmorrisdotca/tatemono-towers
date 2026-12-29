// The stage both the page and the pictures use: a sky light, a sun with shadows high over the viewer's left shoulder, and a soft fill from the other side.
import * as THREE from "three";

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
}

export function stage(canvas: HTMLCanvasElement, options: { keep?: boolean; shadows?: number } = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: options.keep ?? false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#e4ecfa", "#8c7d68", 2.3));
  const sun = new THREE.DirectionalLight("#fff1da", 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(options.shadows ?? 4096, options.shadows ?? 4096);
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#c3d2f2", 0.8);
  scene.add(fill);
  return { renderer, scene, sun, fill };
}

/** A sky for glass and metal to reflect: deep blue overhead, pale and clouded at the horizon, the warm ground below. */
export function sky(): THREE.Texture {
  const [width, height] = [128, 64];
  const data = new Uint8Array(width * height * 4);
  const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v + (b[i]! - v) * Math.min(1, Math.max(0, t)));
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      // the first row of the data is the bottom of the sphere
      const up = (row / (height - 1)) * 2 - 1;
      const cloud = Math.max(0, Math.sin(col * 0.29 + Math.sin(row * 0.4) * 2) * Math.sin(col * 0.11 + row * 0.23)) * Math.max(0, 1 - Math.abs(up - 0.25) * 3);
      const colour = up < 0 ? mix([150, 140, 126], [88, 82, 74], -up * 3) : mix(mix([226, 236, 246], [90, 140, 205], up * 1.6), [255, 255, 255], cloud * 0.9);
      data.set([...colour, 255], (row * width + col) * 4);
    }
  const texture = new THREE.DataTexture(data, width, height);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const SHINY = /^(glass(Silver|Blue|Green|Bronze)|aluminium|steel)$/;

/** Gives the sky to the parts of a landmark that shine. */
export function reflect(object: THREE.Object3D, texture: THREE.Texture): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && SHINY.test(child.name)) child.material.envMap = texture;
  });
}

/** Lights the ball that is looked at, from the camera's side whichever way it has turned. `az` is the camera's, in radians. */
export function light(set: Stage, centre: THREE.Vector3, radius: number, az: number): void {
  const toward = (turn: number, el: number, length: number) => new THREE.Vector3(Math.sin(turn) * Math.cos(el), Math.sin(el), Math.cos(turn) * Math.cos(el)).multiplyScalar(length);
  set.sun.position.copy(centre).add(toward(az - 0.75, 0.72, radius * 3));
  set.sun.target.position.copy(centre);
  set.fill.position.copy(centre).add(toward(az + 1.9, 0.25, radius * 3));
  const camera = set.sun.shadow.camera;
  camera.left = camera.bottom = -radius * 1.15;
  camera.right = camera.top = radius * 1.15;
  camera.near = radius * 0.5;
  camera.far = radius * 6;
  camera.updateProjectionMatrix();
  set.sun.shadow.normalBias = radius * 0.0012;
}
