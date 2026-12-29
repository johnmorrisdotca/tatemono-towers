// The page the close-up pictures are taken from: it is bundled and handed to the browser by scripts/shoot.ts.
import * as THREE from "three";
import { boundsOf, meshOf } from "../src/index.ts";
import { groupOf } from "../src/three.ts";
import { gaps } from "../demo/gaps.ts";
import { light, stage } from "../demo/stage.ts";

interface Shot {
  name: string;
  width: number;
  height: number;
  items: { id: string; detail: "light" | "full" }[];
  gap?: number;
  az?: number;
  el?: number;
  look?: [number, number, number];
  span?: number;
  perspective?: boolean;
  /** Where the camera stands, and how wide it sees: to take a picture from where a photograph was taken. */
  from?: [number, number, number];
  fov?: number;
  shadow?: number;
  /** A daytime sky behind, in place of the night. */
  day?: boolean;
  /** The sky behind, as CSS colours from the top down, to match a photograph's. */
  behind?: [string, string];
  /** Where the sun stands: turned from the camera, and raised, in degrees. */
  sun?: [number, number];
}

declare global {
  interface Window {
    shoot: (shot: Shot) => { triangles: number; half: number; centre: number[] };
  }
}

function landmark(id: string, detail: "light" | "full") {
  const mesh = meshOf(id, detail);
  return { object: groupOf(mesh), bounds: boundsOf(mesh) };
}

/** shot: { width, height, items:[{id, detail}], az, el, look:[x,y,z], span } - one orthographic or perspective picture. */
window.shoot = (shot) => {
  const set = stage(document.getElementById("c") as HTMLCanvasElement, { keep: true });
  // drawn twice as fine as it is shown, so that nothing finer than a pixel crawls or speckles
  set.renderer.setPixelRatio(2);
  if (shot.day || shot.behind) set.renderer.domElement.style.background = `linear-gradient(${(shot.behind ?? ["#7fa8dc", "#dde9f4"]).join(", ")})`;
  set.renderer.setSize(shot.width, shot.height, false);
  const things = shot.items.map((item) => ({ ...landmark(item.id, item.detail), item }));
  const gap = shot.gap ?? 8;
  const widths = things.map((t) => t.bounds.max[0] - t.bounds.min[0]);
  const total = widths.reduce((a: number, b: number) => a + b, 0) + gap * (things.length - 1);
  let x = -total / 2;
  const box = new THREE.Box3();
  things.forEach((thing, i) => {
    thing.object.position.x = things.length > 1 ? x - thing.bounds.min[0] : 0;
    x += widths[i] + gap;
    set.scene.add(thing.object);
    box.expandByObject(thing.object);
  });
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  if (shot.look) centre.set(shot.look[0], shot.look[1], shot.look[2]);
  const az = (shot.az ?? 0) * Math.PI / 180;
  const el = (shot.el ?? 0) * Math.PI / 180;
  const aspect = shot.width / shot.height;
  const toward = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  const up = new THREE.Vector3().crossVectors(toward, right);
  // the span needed to hold every corner of the box
  let halfW = 0;
  let halfH = 0;
  for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
    const p = new THREE.Vector3(cx, cy, cz).sub(centre);
    halfW = Math.max(halfW, Math.abs(p.dot(right)));
    halfH = Math.max(halfH, Math.abs(p.dot(up)));
  }
  const half = shot.span ? shot.span / 2 : Math.max(halfH, halfW / aspect) * 1.06;
  const radius = Math.max(size.x, size.y, size.z);
  const far = radius * 6 + 200;
  let camera: THREE.Camera;
  if (shot.perspective) {
    const fov = 30;
    camera = new THREE.PerspectiveCamera(fov, aspect, half / 20, far * 4);
    camera.position.copy(centre).addScaledVector(toward, half / Math.tan((fov * Math.PI) / 360));
  } else {
    camera = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.1, far * 2);
    camera.position.copy(centre).addScaledVector(toward, far);
  }
  if (shot.from) {
    // the near plane follows how far off the camera stands, so that faces a little apart do not flicker through each other
    camera = new THREE.PerspectiveCamera(shot.fov ?? 30, aspect, Math.max(1, centre.distanceTo(new THREE.Vector3(...shot.from)) / 40), 20000);
    camera.position.set(...shot.from);
  }
  camera.lookAt(centre);
  light(set, centre, shot.shadow ?? Math.max(half, radius * 0.4), shot.from ? Math.atan2(shot.from[0], shot.from[2]) : az, shot.sun ? (shot.sun[0] * Math.PI) / 180 : undefined, shot.sun ? (shot.sun[1] * Math.PI) / 180 : undefined);
  set.renderer.render(set.scene, camera!);
  const triangles = set.renderer.info.render.triangles;
  if ((shot as { ao?: boolean }).ao !== false && camera! instanceof THREE.PerspectiveCamera) gaps(set.scene).draw(set.renderer, camera, Math.max(2, half * 0.04));
  return { triangles, half, centre: centre.toArray() };
};
