// One landmark in 3D on a turntable. Nothing is drawn unless something changed, and each landmark is built once: the light mesh at once, the full one as soon
// as the worker has it.
import * as THREE from "three";
import { boundsOf, type Mesh, meshOf } from "../src/index.ts";
import { groupOf, surroundings } from "../src/three.ts";
import { gaps, quick } from "./gaps.ts";
import { light, stage } from "./stage.ts";

/** The view as `kazoku-view-controls` tells it: degrees turned and tipped, the zoom, and the move in pixels. */
export interface View {
  yaw: number;
  tilt: number;
  zoom: number;
  panX: number;
  panY: number;
}

export interface Viewer {
  show(id: string): void;
  look(view: View): void;
}

const FOV = 30;

interface Built {
  object: THREE.Object3D;
  centre: THREE.Vector3;
  size: THREE.Vector3;
  detail: "light" | "full";
}

function made(mesh: Mesh, detail: Built["detail"]): Built {
  const { min, max } = boundsOf(mesh);
  return {
    object: groupOf(mesh),
    centre: new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2),
    size: new THREE.Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2]),
    detail,
  };
}

export function viewer(canvas: HTMLCanvasElement): Viewer {
  const set = stage(canvas, { shadows: 2048, plain: true });
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10_000);
  const built = new Map<string, Built>();
  let shown: Built | undefined;
  let view: View = { yaw: 0, tilt: -8, zoom: 1, panX: 0, panY: 0 };
  let waiting = false;
  // the dark in corners is added when the picture has stood still a moment, and never where it would be slow
  const corners = quick(set.renderer) ? gaps(set.scene) : undefined;
  let still = 0;

  const draw = (): void => {
    waiting = false;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!shown || !width || !height) return;
    // with a graphics chip the picture is drawn finer than it is shown, up to a limit, so that thin ribs and small panes stay calm as it turns
    const fine = corners ? Math.min(2 * window.devicePixelRatio, Math.sqrt(6e6 / (width * height))) : 0;
    set.renderer.setPixelRatio(Math.max(Math.min(2, window.devicePixelRatio), fine));
    set.renderer.setSize(width, height, false);
    const az = (-view.yaw * Math.PI) / 180;
    // never from under the ground
    const el = (Math.max(0, -view.tilt) * Math.PI) / 180;
    const { centre, size } = shown;
    // the plan seen corner on is the widest it gets, so the thing keeps one size while it turns
    const across = Math.hypot(size.x, size.z);
    const half = Math.max(size.y / 2, across / 2 / (width / height)) * 1.08;
    const distance = half / Math.tan((FOV * Math.PI) / 360) + across / 2;
    camera.aspect = width / height;
    camera.zoom = view.zoom;
    camera.near = Math.max(0.5, distance / 200);
    camera.far = distance * 4;
    camera.position.copy(centre).add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance));
    camera.lookAt(centre);
    camera.setViewOffset(width, height, -view.panX, -view.panY, width, height);
    light(set, centre, Math.max(size.x, size.y, size.z) * 0.6, az);
    set.renderer.render(set.scene, camera);
    canvas.dataset.detail = shown.detail;
    clearTimeout(still);
    if (corners && shown.detail === "full")
      still = window.setTimeout(() => {
        set.renderer.render(set.scene, camera);
        corners.draw(set.renderer, camera, Math.max(2, half * 0.02));
      }, 250);
  };
  const ask = (): void => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(draw);
  };
  new ResizeObserver(ask).observe(canvas);

  const put = (next: Built): void => {
    if (shown) set.scene.remove(shown.object);
    shown = next;
    set.scene.add(next.object);
    ask();
  };
  const worker = new Worker(new URL("worker.js", document.baseURI), { type: "module" });
  worker.onmessage = (event: MessageEvent<(Mesh & { id: string }) | { radiance: Float32Array }>): void => {
    if ("radiance" in event.data) {
      set.scene.environment = surroundings({ radiance: event.data.radiance });
      ask();
      return;
    }
    const old = built.get(event.data.id)!;
    const next = made(event.data, "full");
    built.set(event.data.id, next);
    if (shown === old) put(next);
  };

  return {
    show(id) {
      let next = built.get(id);
      if (!next) {
        next = made(meshOf(id, "light"), "light");
        built.set(id, next);
        worker.postMessage(id);
      }
      delete canvas.dataset.detail;
      put(next);
    },
    look(next) {
      view = next;
      ask();
    },
  };
}
