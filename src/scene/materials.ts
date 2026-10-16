import * as THREE from 'three'

/** Lisbon tram yellow: the one accent, for dimensions and the new structure. */
export const ACCENT = new THREE.Color('#f2b51d')

const steel = (color: string) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12 })

const glass = (color: string) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.38,
    reflectivity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.4
  })

const STEEL_WHITE = '#f3f4f1'
const GLASS_TINT = '#8cc0da'

export const materials = {
  steelExisting: steel(STEEL_WHITE),
  steelNew: steel(STEEL_WHITE),
  glassExisting: glass(GLASS_TINT),
  glassNew: glass(GLASS_TINT),
  concrete: new THREE.MeshStandardMaterial({
    color: '#d8d4cb',
    roughness: 0.92
  }),
  concreteNew: new THREE.MeshStandardMaterial({
    color: '#d8d4cb',
    roughness: 0.92
  }),
  platform: new THREE.MeshStandardMaterial({
    color: '#bdb9b1',
    roughness: 0.85
  }),
  safetyLine: new THREE.MeshStandardMaterial({
    color: '#e9c433',
    roughness: 0.7
  }),
  trackBed: new THREE.MeshStandardMaterial({
    color: '#57534e',
    roughness: 0.95
  }),
  rail: new THREE.MeshStandardMaterial({
    color: '#9aa0a6',
    roughness: 0.3,
    metalness: 0.85
  }),
  screen: new THREE.MeshPhysicalMaterial({
    color: '#cfe2ea',
    roughness: 0.1,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false
  }),
  ground: new THREE.MeshStandardMaterial({ color: '#cbc4b4', roughness: 1 }),
  // Dark, so the lit rooms below ground stand out against it. The sun never reaches it, so it
  // carries a little light of its own.
  groundUnderside: new THREE.MeshStandardMaterial({
    color: '#5b564e',
    roughness: 1,
    emissive: '#5b564e',
    emissiveIntensity: 0.6
  }),
  embankment: new THREE.MeshStandardMaterial({
    color: '#a39e86',
    roughness: 1,
    side: THREE.DoubleSide
  }),
  embankmentCut: new THREE.MeshStandardMaterial({
    color: '#86745a',
    roughness: 1,
    side: THREE.DoubleSide
  }),
  water: new THREE.MeshStandardMaterial({
    color: '#5f8ea3',
    roughness: 0.18,
    metalness: 0.1,
    // Lies on the slab like the street layers, above the lawns.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4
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
  building: new THREE.MeshStandardMaterial({
    color: '#dcd8d0',
    roughness: 0.88
  }),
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

/** Paints the new structure in the accent colour, or back in white steel. */
export const highlightNew = (on: boolean): void => {
  const steelColor = on ? ACCENT : new THREE.Color(STEEL_WHITE)
  materials.steelNew.color.copy(steelColor)
  materials.glassNew.color.copy(
    on
      ? ACCENT.clone().lerp(new THREE.Color(GLASS_TINT), 0.35)
      : new THREE.Color(GLASS_TINT)
  )
  materials.concreteNew.color.copy(
    on
      ? ACCENT.clone().lerp(new THREE.Color('#d8d4cb'), 0.45)
      : new THREE.Color('#d8d4cb')
  )
}
