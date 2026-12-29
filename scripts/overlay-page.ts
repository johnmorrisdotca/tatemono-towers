// The browser half of scripts/overlay.ts: draws a landmark's silhouette from a given side and lays its outline over a photograph.
import * as THREE from "three";
import { boundsOf, meshOf } from "../src/index.ts";
import { groupOf } from "../src/three.ts";

export interface Overlay {
  id: string;
  /** The photograph, as a data URL. */
  photo: string;
  /** Where the middle of the foot and the highest point stand in the photograph, in its pixels. */
  base: [number, number];
  top: [number, number];
  /** The side the photograph was taken from, and how far off the camera stood, in metres. */
  az: number;
  distance: number;
  /** How high above the ground the camera stood. */
  eye?: number;
}

declare global {
  interface Window {
    overlay: (shot: Overlay) => Promise<string>;
  }
}

window.overlay = async (shot) => {
  const [width, height] = [1400, 2400];
  const mesh = meshOf(shot.id, "full");
  const bounds = boundsOf(mesh);
  const tall = bounds.max[1];
  const object = groupOf(mesh);
  const white = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) child.material = white;
  });
  const scene = new THREE.Scene();
  scene.add(object);
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  const az = (shot.az * Math.PI) / 180;
  const eye = new THREE.Vector3(Math.sin(az) * shot.distance, shot.eye ?? 2, Math.cos(az) * shot.distance);
  const camera = new THREE.PerspectiveCamera(1, width / height, 1, shot.distance * 3);
  camera.position.copy(eye);
  // looking level, as a lens does that keeps upright lines upright, with the frame moved up over the tower
  camera.lookAt(0, eye.y, 0);
  const reach = Math.max(tall - eye.y, eye.y) * 1.08;
  camera.fov = (2 * Math.atan(reach / shot.distance) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const pixel = (y: number): [number, number] => {
    const p = new THREE.Vector3(0, y, 0).project(camera);
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  };
  const [from, to] = [pixel(0), pixel(tall)];

  // the outline: the pixels of the silhouette that touch the outside
  const mask = document.createElement("canvas");
  [mask.width, mask.height] = [width, height];
  const m = mask.getContext("2d")!;
  m.drawImage(renderer.domElement, 0, 0);
  const image = m.getImageData(0, 0, width, height);
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && image.data[(y * width + x) * 4 + 3]! > 120;
  const edge = m.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (on(x, y) && !(on(x - 2, y) && on(x + 2, y) && on(x, y - 2) && on(x, y + 2))) edge.data.set([255, 0, 190, 255], (y * width + x) * 4);
  m.putImageData(edge, 0, 0);

  const photo = new Image();
  photo.src = shot.photo;
  await photo.decode();
  const rise = Math.hypot(shot.top[0] - shot.base[0], shot.top[1] - shot.base[1]);
  const scale = 1100 / rise;
  const out = document.createElement("canvas");
  [out.width, out.height] = [760, 1200];
  const c = out.getContext("2d")!;
  c.fillStyle = "#333";
  c.fillRect(0, 0, out.width, out.height);
  c.translate(380 - ((shot.base[0] + shot.top[0]) / 2) * scale, 40 - shot.top[1] * scale);
  c.scale(scale, scale);
  c.drawImage(photo, 0, 0);
  const grow = rise / Math.hypot(to[0] - from[0], to[1] - from[1]);
  c.translate(shot.base[0], shot.base[1]);
  c.rotate(Math.atan2(shot.top[1] - shot.base[1], shot.top[0] - shot.base[0]) - Math.atan2(to[1] - from[1], to[0] - from[0]));
  c.scale(grow, grow);
  c.translate(-from[0], -from[1]);
  c.drawImage(mask, 0, 0);
  renderer.dispose();
  return out.toDataURL("image/png");
};
