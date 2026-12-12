// Additions to the three.js standard shader. The model draws no lamps, so the night light of
// the station is a term in the shader of each lit material, not a three.js light.

import {
  BUS_BAYS,
  BUS_TERMINAL,
  MODULE,
  PLATFORM
} from '@nova-oriente/model/dimensions'
import { roofEnd, rowX } from '@nova-oriente/model/layout'
import * as THREE from 'three'

/** 0 by day and 1 at night. The lighting sets it, and the materials with night light read it. */
export const night = { value: 0 }

export type Shading = {
  /**
   * A grain in world space, so it needs no UVs: `size` is the metres of one repeat, and
   * `amount` the largest relative change of the colour.
   */
  grain?: { size: number; amount: number }
  /**
   * Lamp light at night, by the direction of the surface: `fromBelow` on faces that look down,
   * `fromAbove` on faces that look up, and `around` on every face.
   */
  lamp?: { color: string; fromBelow: number; fromAbove: number; around: number }
  /** Light that the surface gives off at night. */
  glow?: string
  /** Glass reflects more light at a grazing view, so it lets less through. */
  fresnel?: boolean
  /** Glazing fins lose contrast when their spacing approaches a screen pixel. */
  fineFins?: boolean
  /** Lit windows at random on the walls at night. */
  windows?: string
  /** Stone joints, and the platform lamps reflected in the floor at night. Needs `lamp`. */
  paving?: boolean
  /** Warm light below ground by day and night, in pools under the 6 m grid of ceiling lights. */
  interior?: boolean
  /** Dual-scale surface ripples that modulate water colour and roughness. */
  water?: boolean
}

/** Repeating value noise in three octaves. The seed is fixed, so each load shows one grain. */
const grainMap = (() => {
  const size = 256
  let seed = 7
  // mulberry32
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const octaves = [
    { cells: 8, weight: 0.45 },
    { cells: 32, weight: 0.35 },
    { cells: 128, weight: 0.2 }
  ].map((o) => ({
    ...o,
    lattice: Array.from({ length: o.cells * o.cells }, random)
  }))
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const data = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0
      for (const { cells, weight, lattice } of octaves) {
        const u = (x / size) * cells
        const w = (y / size) * cells
        const [i, j] = [Math.floor(u), Math.floor(w)]
        const at = (a: number, b: number) =>
          lattice[(b % cells) * cells + (a % cells)] ?? 0
        const [fu, fw] = [smooth(u - i), smooth(w - j)]
        const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fu
        const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu
        v += weight * (top + (bottom - top) * fw)
      }
      data[y * size + x] = Math.round(v * 255)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
})()

const WORLD_VERTEX = /* glsl */ `
  vec4 shadeWorld = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    shadeWorld = instanceMatrix * shadeWorld;
  #endif
  vShadeWorld = ( modelMatrix * shadeWorld ).xyz;
`

const GRAIN = /* glsl */ `
  {
    vec3 w = abs( shadeNormal );
    w /= w.x + w.y + w.z;
    vec3 p = vShadeWorld / grainSize;
    float g = texture2D( grainMap, p.zy ).r * w.x
      + texture2D( grainMap, p.xz ).r * w.y
      + texture2D( grainMap, p.xy ).r * w.z;
    diffuseColor.rgb *= 1.0 + grainAmount * ( 2.0 * g - 1.0 );
  }
`

// A window is 60 % of a bay 3 m wide and 55 % of a storey 3.2 m tall. Far off, where a pixel
// covers more than a bay, the pattern turns into its mean, so it does not shimmer.
const WINDOWS = /* glsl */ `
  if ( abs( shadeNormal.y ) < 0.5 ) {
    vec2 facade = abs( shadeNormal.x ) > abs( shadeNormal.z ) ? vShadeWorld.zy : vShadeWorld.xy;
    vec2 cell = facade / vec2( 3.0, 3.2 );
    vec2 f = fract( cell );
    vec2 aa = max(fwidth(cell) * 0.5, vec2(0.001));
    vec2 edge = abs(f - vec2(0.5, 0.575)) - vec2(0.3, 0.275);
    vec2 mask = 1.0 - smoothstep(-aa, aa, edge);
    float pane = mask.x * mask.y;
    vec2 bay = floor(cell);
    float storey = step(0.36, fract(sin(bay.y * 13.1 + floor(bay.x / 8.0) * 2.73) * 4578.3));
    float lit = storey * step(0.7, fract(sin(dot(bay, vec2(12.9898, 78.233))) * 43758.5453));
    float far = clamp( 2.0 * length( fwidth( cell ) ) - 0.5, 0.0, 1.0 );
    float glass = mix(pane, 0.33, far);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.37, 0.49, 0.61), glass);
    totalEmissiveRadiance += night * windowColor * mix(pane * lit, 0.33 * 0.30 * 0.64, far);
  }
`

const LAMP = /* glsl */ `
  vec2 grid = vec2(vShadeWorld.x - lampGrid.x, vShadeWorld.z);
  vec2 offset = mod(grid + lampGrid.y * 0.5, lampGrid.y) - lampGrid.y * 0.5;
  float height = max(0.0, vShadeWorld.y - lampGrid.z);
  vec2 radius = vec2(3.5, 5.2) + min(height * 0.23, 4.0);
  float pool = exp(-dot(offset / radius, offset / radius));
  float roofLimit = grid.x < -0.5 * lampGrid.y ? lampEnds.x : lampEnds.y;
  float insideRoof = (1.0 - smoothstep(roofLimit, roofLimit + 7.0, abs(grid.y)))
    * smoothstep(lampEnds.z - 7.0, lampEnds.z, vShadeWorld.x)
    * (1.0 - smoothstep(lampEnds.w, lampEnds.w + 7.0, vShadeWorld.x));
  float busSpan = vShadeWorld.x > busBounds.z ? 70.0 : 52.0;
  float bayOffset = mod(vShadeWorld.x - busGrid.x + busGrid.y * 0.5, busGrid.y) - busGrid.y * 0.5;
  float bayPool = exp(-(bayOffset * bayOffset) / 28.0)
    * (1.0 - smoothstep(busSpan - 4.0, busSpan + 6.0, abs(vShadeWorld.z)));
  float spinePool = exp(-(vShadeWorld.z * vShadeWorld.z) / 56.0);
  float insideBus = smoothstep(busBounds.x - 4.0, busBounds.x + 8.0, vShadeWorld.x)
    * (1.0 - smoothstep(busBounds.y - 3.0, busBounds.y + 5.0, vShadeWorld.x))
    * (1.0 - smoothstep(19.5, 25.5, vShadeWorld.y));
  float busLight = insideBus * max(bayPool, spinePool * 0.85);
  float illumination = 0.16 * (1.0 - step(0.5, lampWeights.w))
    + insideRoof * pool * 4.4 / (1.0 + height * 0.034)
    + busLight * 2.2;
  float shelter = insideRoof * (1.0 - smoothstep(13.0, 23.0, height));
  reflectedLight.indirectDiffuse *= 1.0 - 0.32 * shelter;
  reflectedLight.indirectDiffuse += night * illumination * lampColor * material.diffuseColor * (
    lampWeights.x * max( - shadeNormal.y, 0.0 )
    + lampWeights.y * max( shadeNormal.y, 0.0 )
    + lampWeights.z );
`

const FRESNEL = /* glsl */ `
  float opacityAtNormal = diffuseColor.a * mix(0.52, 1.0, smoothstep(-0.2, 0.5, shadeNormal.y));
  diffuseColor.a = mix( opacityAtNormal, 1.0,
    pow( 1.0 - saturate( abs( dot( normal, geometryViewDir ) ) ), 3.0 ) );
`

const PAVING = /* glsl */ `
  if (shadeNormal.y > 0.8) {
    vec2 tile = vShadeWorld.xz / vec2(1.1, 0.58);
    tile.x += mod(floor(tile.y), 2.0) * 0.5;
    vec2 edge = 0.5 - abs(fract(tile) - 0.5);
    vec2 footprint = max(fwidth(tile), vec2(0.001));
    vec2 joint = (1.0 - smoothstep(vec2(0.0), footprint + 0.014, edge))
      / (1.0 + footprint * 18.0);
    diffuseColor.rgb *= 1.0 - 0.28 * max(joint.x, joint.y);
    vec3 toEye = normalize(cameraPosition - vShadeWorld);
    vec3 ray = reflect(-toEye, shadeNormal);
    vec2 lampHit = vShadeWorld.xz + ray.xz * (7.75 / max(ray.y, 0.05));
    vec2 lampDelta = mod(lampHit - vec2(lampGrid.x, 0.0) + lampGrid.y * 0.5, lampGrid.y) - lampGrid.y * 0.5;
    float streak = exp(-dot(lampDelta, lampDelta) / 4.0) * (1.0 - smoothstep(130.0, 195.0, abs(lampHit.y)));
    totalEmissiveRadiance += night * lampColor * streak * 0.36;
  }
`

const INTERIOR = /* glsl */ `
  vec2 d = mod(vShadeWorld.xz + 3.0, 6.0) - 3.0;
  float pools = exp(-dot(d, d) * 0.23) * max(shadeNormal.y, 0.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.53, 0.22)
    * (0.20 + 0.85 * pools) * (0.72 + 0.65 * night);
`

const WATER_COLOR = /* glsl */ `
  float ripple = 0.6 * texture2D( grainMap, vShadeWorld.xz / 22.0 ).r
    + 0.4 * texture2D( grainMap, vShadeWorld.xz / 6.5 + vec2(0.37, 0.71) ).r;
  diffuseColor.rgb *= 0.92 + 0.16 * ripple;
`

const WATER_ROUGHNESS = /* glsl */ `
  roughnessFactor = clamp(mix(0.08, 0.3, ripple), 0.06, 0.35);
`

export const inject = (source: string, chunk: string, code: string) => {
  const include = `#include <${chunk}>`
  if (!source.includes(include))
    throw new Error(`the shader has no ${include} for the shading code`)
  return source.replace(include, `${include}\n${code}`)
}

/** Adds the shading code to the material and returns the material. */
export const shade = <T extends THREE.MeshStandardMaterial>(
  material: T,
  shading: Shading
): T => {
  const {
    grain,
    lamp,
    glow,
    fresnel,
    fineFins,
    windows,
    paving,
    interior,
    water
  } = shading
  const uniforms: Record<string, THREE.IUniform> = { night }
  const declarations: string[] = ['uniform float night;']
  if (grain || water) {
    uniforms.grainMap = { value: grainMap }
    declarations.push('uniform sampler2D grainMap;')
  }
  if (grain) {
    uniforms.grainSize = { value: grain.size }
    uniforms.grainAmount = { value: grain.amount }
    declarations.push('uniform float grainSize;', 'uniform float grainAmount;')
  }
  if (lamp) {
    const firstBay = BUS_BAYS[0].x
    const bayStep = (BUS_BAYS[4].x - firstBay) / 4
    const extendedSplit = (BUS_BAYS[2].x + BUS_BAYS[3].x) / 2
    uniforms.lampColor = { value: new THREE.Color(lamp.color) }
    uniforms.lampWeights = {
      value: new THREE.Vector4(
        lamp.fromBelow,
        lamp.fromAbove,
        lamp.around,
        lamp.around === 0 ? 1 : 0
      )
    }
    uniforms.lampGrid = {
      value: new THREE.Vector3(rowX('Q'), MODULE, PLATFORM)
    }
    uniforms.lampEnds = {
      value: new THREE.Vector4(
        roofEnd('O'),
        roofEnd('Q'),
        rowX('O') - MODULE / 2,
        rowX('U') + MODULE / 2
      )
    }
    uniforms.busGrid = { value: new THREE.Vector2(firstBay, bayStep) }
    uniforms.busBounds = {
      value: new THREE.Vector3(
        BUS_TERMINAL.westPortal,
        BUS_TERMINAL.eastEnd,
        extendedSplit
      )
    }
    declarations.push(
      'uniform vec3 lampColor, lampGrid, busBounds;',
      'uniform vec4 lampWeights, lampEnds;',
      'uniform vec2 busGrid;'
    )
  }
  if (glow) {
    uniforms.glowColor = { value: new THREE.Color(glow) }
    declarations.push('uniform vec3 glowColor;')
  }
  if (windows) {
    uniforms.windowColor = { value: new THREE.Color(windows) }
    declarations.push('uniform vec3 windowColor;')
  }
  const world = Boolean(grain || windows || lamp || paving || interior || water)
  if (world) declarations.push('varying vec3 vShadeWorld;')

  const features = Object.entries(shading)
    .filter(([, value]) => Boolean(value))
    .map(([key]) => key)
    .sort()
    .join(',')
  material.customProgramCacheKey = () => `shade:${features}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    if (world) {
      shader.vertexShader = inject(
        inject(shader.vertexShader, 'common', 'varying vec3 vShadeWorld;'),
        'project_vertex',
        WORLD_VERTEX
      )
    }
    let fragment = inject(
      shader.fragmentShader,
      'common',
      declarations.join('\n')
    )
    const afterNormal = [
      'vec3 shadeNormal = inverseTransformDirection( normal, viewMatrix );'
    ]
    if (grain) afterNormal.push(GRAIN)
    if (glow) afterNormal.push('totalEmissiveRadiance += night * glowColor;')
    if (windows) afterNormal.push(WINDOWS)
    if (paving && lamp) afterNormal.push(PAVING)
    if (interior) afterNormal.push(INTERIOR)
    if (water) fragment = inject(fragment, 'color_fragment', WATER_COLOR)
    if (water)
      fragment = inject(fragment, 'roughnessmap_fragment', WATER_ROUGHNESS)
    fragment = inject(fragment, 'emissivemap_fragment', afterNormal.join('\n'))
    if (lamp) fragment = inject(fragment, 'lights_fragment_end', LAMP)
    if (fresnel) fragment = inject(fragment, 'transmission_fragment', FRESNEL)
    if (fineFins)
      fragment = inject(
        fragment,
        'transmission_fragment',
        `
      vec2 footprint = fwidth(vViewPosition.xy);
      diffuseColor.a *= mix(0.96, 0.13, smoothstep(0.065, 0.42, max(footprint.x, footprint.y)));`
      )
    shader.fragmentShader = fragment
  }
  return material
}
