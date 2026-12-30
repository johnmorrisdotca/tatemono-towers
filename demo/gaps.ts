// The dark in corners, under ledges and where one part meets another, drawn over the finished picture from how far off each pixel is.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

export interface Gaps {
  /** Darkens the picture just drawn. `reach` is how far off, in metres, one thing shades another. Gives back how far off each pixel is, for the air. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, reach: number): THREE.DepthTexture;
}

/** Whether a graphics chip draws this page: without one the extra pass costs seconds. */
export function quick(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const told = gl.getExtension("WEBGL_debug_renderer_info");
  return !/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(told ? told.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

const SHADE = `
uniform sampler2D depth;
uniform mat4 back;
uniform vec2 size;
uniform float reach;
uniform float focal;
varying vec2 at;
vec3 place(vec2 uv) {
  vec4 p = back * vec4(uv * 2.0 - 1.0, texture2D(depth, uv).x * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
void main() {
  if (texture2D(depth, at).x >= 1.0) { gl_FragColor = vec4(1.0); return; }
  vec3 p = place(at);
  vec2 px = 1.0 / size;
  // the face the pixel lies on, from whichever neighbour on each side is on the same surface
  vec3 r = place(at + vec2(px.x, 0.0)) - p, l = p - place(at - vec2(px.x, 0.0));
  vec3 u = place(at + vec2(0.0, px.y)) - p, d = p - place(at - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float wide = clamp(reach * focal / -p.z, 2.0, 120.0);
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  // seen from so far off that a metre is a pixel or two, the shading would be noise
  float worth = smoothstep(2.0, 6.0, focal / -p.z);
  if (worth <= 0.0) { gl_FragColor = vec4(1.0); return; }
  float hidden = 0.0;
  for (int i = 0; i < 24; i++) {
    float far = (float(i) + 0.5) / 24.0;
    float a = turn + float(i) * 2.3999632;
    vec3 v = place(at + vec2(cos(a), sin(a)) * far * wide * px) - p;
    float len = length(v) + 1e-4;
    hidden += max(0.0, dot(n, v) / len - 0.18) * (1.0 - smoothstep(reach * 0.6, reach * 2.0, len));
  }
  gl_FragColor = vec4(vec3(mix(1.0, clamp(1.0 - hidden * 0.075, 0.35, 1.0), worth)), 1.0);
}`;

export function gaps(scene: THREE.Scene): Gaps {
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) });
  const flat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const material = new THREE.ShaderMaterial({
    uniforms: { depth: { value: target.depthTexture }, back: { value: new THREE.Matrix4() }, size: { value: new THREE.Vector2() }, reach: { value: 1 }, focal: { value: 1 } },
    vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: SHADE,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const quad = new FullScreenQuad(material);
  return {
    draw(renderer, camera, reach) {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      // the ribs are left out: the shading is for the masses and the deep places, and ribs a pixel wide would speckle it. So is the sky, which is no distance off
      const ribs: THREE.Object3D[] = [];
      scene.traverse((child) => {
        if ((child.userData.rib || child.userData.backdrop) && child.visible) ribs.push(child);
      });
      for (const rib of ribs) rib.visible = false;
      scene.overrideMaterial = flat;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      for (const rib of ribs) rib.visible = true;
      const u = material.uniforms;
      u.back!.value.copy(camera.projectionMatrixInverse);
      u.size!.value.copy(size);
      u.reach!.value = reach;
      u.focal!.value = (camera.projectionMatrix.elements[5]! * size.y) / 2;
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      quad.render(renderer);
      renderer.autoClear = auto;
      renderer.shadowMap.autoUpdate = shadows;
      return target.depthTexture!;
    },
  };
}
