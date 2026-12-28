import { Color, DataTexture, DoubleSide, FloatType, FrontSide, MeshStandardMaterial, NearestFilter, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector4 } from 'three';
import { lookOf } from './palette';

const WIDTH = 64;
/** Opacity from which a structure belongs to the solid material. */
export const SPLIT = 0.34;
const texture = (data, type) => {
  const t = new DataTexture(data, WIDTH, data.length / 4 / WIDTH, RGBAFormat, type);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
};

// uCut = plane normal and offset. A zero normal removes nothing.
const CUT = 'if (dot(vWorld, uCut.xyz) > uCut.w) discard;';
const LOOKUP = /* glsl */ `
  uniform sampler2D uState, uTint, uAxis, uCenter;
  attribute float aIndex;
  attribute float aAo;
  varying vec4 vState;
  varying vec4 vTint;
  varying float vAo;
  ivec2 cell() { int i = int(aIndex + 0.5); return ivec2(i % ${WIDTH}, i / ${WIDTH}); }
`;

/**
 * Materials that share per-structure data textures:
 *  - `solid` draws opaque structures with lighting, baked occlusion and procedural tissue detail. While one fades it is
 *    dithered, because blended surfaces would need sorting to show the near side in front,
 *  - `ghost` draws translucent ones as an x-ray shell,
 *  - `face` and `edge` draw the flat faces of a section and their outlines.
 * uState: r = opacity, g = highlight (0.5 hover, 1 selected). uCenter.w = tissue kind.
 */
export function createBodyMaterials(catalog) {
  const rows = Math.ceil(catalog.structures.length / WIDTH);
  const size = WIDTH * rows * 4;
  const state = new Uint8Array(size), tint = new Uint8Array(size), axis = new Float32Array(size), center = new Float32Array(size);
  const color = new Color();
  catalog.structures.forEach((s, i) => {
    const look = lookOf(s);
    // Neighbouring structures differ slightly in lightness so their borders stay readable.
    const vary = (((i * 2654435761) >>> 0) / 2 ** 32 - 0.5) * 0.07;
    color.set(look.color).offsetHSL(vary * 0.12, 0, vary);
    tint.set([color.r * 255, color.g * 255, color.b * 255, 255], i * 4);
    axis.set(s.axis ?? [0, 1, 0, Math.max(0.01, (s.bbox[4] - s.bbox[1]) / 2)], i * 4);
    center.set([(s.bbox[0] + s.bbox[3]) / 2, (s.bbox[1] + s.bbox[4]) / 2, (s.bbox[2] + s.bbox[5]) / 2, look.kind], i * 4);
  });
  const uniforms = {
    uState: { value: texture(state, UnsignedByteType) }, uTint: { value: texture(tint, UnsignedByteType) },
    uAxis: { value: texture(axis, FloatType) }, uCenter: { value: texture(center, FloatType) },
    uAccent: { value: new Color('#38bdf8') }, uCut: { value: new Vector4(0, 0, 0, 0) },
  };

  const solid = new MeshStandardMaterial({ roughness: 0.55, metalness: 0, envMapIntensity: 0.9 });
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LOOKUP}\n varying vec4 vAxis; varying vec4 vCenter; varying vec3 vObject;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vState = texelFetch(uState, cell(), 0); vTint = texelFetch(uTint, cell(), 0);
        vAxis = texelFetch(uAxis, cell(), 0); vCenter = texelFetch(uCenter, cell(), 0);
        vAo = aAo; vObject = position;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (vState.r < ${SPLIT}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uAccent; uniform vec4 uCut;
        varying vec4 vState; varying vec4 vTint; varying vec4 vAxis; varying vec4 vCenter; varying float vAo; varying vec3 vObject;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float gDetail; float gRough;`)
      .replace('#include <color_fragment>', `
        ${CUT.replace('vWorld', 'vObject')}
        if (vState.r < 0.985) {
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if ((vState.r - ${SPLIT}) / (1.0 - ${SPLIT}) < dither) discard;
        }
        vec3 rel = vObject - vCenter.xyz;
        float kind = vCenter.w;
        vec3 base = vTint.rgb;
        // Detail fades out when it would be smaller than a pixel, which would otherwise shimmer.
        float px = length(fwidth(vObject));
        gDetail = 0.0; gRough = 0.6;
        float mottle = noise(vObject * 90.0);
        if (kind == 1.0) {
          vec3 ax = vAxis.xyz;
          float along = dot(rel, ax);
          vec3 across = rel - ax * along;
          float fibre = noise(across * 900.0 + ax * along * 28.0) * 0.6 + noise(across * 2300.0 + ax * along * 40.0) * 0.4;
          float keep = 1.0 - smoothstep(0.0003, 0.0016, px);
          gDetail = (fibre - 0.5) * keep;
          base *= 1.0 + gDetail * 0.5 + (mottle - 0.5) * 0.12;
          float end = smoothstep(0.8, 1.0, abs(along) / vAxis.w + (fibre - 0.5) * 0.12);
          base = mix(base, vec3(0.70, 0.60, 0.46), end * 0.62);
          gRough = 0.5 + fibre * 0.12;
        } else if (kind == 2.0) {
          float pores = noise(vObject * 420.0) * (1.0 - smoothstep(0.0006, 0.003, px));
          base *= 0.94 + mottle * 0.12 - pores * 0.07;
          base = mix(base, base * vec3(0.86, 0.72, 0.54), (1.0 - vAo) * 0.55);
          gRough = 0.72;
        } else if (kind == 3.0) {
          base *= 0.93 + mottle * 0.14;
          gRough = 0.36 + mottle * 0.1;
        } else if (kind == 4.0) {
          base = mix(base * vec3(0.72, 0.5, 0.47), base, smoothstep(0.15, 0.8, vAo));
          gRough = 0.42;
        }
        diffuseColor.rgb = base;
        diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, vState.g * 0.06) * (1.0 + vState.g * 0.16);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { // Fine relief from the same detail signal, without a normal map.
          vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
          float h = gDetail * 0.0006;
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace('#include <aomap_fragment>', `
        float occ = mix(0.22, 1.0, vAo);
        reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ * vAo;
        reflectedLight.directDiffuse *= mix(0.55, 1.0, vAo); reflectedLight.directSpecular *= vAo;`)
      .replace('#include <opaque_fragment>', `
        float facing = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += uAccent * (pow(facing, 3.0) * 0.05 + pow(facing, 2.6) * vState.g * 0.7);
        #include <opaque_fragment>`);
  };

  const ghost = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: FrontSide,
    vertexShader: `${LOOKUP}
      varying vec3 vN; varying vec3 vV; varying vec3 vWorld;
      void main() {
        vState = texelFetch(uState, cell(), 0); vTint = texelFetch(uTint, cell(), 0); vAo = aAo; vWorld = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal; vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
        if (vState.r >= ${SPLIT} || vState.r < 0.008) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent; uniform vec4 uCut;
      varying vec4 vState; varying vec4 vTint; varying float vAo; varying vec3 vN; varying vec3 vV; varying vec3 vWorld;
      void main() {
        ${CUT}
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float edge = pow(1.0 - facing, 2.4);
        // Close up, dozens of shells overlap, so each one gets fainter.
        float near = clamp(length(vV) / 1.6, 0.22, 1.0);
        float shell = (0.018 + edge * 0.42) * min(vState.r / 0.3, 1.0) * near;
        vec3 glass = mix(vTint.rgb, vec3(0.50, 0.72, 0.90), 0.62);
        gl_FragColor = vec4(mix(glass, uAccent, vState.g * 0.6), shell + vState.g * edge * 0.4);
        #include <colorspace_fragment>
      }`,
  });

  // Cut faces lie in one plane, so depth cannot order them: they are painted from large to small without writing depth.
  const flat = (color) => new ShaderMaterial({
    uniforms, depthWrite: false, side: DoubleSide,
    vertexShader: `${LOOKUP}
      void main() {
        vState = texelFetch(uState, cell(), 0); vTint = texelFetch(uTint, cell(), 0); vAo = 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent;
      varying vec4 vState; varying vec4 vTint; varying float vAo;
      void main() {
        gl_FragColor = vec4(${color}, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const face = flat('mix(vTint.rgb * 1.12 + 0.015, uAccent, vState.g * 0.08)');
  const edge = flat('mix(vTint.rgb * 0.3, uAccent * 1.3, vState.g)');

  return {
    solid, ghost, face, edge, cut: uniforms.uCut.value, state, stateTexture: uniforms.uState.value,
    dispose() { for (const m of [solid, ghost, face, edge]) m.dispose(); for (const k of ['uState', 'uTint', 'uAxis', 'uCenter']) uniforms[k].value.dispose(); },
  };
}
