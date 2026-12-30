// One landmark in 3D on a turntable. Nothing is drawn unless something changed, and each landmark is built once: the light mesh at once, the full one as soon
// as the worker has it. Behind it is the sky asked for, photographed once that has arrived, and under it, unless it stands on its own, a square and a city.
import * as THREE from "three";
import { boundsOf, flatten, landmarkOf, type Mesh, meshOf } from "../src/index.ts";
import { extensions, sheets } from "../src/mesh.ts";
import { hasWindows } from "../src/surfaces.ts";
import { createPlace, createSky, groupOf, HOUR, lightWindows, loadPhotoSky, type PhotoName, type PhotoSky, photoFor, type Place, type Weather } from "../src/three.ts";
import { gaps, quick } from "./gaps.ts";
import { stage } from "./stage.ts";

/** The view as `kazoku-view-controls` tells it: degrees turned and tipped, the zoom, and the move in pixels. */
export interface View {
  yaw: number;
  tilt: number;
  zoom: number;
  panX: number;
  panY: number;
}

/** The hour, the lamps, the exposure and the weather to show it in. */
export interface Mood {
  hour: number;
  /** Unset, the lamps come on with the dark. */
  lamps: boolean | undefined;
  windows: "offices" | "moving" | "off";
  brightness: number;
  weather: Weather;
  /** With what stands around it: a city, a square, sand, water. */
  surroundings: boolean;
}

export interface Viewer {
  show(id: string): void;
  look(view: View): void;
  feel(mood: Mood): void;
}

// where the sun stands, turned from the front of the thing, in degrees
const SUN = -43;
const FOV = 30;
// a person's eye, in metres, and the tilt at which the camera has left the street and looks at the middle of the thing
const EYE = 2;
// pixels kept clear above the thing, where the 3D and Drawing switch lies over the picture, and below it
const HEAD = 46;
const FOOT = 4;
// the share of the picture's height a tall thing takes, and of its width a wide one
const FILL = 0.88;
// how many heights a thing is measured at to frame it
const STEPS = 400;
const RAISED = (25 * Math.PI) / 180;
// a thing far longer than it is high, a bridge, is first seen at a slant from nearer, above the water, and framed by what it covers from there
const LONG = 6;
const SLANT = (-34 * Math.PI) / 180;

// degrees the clouds behind a landmark are turned, from its id, so that neighbours differ
const spinOf = (id: string): number => ([...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % 201) - 100;

interface Built {
  id: string;
  object: THREE.Group;
  glass: boolean;
  centre: THREE.Vector3;
  size: THREE.Vector3;
  /** At each of `STEPS` heights, how far it reaches from the upright line through its middle; below 0 where nothing is. */
  reach: number[];
  /** For a long thing, a sample of its points. */
  points: number[] | undefined;
  detail: "light" | "full";
}

function made(mesh: Mesh, detail: Built["detail"], id: string): Built {
  const flat = flatten(mesh);
  const { min, max } = boundsOf(flat);
  const centre = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  const size = new THREE.Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const reach = new Array<number>(STEPS + 1).fill(-1);
  for (const { positions } of flat.groups)
    for (let i = 0; i < positions.length; i += 3) {
      const at = Math.round(((positions[i + 1]! - min[1]) / size.y) * STEPS);
      reach[at] = Math.max(reach[at]!, Math.hypot(positions[i]! - centre.x, positions[i + 2]! - centre.z));
    }
  let points: number[] | undefined;
  if (Math.max(size.x, size.z) > LONG * size.y) {
    points = [];
    for (const { positions } of flat.groups) for (let i = 0; i < positions.length; i += 3 * 7) points.push(positions[i]!, positions[i + 1]!, positions[i + 2]!);
  }
  const glass = landmarkOf(id).setting?.show !== false && mesh.groups.some((part) => hasWindows(part.material));
  return { id, object: groupOf(mesh, id), glass, centre, size, reach, points, detail };
}

function colours(picture: THREE.DataTexture, step: number): void {
  const { width, height } = picture.image;
  const data = picture.image.data as Uint8Array;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const wave = (x + y + step) % 32;
      data[i] = wave < 8 ? 255 : 0;
      data[i + 1] = wave >= 8 && wave < 16 ? 225 : wave < 8 ? 65 : 0;
      data[i + 2] = wave >= 8 && wave < 24 ? 255 : 0;
      data[i + 3] = 255;
    }
  }
  picture.needsUpdate = true;
}

export function viewer(canvas: HTMLCanvasElement, showWindows: (glass: boolean) => void): Viewer {
  const set = stage(canvas, { shadows: 2048, plain: true });
  set.scene.remove(set.sun, set.sun.target);
  let mood: Mood = { hour: 10, lamps: undefined, brightness: 1, weather: "clouds", surroundings: true, windows: "offices" };
  const picture = new THREE.DataTexture(new Uint8Array(96 * 48 * 4), 96, 48);
  picture.needsUpdate = true;
  let moving = 0;
  const sky = createSky(set.renderer, { sunAzimuth: SUN, weather: mood.weather, hour: mood.hour });
  set.scene.add(sky.dome, sky.sun, sky.sun.target);
  set.scene.environment = sky.environment;
  set.scene.environmentIntensity = 1;
  // the photographed skies that have arrived; each is fetched the first time it is chosen
  const photos = new Map<PhotoName, PhotoSky | undefined>();
  let changed = true;
  let place: (Place & { id: string }) | undefined;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10_000);
  const built = new Map<string, Built>();
  let shown: Built | undefined;
  let view: View = { yaw: 0, tilt: 0, zoom: 1, panX: 0, panY: 0 };
  let waiting = false;
  // the dark in corners is added when the picture has stood still a moment, and never where it would be slow
  const corners = quick(set.renderer) ? gaps(set.scene) : undefined;
  let still = 0;
  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
  stillness.addEventListener("change", () => ask());
  // nothing is drawn while the picture is scrolled out of sight
  let seen = true;

  // with a graphics chip the picture is drawn finer than it is shown, up to a limit, so that thin ribs and small panes stay calm as it turns; without one,
  // only once it has stood still
  const fineness = (width: number, height: number): number => Math.max(Math.min(2, window.devicePixelRatio), Math.min(2 * window.devicePixelRatio, Math.sqrt(6e6 / (width * height))));

  const draw = (): void => {
    waiting = false;
    clearTimeout(moving);
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!seen || !shown || !width || !height) return;
    set.renderer.setPixelRatio(corners ? fineness(width, height) : Math.min(2, window.devicePixelRatio));
    set.renderer.setSize(width, height, false);
    const az = (-view.yaw * Math.PI) / 180 + (shown.points ? SLANT : 0);
    // never from under the ground
    const el = (Math.max(0, -view.tilt) * Math.PI) / 180;
    const { centre, size } = shown;
    // the plan seen corner on is the widest it gets, so the thing keeps one size while it turns
    const across = Math.hypot(size.x, size.z);
    const half = Math.max((size.y / 2) * (height / (height - HEAD - FOOT)), (across / 2 / (width / height)) * 1.08);
    const distance = shown.points ? across * 0.66 : half / Math.tan((FOV * Math.PI) / 360) + across / 2;
    const eye = shown.points ? size.y * 0.55 : EYE;
    camera.aspect = width / height;
    camera.near = Math.max(0.5, distance / 200);
    camera.far = Math.max(distance * 4, 14_000);
    // as a person in the street sees it: the camera is level at eye height and the lens is shifted up, so that walls stand upright and glass mirrors the
    // sky and not the ground. Tilting lifts the camera until it looks at the middle
    const aim = centre.clone().setY(eye + (centre.y - eye) * Math.min(1, el / RAISED));
    camera.position.copy(aim).add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance));
    camera.lookAt(aim);
    // what it covers, as tangents of the angle off the lens's axis, whichever side is turned to the camera
    let [top, bottom, side] = [-Infinity, Infinity, 0];
    shown.reach.forEach((out, i) => {
      if (out < 0) return;
      const up = centre.y + (i / STEPS - 0.5) * size.y - aim.y;
      for (const near of [out, -out]) {
        const tangent = (up * Math.cos(el) - near * Math.sin(el)) / (distance - near * Math.cos(el) - up * Math.sin(el));
        top = Math.max(top, tangent);
        bottom = Math.min(bottom, tangent);
      }
      side = Math.max(side, out / Math.sqrt((distance - up * Math.sin(el)) ** 2 - (out * Math.cos(el)) ** 2));
    });
    // pixels for each unit of tangent: the lens is chosen so the thing fills the picture and stays under the switch
    let focal = Math.min(Math.min(FILL * height, height - HEAD - FOOT) / (top - bottom), (FILL * width) / (2 * side));
    let middle = 0;
    if (shown.points) {
      // by what it covers from here, end to end
      camera.updateMatrixWorld();
      const point = new THREE.Vector3();
      let [left, right] = [Infinity, -Infinity];
      [top, bottom] = [-Infinity, Infinity];
      for (let i = 0; i < shown.points.length; i += 3) {
        point.fromArray(shown.points, i).applyMatrix4(camera.matrixWorldInverse);
        if (point.z > -1) continue;
        const [x, y] = [point.x / -point.z, point.y / -point.z];
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.max(top, y);
        bottom = Math.min(bottom, y);
      }
      focal = Math.min((height - HEAD - FOOT) / (top - bottom), (0.97 * width) / (right - left));
      middle = ((left + right) / 2) * focal * view.zoom;
    }
    camera.zoom = (view.zoom * focal * Math.tan((FOV * Math.PI) / 360)) / (height / 2);
    const shift = ((top + bottom) / 2) * focal * view.zoom;
    camera.setViewOffset(width, height, middle - view.panX, -view.panY - shift - (HEAD - FOOT) / 2, width, height);
    weather();
    ground();
    const moves = shown.glass && mood.windows === "moving" && !stillness.matches;
    if (shown.glass && mood.windows === "moving") colours(picture, moves ? Math.floor(performance.now() / 100) : 0);
    place?.clearFor(camera.position);
    sky.aim(centre, Math.max(size.x, size.y, size.z) * 0.6);
    // the warning lamps blink slowly while the picture is being drawn anyway, and burn steadily when it rests
    HOUR.blink.value = stillness.matches || performance.now() % 2400 < 1700 ? 1 : 0;
    set.renderer.render(set.scene, camera);
    // low cloud hangs in front of the thing as well as behind it, so it cannot wait for the picture to stand still
    if (mood.weather === "low" && corners) sky.air(set.renderer, camera, corners.draw(set.renderer, camera, Math.max(2, half * 0.02)));
    canvas.dataset.detail = shown.detail;
    clearTimeout(still);
    delete canvas.dataset.still;
    if (moves) moving = window.setTimeout(ask, 100);
    else if (shown.detail === "full")
      still = window.setTimeout(() => {
        set.renderer.setPixelRatio(fineness(width, height));
        set.renderer.setSize(width, height, false);
        HOUR.blink.value = 1;
        set.renderer.render(set.scene, camera);
        if (corners) sky.air(set.renderer, camera, corners.draw(set.renderer, camera, Math.max(2, half * 0.02)));
        canvas.dataset.still = "";
      }, 250);
  };
  // the sky as asked, and its photograph when it is here
  const weather = (): void => {
    if (!changed) return;
    changed = false;
    const name = photoFor(mood.weather, mood.hour);
    if (!photos.has(name)) {
      photos.set(name, undefined);
      loadPhotoSky(new URL("skies", document.baseURI).href, name).then(
        (photo) => {
          photos.set(name, photo);
          changed = true;
          ask();
        },
        // without it the drawn sky stays
        () => {},
      );
    }
    sky.set({ weather: mood.weather, hour: mood.hour, lamps: mood.lamps, brightness: mood.brightness, photo: photos.get(name), spin: spinOf(shown!.id) });
  };
  const ground = (): void => {
    const { id, size } = shown!;
    const wanted = mood.surroundings;
    if (place && (!wanted || place.id !== id)) {
      set.scene.remove(place.object);
      place.dispose();
      place = undefined;
    }
    if (place || !wanted) return;
    place = Object.assign(createPlace({ clear: Math.max(size.x, size.z) / 2, height: size.y, surroundings: landmarkOf(id).setting?.surroundings ?? "city" }), { id });
    set.scene.add(place.object);
  };
  const ask = (): void => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(draw);
  };
  new ResizeObserver(ask).observe(canvas);
  new IntersectionObserver((entries) => {
    seen = entries.at(-1)!.isIntersecting;
    if (seen) ask();
    else {
      clearTimeout(still);
      clearTimeout(moving);
    }
  }).observe(canvas);

  const light = (building: Built): void => {
    if (!building.glass) return;
    if (mood.windows === "offices") lightWindows(building.object, null);
    else lightWindows(building.object, picture, { strength: mood.windows === "off" ? 0 : 1 });
  };
  const put = (next: Built): void => {
    // the one put away keeps its numbers and gives back its place on the graphics card
    if (shown && shown !== next) {
      set.scene.remove(shown.object);
      shown.object.traverse((part) => {
        if (part instanceof THREE.InstancedMesh) part.dispose();
        if (part instanceof THREE.Mesh || part instanceof THREE.Points) part.geometry.dispose();
      });
    }
    changed ||= shown?.id !== next.id;
    shown = next;
    showWindows(next.glass);
    light(next);
    set.scene.add(next.object);
    ask();
  };
  const worker = new Worker(new URL("worker.js", document.baseURI), { type: "module" });
  worker.onmessage = (event: MessageEvent<Mesh & { id: string; layout: { sheets?: number[]; extensions?: NonNullable<ReturnType<typeof extensions.get>> }[] }>): void => {
    event.data.groups.forEach((group, i) => {
      const layout = event.data.layout[i]!;
      if (layout.sheets) sheets.set(group, layout.sheets);
      if (layout.extensions) extensions.set(group, layout.extensions);
    });
    const old = built.get(event.data.id)!;
    const next = made(event.data, "full", event.data.id);
    built.set(event.data.id, next);
    if (shown === old) put(next);
  };

  return {
    show(id) {
      let next = built.get(id);
      if (!next) {
        next = made(meshOf(id, "light"), "light", id);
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
    feel(next) {
      mood = next;
      if (shown) light(shown);
      changed = true;
      ask();
    },
  };
}
