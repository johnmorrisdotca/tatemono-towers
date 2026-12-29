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
