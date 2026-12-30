// The view and its reflections share a sky in world directions. The low deck has
// a height in metres, so it joins the view only once the distance to each surface is known.
import {
  BufferGeometry,
  CubeCamera,
  DataTexture,
  DirectionalLight,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type Object3D,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { HOUR } from "./hour.ts";

export type Weather = "clear" | "clouds" | "low" | "overcast";
export type Time = "day" | "golden" | "dusk" | "night";
export const WEATHERS: readonly Weather[] = ["clear", "clouds", "low", "overcast"];
export const TIMES: readonly Time[] = ["day", "golden", "dusk", "night"];
/** The hour of the day, 0..24, that each name stands for. */
export const HOURS: Readonly<Record<Time, number>> = { day: 10, golden: 17.4, dusk: 18.25, night: 22 };

export interface SkyChoice {
  weather?: Weather;
  time?: Time;
  hour?: number;
  lamps?: boolean;
  brightness?: number;
  sunAzimuth?: number;
  cloudBase?: number;
  cloudTop?: number;
  seed?: number;
}

export interface Sky {
  readonly dome: Object3D;
  readonly sun: DirectionalLight;
  readonly environment: Texture;
  set(choice: SkyChoice): void;
  aim(centre: Vector3, radius: number): void;
  air(renderer: WebGLRenderer, camera: PerspectiveCamera, depth: Texture): void;
  drift(seconds: number): void;
  dispose(): void;
}

// Four independent fields of lattice values. The shape and lighting are evaluated at pixel resolution.
function lattice(): DataTexture {
  const bytes = new Uint8Array(256 * 256 * 4);
  let state = 719;
  for (let i = 0; i < bytes.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    bytes[i] = state >>> 24;
  }
  const map = new DataTexture(bytes, 256, 256);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

const VERTEX = `
attribute vec2 corner;
varying vec2 screen;
varying vec3 ray;
void main() {
  screen = corner * 0.5 + 0.5;
  vec4 p = inverse(projectionMatrix) * vec4(corner, 0.5, 1.0);
  ray = (p.xyz / -p.z) * mat3(viewMatrix);
  gl_Position = vec4(corner, 1.0, 1.0);
  #ifdef USE_REVERSED_DEPTH_BUFFER
    gl_Position.z = 0.0;
  #endif
}`;

const AIR_AND_SKY = `
varying vec3 ray;
uniform sampler2D field;
uniform vec2 offset;
uniform vec2 layer;
uniform vec3 sun;
uniform vec3 light;
uniform float night;
uniform float lamps;
uniform float daylight;
uniform float twilight;
uniform float warmth;
uniform float disc;
uniform float deck;
uniform bool low;

vec4 noiseAt(vec2 p, float width) {
  vec2 f = fract(p);
  vec2 uv = (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0;
  vec4 n = textureLod(field, uv, 0.0);
  return mix(n, vec4(0.5), smoothstep(0.45, 1.6, width));
}

vec3 horizon(vec3 dir) {
  float side = 0.5 + 0.5 * dot(dir.xz, sun.xz);
  vec3 noon = mix(vec3(0.76, 0.89, 1.05), vec3(1.48, 1.40, 1.26), side * side);
  vec3 sunset = mix(vec3(0.39, 0.30, 0.37), vec3(2.7, 1.24, 0.44), side * side);
  vec3 town = vec3(0.044, 0.055, 0.096) + lamps * vec3(0.060, 0.027, 0.009);
  vec3 sky = mix(town, mix(sunset, noon, daylight), twilight);
  return mix(sky, mix(town, vec3(0.58, 0.62, 0.68), 1.0 - night), deck);
}

vec3 cloudLight(float lit, float rim, float height) {
  vec3 shade = mix(vec3(0.19, 0.12, 0.17), vec3(0.37, 0.48, 0.66), daylight);
  vec3 edge = mix(vec3(1.06, 0.32, 0.17), vec3(1.62, 1.64, 1.68), daylight);
  vec3 colour = mix(shade, edge, lit) + rim * mix(vec3(1.8, 0.74, 0.32), light * 1.5, daylight);
  vec3 dark = vec3(0.016, 0.022, 0.042) + light * (0.046 * lit + 0.07 * rim);
  dark += vec3(0.086, 0.032, 0.008) * (1.0 - height) * lamps;
  return mix(dark, colour, twilight);
}

// Integrate only the part of the ray inside the slab. The cap also bounds a horizontal ray within it.
vec4 mist(vec3 origin, vec3 dir, float reach, float pixel) {
  float slope = abs(dir.y) < 0.00001 ? (dir.y < 0.0 ? -0.00001 : 0.00001) : dir.y;
  vec2 ends = (layer - origin.y) / slope;
  float start = max(0.0, min(ends.x, ends.y));
  float stop = min(min(reach, 24000.0), max(ends.x, ends.y));
  if (stop <= start) return vec4(0.0);
  float bias = smoothstep(300.0, 2400.0, stop - start);
  float previous = start;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fraction = (float(i) + 1.0) / 8.0;
    float nextEnd = mix(start, stop, mix(fraction, fraction * fraction, bias));
    float stride = nextEnd - previous;
    float t = previous + 0.5 * stride;
    previous = nextEnd;
    vec3 pos = origin + dir * t;
    float h = clamp((pos.y - layer.x) / (layer.y - layer.x), 0.0, 1.0);
    vec2 p = pos.xz / 265.0 + offset;
    float w = (t * pixel + stride * 0.32) / 265.0;
    vec4 a = noiseAt(p + h * vec2(0.28, -0.15), w);
    vec4 b = noiseAt(p * 3.73 + a.gb + h, w * 3.73);
    float n = a.r * 0.58 + b.g * 0.28 + noiseAt(p * 13.1 + b.rb + h * 2.0, w * 13.1).b * 0.14;
    float density = smoothstep(0.25, 0.58, n - 0.24 * pow(abs(h * 2.0 - 1.0), 3.0));
    float opacity = 1.0 - exp(-0.048 * stride * density);
    float lit = clamp(0.26 + 0.79 * h - 0.34 * n, 0.0, 1.0);
    vec3 col = cloudLight(lit, 0.0, h);
    sum += (1.0 - sum.a) * opacity * vec4(col, 1.0);
  }
  sum.rgb = mix(sum.rgb, horizon(dir) * sum.a, 1.0 - exp(-start * 0.00014));
  return sum;
}
`;

const SKY = `
uniform bool broken;
uniform bool reflection;

vec3 vault(vec3 d, float pixel) {
  float y = max(d.y, 0.0);
  float facing = max(dot(d, sun), 0.0);
  float angle = length(d - sun);
  vec3 blue = mix(vec3(0.086, 0.285, 0.69), vec3(0.022, 0.090, 0.31), sqrt(y));
  blue *= 0.88 + 0.54 * facing * facing;
  vec3 evening = mix(vec3(0.085, 0.165, 0.34), vec3(0.012, 0.037, 0.12), sqrt(y));
  vec3 zenith = mix(vec3(0.004, 0.009, 0.026), mix(evening, blue, daylight), twilight);
  vec3 sky = mix(zenith, horizon(d), exp(-y * (5.8 + warmth * 1.8)));
  sky += warmth * vec3(0.58, 0.115, 0.038) * exp(-abs(y - 0.13) * 9.0) * (0.16 + facing * facing);
  float radius = 0.0047;
  float edge = max(0.0002, pixel * 0.52);
  float disk = 1.0 - smoothstep(radius - edge, radius + edge, angle);
  float halo = 0.65 * exp(-angle * 4.7) + 4.0 * exp(-angle * 28.0);
  sky += light * (halo + disk * 32.0) * disc * smoothstep(-0.009, 0.0, d.y);

  vec2 q = 4.2 * d.xz / (0.52 + 0.85 * y);
  float width = length(fwidth(q));
  if (broken || deck > 0.0) {
    vec2 p = q + offset;
    vec4 wind = noiseAt(p * 1.48, width * 1.48);
    p += (wind.gb - 0.5) * 0.48;
    vec2 toward = (sun.xz - d.xz * sun.y) * 0.15 - d.xz * 0.12;
    const mat2 turn = mat2(1.68, 1.19, -1.19, 1.68);
    float mass = 0.0;
    float shadow = 0.0;
    float weight = 0.46;
    float scale = width;
    for (int i = 0; i < 6; i++) {
      float a = noiseAt(p, scale).r;
      mass += weight * a;
      if (i < 4) shadow += weight * noiseAt(p + toward, scale).r;
      else shadow += weight * a;
      p = turn * p + vec2(23.4, 7.9);
      toward = turn * toward * 0.84;
      weight *= 0.55;
      scale *= 2.06;
    }
    float feather = 0.046 + min(width, 0.14) * 0.32;
    float cover = smoothstep(0.49 - feather, 0.49 + feather, mass);
    float lit = clamp(0.43 + 4.9 * (mass - shadow) - 1.9 * (mass - 0.51) - 0.15 * y, 0.0, 1.0);
    float rim = (1.0 - smoothstep(0.48, 0.60, shadow)) * (0.13 + pow(facing, 6.0));
    vec3 cloud = cloudLight(lit, rim, lit);

    vec2 silk = q * vec2(1.1, 4.6) + offset * 0.53 + wind.ar * 0.52;
    float streak = noiseAt(silk, width * 4.6).g * 0.68 + noiseAt(silk * 3.1, width * 14.3).a * 0.32;
    float veil = smoothstep(0.46, 0.85, streak) * 0.28;
    sky = mix(sky, cloudLight(0.70, 0.0, 0.84), veil * smoothstep(0.0, 0.18, y));
    sky = mix(sky, cloud, cover * (1.0 - exp(-y * 19.0)));
    if (deck > 0.0) {
      float grey = (0.56 + 0.69 * sqrt(y)) * (1.15 - 0.30 * mass);
      vec3 roof = mix(cloudLight(0.12, 0.0, 0.12), vec3(0.94, 0.98, 1.04), daylight) * grey;
      sky = mix(horizon(d), roof, 1.0 - exp(-y * 8.0));
    }
  }
  return sky;
}
`;

const CITY = `
float lot(vec2 p) {
  vec3 v = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float stripe(float p, float width, float halfSize) {
  float edge = abs(fract(p) - 0.5);
  float w = max(0.001, width * 0.5);
  float line = 1.0 - smoothstep(halfSize - w, halfSize + w, edge);
  return mix(line, 2.0 * halfSize, smoothstep(0.35, 1.0, width));
}

vec3 city(vec3 d, float pixel, vec3 sky) {
  vec3 amber = lamps * vec3(1.22, 0.68, 0.24);
  vec3 ambient = horizon(d) * 0.19;
  vec2 plan = d.xz * 3.2 / max(-d.y, 0.13);
  float span = 3.2 * pixel / max(0.017, d.y * d.y);
  float road = max(stripe(plan.x, span, 0.072), stripe(plan.y, span, 0.058));
  float block = mix(lot(floor(plan + 0.5)), 0.5, smoothstep(0.35, 1.0, span));
  vec3 ground = ambient * (0.45 + 0.75 * block) * (1.0 - 0.57 * road);
  ground += amber * road * stripe((plan.x + plan.y) * 4.0, span * 4.0, 0.11) * 0.48;
  vec3 result = mix(ground, sky, smoothstep(-0.10, 0.0, d.y));
  float bearing = atan(d.x, d.z) / 6.2831853 + 0.5;
  for (int i = 0; i < 2; i++) {
    float row = float(i);
    float count = mix(94.0, 39.0, row);
    float across = bearing * count;
    vec2 id = vec2(mod(floor(across), count), row + 7.0);
    float height = 0.009 + pow(lot(id), 3.0) * mix(0.085, 0.21, row);
    float base = mix(-0.12, -0.39, row);
    float wall = stripe(across, pixel * count / 6.2831853, 0.46 - row * 0.085);
    wall *= (1.0 - smoothstep(height - pixel, height + pixel, d.y)) * smoothstep(base, base + 0.08, d.y);
    vec2 grid = vec2(across * 6.0, d.y * 52.0);
    vec2 stepSize = pixel * vec2(count * 6.0 / 6.2831853, 52.0);
    float pane = stripe(grid.x, stepSize.x, 0.29) * stripe(grid.y, stepSize.y, 0.24);
    float occupied = step(0.74, lot(floor(grid) + row));
    occupied = mix(occupied, 0.26, smoothstep(0.35, 1.0, max(stepSize.x, stepSize.y)));
    vec3 face = ambient * (0.53 + 1.12 * lot(id + 16.0) + 0.33 * pane);
    face += amber * occupied * pane;
    result = mix(result, mix(face, horizon(d), 0.26 - 0.21 * row), wall);
  }
  return mix(ground, result, smoothstep(-0.45, -0.30, d.y));
}

void main() {
  vec3 d = normalize(ray);
  float pixel = max(length(dFdx(d)), length(dFdy(d)));
  vec3 colour = vault(d, pixel);
  if (reflection) {
    if (low) {
      vec4 bank = mist(cameraPosition, d, 24000.0, pixel);
      colour = colour * (1.0 - bank.a) + bank.rgb;
    }
    if (d.y < 0.24) colour = city(d, pixel, colour);
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const AIR = `
varying vec2 screen;
uniform sampler2D depth;
uniform vec2 clipRange;
uniform float extinction;

void main() {
  vec3 d = normalize(ray);
  float pixel = max(length(dFdx(d)), length(dFdy(d)));
  float z = texture2D(depth, screen).r;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    z = 1.0 - z;
  #endif
  float nearZ = clipRange.x;
  float farZ = clipRange.y;
  #ifdef USE_LOGDEPTHBUF
    float axial = exp2(z * log2(1.0 + farZ)) - 1.0;
  #else
    float axial = nearZ * farZ / mix(farZ, nearZ, z);
  #endif
  bool background = z >= 1.0;
  float reach = background ? 24000.0 : axial * length(ray);
  float haze = 0.0;
  if (!background && reach > 200.0) {
    // Mean density along a sloping line through an exponential atmosphere.
    float start = max(0.0, cameraPosition.y + d.y * 200.0);
    float end = max(0.0, cameraPosition.y + d.y * reach);
    float change = abs(end - start) / 420.0;
    float mean = exp(-min(start, end) / 420.0);
    if (change > 0.001) mean *= (1.0 - exp(-change)) / change;
    haze = 1.0 - exp(-extinction * (reach - 200.0) * mean);
  }
  vec4 bank = vec4(0.0);
  if (low) bank = mist(cameraPosition, d, reach, pixel);
  float behind = haze * (1.0 - bank.a);
  float alpha = bank.a + behind;
  if (alpha <= 0.0) discard;
  gl_FragColor = vec4((bank.rgb + behind * horizon(d)) / alpha, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function createSky(renderer: WebGLRenderer, choice: SkyChoice = {}): Sky {
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 3;
  const centre = new Vector3();
  let radius = 1;

  function aim(at: Vector3, size: number): void {
    centre.copy(at);
    radius = Math.max(0.01, size);
    sun.position.copy(centre).addScaledVector(HOUR.sun.value, radius * 3);
    sun.target.position.copy(centre);
    const camera = sun.shadow.camera;
    camera.left = camera.bottom = -radius * 1.12;
    camera.right = camera.top = radius * 1.12;
    camera.near = radius;
    camera.far = radius * 5;
    camera.updateProjectionMatrix();
    sun.shadow.normalBias = radius * 0.001;
    sun.shadow.needsUpdate = true;
  }

  const uniforms = {
    ...HOUR,
    field: { value: lattice() },
    offset: { value: new Vector2() },
    layer: { value: new Vector2() },
    daylight: { value: 1 },
    twilight: { value: 1 },
    warmth: { value: 0 },
    disc: { value: 1 },
    deck: { value: 0 },
    low: { value: false },
    broken: { value: true },
    extinction: { value: 0 },
  };
  // The triangle has no area in a caller's override depth or picking pass.
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute("corner", new Float32BufferAttribute([-1, -1, 3, -1, -1, 3], 2));
  function screen(material: ShaderMaterial): Mesh<BufferGeometry, ShaderMaterial> {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.enableAll();
    return mesh;
  }
  function skyMaterial(reflection: boolean): ShaderMaterial {
    return new ShaderMaterial({
      uniforms: { ...uniforms, reflection: { value: reflection } },
      vertexShader: VERTEX,
      fragmentShader: AIR_AND_SKY + SKY + CITY,
      depthWrite: false,
      toneMapped: !reflection,
    });
  }
  const dome = screen(skyMaterial(false));
  dome.renderOrder = 1e9;
  const source = new Scene();
  const reflected = screen(skyMaterial(true));
  source.add(reflected);
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, depthBuffer: false, generateMipmaps: false });
  const capture = new CubeCamera(0.1, 10, cube);
  const generator = new PMREMGenerator(renderer);
  let filtered: WebGLRenderTarget | undefined;
  let baked = "";

  const overlay = new Scene();
  const depthMap = { value: null as Texture | null };
  const clipRange = new Vector2();
  const airMesh = screen(new ShaderMaterial({
    uniforms: { ...uniforms, depth: depthMap, clipRange: { value: clipRange } },
    vertexShader: VERTEX,
    fragmentShader: AIR_AND_SKY + AIR,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  }));
  overlay.add(airMesh);

  function air(output: WebGLRenderer, camera: PerspectiveCamera, depth: Texture): void {
    depthMap.value = depth;
    clipRange.set(camera.near, camera.far);
    const clear = output.autoClear;
    output.autoClear = false;
    try {
      output.render(overlay, camera);
    } finally {
      output.autoClear = clear;
      depthMap.value = null;
    }
  }

  let settings: SkyChoice = {};
  let elapsed = 0;
  function drift(seconds: number): void {
    elapsed += seconds;
    const seed = settings.seed ?? 7;
    uniforms.offset.value.set((seed * 17.37) % 251 - elapsed * 0.012, (seed * 41.79) % 253 + elapsed * 0.004);
  }

  function set(next: SkyChoice): void {
    settings = { ...settings, ...next };
    if (next.time !== undefined && next.hour === undefined) delete settings.hour;
    const { weather = "clouds", time = "day", hour = HOURS[time], lamps, brightness = 1, sunAzimuth, cloudBase = 420, cloudTop = 520 } = settings;
    const turn = (Math.max(0, Math.min(24, hour)) - 12) * Math.PI / 12;
    const bearing = sunAzimuth === undefined ? turn : sunAzimuth * Math.PI / 180;
    const elevation = 0.80 * Math.cos(turn);
    const moon = 1 - smooth(-0.24, -0.06, elevation);
    const high = elevation * (1 - 2 * moon);
    const flat = Math.sqrt(1 - high * high);
    const day = smooth(-0.065, 0.34, elevation);
    const night = 1 - smooth(-0.17, 0.10, elevation);
    const direct = smooth(-0.035, 0.22, elevation);
    const overcast = weather === "overcast";
    const low = weather === "low";

    HOUR.sun.value.set(Math.sin(bearing) * flat, high, Math.cos(bearing) * flat);
    HOUR.night.value = night;
    HOUR.lamps.value = lamps === undefined ? 1 - smooth(-0.06, 0.045, elevation) : Number(lamps);
    HOUR.light.value.setRGB(1 - 0.58 * moon, 0.39 + 0.54 * day + 0.21 * moon, 0.145 + 0.67 * day + 0.855 * moon);
    sun.color.copy(HOUR.light.value);
    sun.intensity = (3.45 * direct + 0.16 * moon * moon) * (overcast ? 0.035 : low ? 0.24 : weather === "clouds" ? 0.84 : 1);
    aim(centre, radius);
    uniforms.daylight.value = day;
    uniforms.twilight.value = smooth(-0.206, -0.014, elevation);
    uniforms.warmth.value = (1 - day) * uniforms.twilight.value;
    uniforms.disc.value = smooth(-0.06, 0.03, elevation) + 0.098 * moon;
    uniforms.deck.value = Number(overcast);
    uniforms.low.value = low;
    uniforms.broken.value = weather === "clouds";
    uniforms.layer.value.set(cloudBase, Math.max(cloudTop, cloudBase + 1));
    uniforms.extinction.value = (low ? 0.00019 : overcast ? 0.00014 : weather === "clouds" ? 0.000095 : 0.000055) * (1 - 0.4 * night);
    drift(0);
    renderer.toneMappingExposure = Math.max(0.5, Math.min(2, brightness));

    // Exposure is applied after lighting. Keep the texture already assigned to the scene.
    const key = [weather, turn, bearing, HOUR.lamps.value, cloudBase, cloudTop, settings.seed ?? 7, elapsed].join("/");
    if (filtered && key === baked) return;
    capture.update(renderer, source);
    filtered = generator.fromCubemap(cube.texture, filtered as Parameters<PMREMGenerator["fromCubemap"]>[1]);
    baked = key;
  }

  set(choice);
  return {
    dome,
    sun,
    environment: filtered!.texture,
    set,
    aim,
    air,
    drift,
    dispose() {
      geometry.dispose();
      dome.material.dispose();
      reflected.material.dispose();
      airMesh.material.dispose();
      uniforms.field.value.dispose();
      filtered?.dispose();
      generator.dispose();
      cube.dispose();
      sun.dispose();
    },
  };
}
