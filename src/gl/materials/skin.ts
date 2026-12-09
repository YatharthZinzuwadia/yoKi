// Skin for the POV arms. The painted material (scene light pool, rim) plus what makes a hand
// read as human instead of plastic:
//  • regions from the baked COLOR_0 attribute (tools/models/skin_maps.py):
//      r = nail (0.7 plate, 1 free edge) · g = blood (fingertips, knuckles) ·
//      b = cavity (creases) · a = palm side (palm and inner forearm)
//  • colour: palms lighter and yellower, fingertips and knuckles redder, creases darker,
//    nails pale pink with a white tip, a little large-scale mottling;
//  • surface: pores as micro-bump (screen-space derivative bump, so it works on a skinned
//    mesh without tangents), glossier nails, slightly matte palms;
//  • light: a red "subsurface" bleed past the terminator — light scattering under the skin
//    tints the edge of every shadow warm red, which is the single biggest cue for real skin.
// Noise coordinates use the REST position of each vertex, so pores stick to the skin when
// the fingers move.

import { PaintedMaterial, type PaintedParams } from './painted'

const VDECL = /* glsl */ `
attribute vec4 color;
varying vec4 vSkin;
varying vec3 vRest;
`
const VMAIN = /* glsl */ `
vSkin = color;
vRest = position;
`
const FDECL = /* glsl */ `
varying vec4 vSkin;
varying vec3 vRest;
uniform float uPoreScale;
`
// colour: applied right after the base colour is set
const FCOLOR = /* glsl */ `
{
  vec4 sk = vSkin;
  vec3 base = diffuseColor.rgb;
  // palm and inner forearm: lighter, a little yellower
  base = mix(base, base * vec3(1.15, 1.08, 0.98), sk.a * 0.85);
  // thin skin over blood: fingertips, knuckles, palm heel
  base = mix(base, base * vec3(1.04, 0.84, 0.8), sk.g * 0.6);
  // large, soft mottling (no skin is one flat colour)
  base *= 1.0 + (yn3(vRest * 34.0) - 0.5) * 0.12 + (yn3(vRest * 140.0) - 0.5) * 0.05;
  // creases and the gaps between fingers
  base *= 1.0 - sk.b * 0.38;
  // nails: pale pink plate over the nail bed, white free edge
  float nm = smoothstep(0.35, 0.6, sk.r);
  vec3 plate = base * vec3(1.02, 0.84, 0.82) + vec3(0.07, 0.04, 0.04);
  vec3 nailCol = mix(plate, vec3(0.9, 0.85, 0.78), smoothstep(0.86, 0.98, sk.r));
  diffuseColor.rgb = mix(base, nailCol, nm);
}
`
// roughness: glossy nails, matte palms, a little variation
const FROUGH = /* glsl */ `
{
  float nm = smoothstep(0.35, 0.6, vSkin.r);
  roughnessFactor = clamp(roughnessFactor + vSkin.a * 0.08 + (yn3(vRest * 60.0) - 0.5) * 0.12, 0.2, 1.0);
  roughnessFactor = mix(roughnessFactor, 0.22, nm);
}
`
// micro-bump from pores, via screen-space derivatives of a height field
const FBUMP = /* glsl */ `
{
  float nm = smoothstep(0.35, 0.6, vSkin.r);
  float h = yn3(vRest * uPoreScale) * 0.7 + yn3(vRest * uPoreScale * 2.3) * 0.3;
  h *= (1.0 - nm);
  vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  // strength in metres of height per unit noise: a few tenths of a millimetre
  normal = normalize(abs(det) * normal - grad * 0.00007);
}
`
// the red subsurface bleed, added inside the painted light loop (per scene light)
const SSS = /* glsl */ `
    reflectedLight.directDiffuse += radiance * diff * BRDF_Lambert(diffuseColor.rgb);
    {
      // light that wrapped past the terminator: what a wide wrap adds over plain Lambert
      float wrap = clamp((ndl + 0.6) / 1.6, 0.0, 1.0) - clamp(ndl, 0.0, 1.0);
      reflectedLight.directDiffuse += radiance * max(wrap, 0.0) * vec3(0.62, 0.16, 0.08) * diffuseColor.rgb * 0.35;
    }
`

export interface SkinParams extends PaintedParams {
  /** Pores per metre (≈ 900 for an adult; smaller hands use larger values so pores stay small). */
  poreScale?: number
}

/** Human skin for the arm models (needs the baked COLOR_0 from tools/models/skin_maps.py). */
export class SkinMaterial extends PaintedMaterial {
  readonly uPoreScale: { value: number }
  constructor({ poreScale = 900, ...p }: SkinParams = {}) {
    super({ bands: 0, ...p })
    this.uPoreScale = { value: poreScale }
    const painted = this.onBeforeCompile
    this.onBeforeCompile = (s, r) => {
      painted.call(this, s, r)
      s.uniforms.uPoreScale = this.uPoreScale
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${VDECL}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VMAIN}`)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${FDECL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FCOLOR}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FROUGH}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FBUMP}`)
        .replace('    reflectedLight.directDiffuse += radiance * diff * BRDF_Lambert(diffuseColor.rgb);', SSS)
    }
  }
  // its own program (the extra attribute and chunks differ from every painted material)
  customProgramCacheKey() {
    return 'yoki-skin'
  }
}
