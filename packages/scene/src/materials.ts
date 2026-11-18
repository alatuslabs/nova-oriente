import * as THREE from 'three'
import { type Shading, shade } from './shading'

/** Lisbon tram yellow: the one accent, for dimensions and the new structure. */
export const ACCENT = new THREE.Color('#f2b51d')

const STEEL_WHITE = '#e6e6e1'
const GLASS_TINT = '#b3c9d5'
const CONCRETE = '#d8d4cb'

/** Warm white of the lamps under the roof at night. */
const LAMP = '#ffd9a8'

// The steel is painted, so it has no metal reflection. At night the lamps light it from below.
const steel = (fineFins = false) =>
  shade(
    new THREE.MeshStandardMaterial({
      color: STEEL_WHITE,
      roughness: 0.35,
      metalness: 0,
      transparent: fineFins,
      depthWrite: !fineFins
    }),
    {
      ...(fineFins && { fineFins }),
      lamp: { color: LAMP, fromBelow: 1.2, fromAbove: 0.1, around: 0.25 }
    }
  )

const glass = (color: string) =>
  shade(
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.085,
      metalness: 0,
      transparent: true,
      opacity: 0.28,
      reflectivity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.4
    }),
    { fresnel: true, glow: '#34506e' }
  )

const concrete = (side: THREE.Side) =>
  shade(
    new THREE.MeshStandardMaterial({ color: CONCRETE, roughness: 0.92, side }),
    {
      grain: { size: 2.5, amount: 0.07 },
      lamp: { color: LAMP, fromBelow: 0.6, fromAbove: 0.3, around: 0.03 }
    }
  )

/** Downlights over the platforms at night. */
export const platformLighting = {
  color: LAMP,
  fromBelow: 0,
  fromAbove: 0.9,
  around: 0.05
} satisfies Shading['lamp']

const PLATFORM_STONE = '#b4afa5'
const paving = () =>
  shade(
    new THREE.MeshPhysicalMaterial({
      color: PLATFORM_STONE,
      roughness: 0.38,
      clearcoat: 0.28,
      clearcoatRoughness: 0.26
    }),
    {
      grain: { size: 0.75, amount: 0.12 },
      lamp: platformLighting,
      paving: true
    }
  )

export const materials = {
  steelExisting: steel(),
  steelNew: steel(),
  finsExisting: steel(true),
  finsNew: steel(true),
  glassExisting: glass(GLASS_TINT),
  glassNew: glass(GLASS_TINT),
  concrete: concrete(THREE.FrontSide),
  // Wall M10 is single faces, seen from both sides.
  concreteNew: concrete(THREE.DoubleSide),
  platform: paving(),
  platformNew: paving(),
  luminaire: shade(
    new THREE.MeshStandardMaterial({ color: '#ede7d5', roughness: 0.32 }),
    { glow: '#ffdc91' }
  ),
  safetyLine: shade(
    new THREE.MeshStandardMaterial({ color: '#e9c433', roughness: 0.7 }),
    { lamp: platformLighting }
  ),
  trackBed: shade(
    new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.95 }),
    { grain: { size: 0.35, amount: 0.35 } }
  ),
  rail: new THREE.MeshStandardMaterial({
    color: '#9aa0a6',
    roughness: 0.3,
    metalness: 0.85
  }),
  screen: shade(
    new THREE.MeshPhysicalMaterial({
      color: '#cfe2ea',
      roughness: 0.1,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    }),
    { fresnel: true, glow: '#16202b' }
  ),
  // Dark, so the lit rooms below ground stand out against it. The sun never reaches it, so it
  // has a little emissive light.
  groundUnderside: new THREE.MeshStandardMaterial({
    color: '#5b564e',
    roughness: 1,
    emissive: '#5b564e',
    emissiveIntensity: 0.6
  }),
  embankment: shade(
    new THREE.MeshStandardMaterial({
      color: '#a39e86',
      roughness: 1,
      side: THREE.DoubleSide
    }),
    { grain: { size: 1, amount: 0.12 } }
  ),
  water: new THREE.MeshStandardMaterial({
    color: '#5f8ea3',
    roughness: 0.18,
    metalness: 0.1
  }),
  waterSection: new THREE.MeshStandardMaterial({
    color: '#3f6f87',
    roughness: 0.3,
    transparent: true,
    opacity: 0.85
  }),
  treeCrown: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
  treeTrunk: new THREE.MeshStandardMaterial({
    color: '#7d6a55',
    roughness: 0.9
  }),
  building: shade(
    new THREE.MeshStandardMaterial({ color: '#dcd8d0', roughness: 0.88 }),
    { windows: '#f8ba79' }
  ),
  buildingApprox: new THREE.MeshStandardMaterial({
    color: '#efede8',
    roughness: 0.9,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  }),
  wire: new THREE.LineBasicMaterial({
    color: '#3d4247',
    transparent: true,
    opacity: 0.55
  })
}

export const highlightNew = (on: boolean): void => {
  // How much of its own colour each material keeps under the accent.
  for (const [material, color, keep] of [
    [materials.steelNew, STEEL_WHITE, 0],
    [materials.finsNew, STEEL_WHITE, 0],
    [materials.glassNew, GLASS_TINT, 0.35],
    [materials.platformNew, PLATFORM_STONE, 0.45],
    [materials.concreteNew, CONCRETE, 0.45]
  ] as const) {
    material.color.set(color)
    if (on) material.color.lerpColors(ACCENT, material.color.clone(), keep)
  }
}
