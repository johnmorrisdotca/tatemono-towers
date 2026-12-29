// The stage both the page and the pictures use: one warm sun with shadows, high over the viewer's left shoulder, and the sky and city round about for the rest.
// The page begins with a small cloudless sky and takes the cloudy one when it has been drawn.
import * as THREE from "three";
import { SUN_AZIMUTH, surroundings } from "../src/surroundings.ts";

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
}

export function stage(canvas: HTMLCanvasElement, options: { keep?: boolean; shadows?: number; plain?: boolean } = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: options.keep ?? false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  scene.environment = surroundings({ plain: options.plain ?? false });
  scene.environmentIntensity = 1.05;
  const sun = new THREE.DirectionalLight("#ffe6c2", 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(options.shadows ?? 4096, options.shadows ?? 4096);
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  return { renderer, scene, sun };
}

/**
 * Lights the ball that is looked at, from the camera's side whichever way it has turned. `az` is the camera's, in radians; `from` turns the sun from the
 * camera and `high` raises it.
 */
export function light(set: Stage, centre: THREE.Vector3, radius: number, az: number, from = -0.75, high = 0.72): void {
  const turn = az + from;
  set.sun.position.copy(centre).add(new THREE.Vector3(Math.sin(turn) * Math.cos(high), Math.sin(high), Math.cos(turn) * Math.cos(high)).multiplyScalar(radius * 3));
  set.sun.target.position.copy(centre);
  set.scene.environmentRotation.set(0, turn - SUN_AZIMUTH, 0);
  const camera = set.sun.shadow.camera;
  camera.left = camera.bottom = -radius * 1.15;
  camera.right = camera.top = radius * 1.15;
  camera.near = radius * 0.5;
  camera.far = radius * 6;
  camera.updateProjectionMatrix();
  set.sun.shadow.normalBias = radius * 0.0012;
}
