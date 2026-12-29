// The stage both the demo and the pictures use: a sun with shadows and a sky light, over whatever backdrop the page paints behind the canvas.
import * as THREE from "three";
import { boundsOf, meshOf } from "../dist/index.js";
import { groupOf } from "../dist/three.js";

export function stage(canvas, width, height) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#cfe0ff", "#5a5248", 1.25));
  const sun = new THREE.DirectionalLight("#fff1da", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#9db8ff", 0.45);
  scene.add(fill);
  return { renderer, scene, sun, fill };
}

/** Lights the box that is looked at: the sun high over the viewer's left shoulder. */
export function light(set, centre, radius, az) {
  const toward = (turn, el, length) => new THREE.Vector3(Math.sin(turn) * Math.cos(el), Math.sin(el), Math.cos(turn) * Math.cos(el)).multiplyScalar(length);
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

export function landmark(id, detail) {
  const mesh = meshOf(id, detail);
  const object = groupOf(mesh);
  const bounds = boundsOf(mesh);
  return { object, bounds };
}
