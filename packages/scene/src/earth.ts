import { GROUND } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'

/** Decorative, not a survey of the ground. */
const EARTH_LAYERS: [bottom: number, color: string][] = [
  [GROUND - 1.5, '#a39d90'],
  [GROUND - 7, '#7a5d42'],
  [GROUND - 26, '#b78b57'],
  [GROUND - 46, '#ccb387'],
  [DIORAMA.base + 5, '#a6a092'],
  [DIORAMA.base, '#2c3036']
]

/** An opening in a face: a rectangle in face coordinates (u along the face, z level). */
export type Opening = { u: [number, number]; z: [number, number] }

/**
 * Openings that approximate an elliptical tunnel bore cut at an angle: horizontal strips whose
 * width follows the ellipse, stretched by the obliqueness of the cut.
 */
export const boreOpenings = (
  u: number,
  centre: number,
  width: number,
  height: number,
  obliqueness = 1
): Opening[] =>
  Array.from({ length: 10 }, (_, k) => {
    const z0 = centre - height / 2 + (height * k) / 10
    const z1 = z0 + height / 10
    const t = ((z0 + z1) / 2 - centre) / (height / 2)
    const half = ((width / 2) * Math.sqrt(Math.max(0, 1 - t * t))) / obliqueness
    return { u: [u - half, u + half], z: [z0, z1] }
  })

const cuts = (from: number, to: number, values: number[]) =>
  [...new Set([from, to, ...values.filter((v) => v > from && v < to)])].sort(
    (a, b) => a - b
  )

export const earthMaterial = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    side: THREE.DoubleSide,
    // A little light of its own, so a cut face in the shade still shows its layers.
    emissive: '#3a3026',
    emissiveIntensity: 0.5
  })

/**
 * `place` maps face coordinates (u along the face, z level) into world space. `material` comes
 * from earthMaterial.
 */
export const earthFace = (
  u0: number,
  u1: number,
  openings: Opening[],
  place: (u: number, z: number) => THREE.Vector3,
  material: THREE.Material
): THREE.Mesh => {
  const us = cuts(
    u0,
    u1,
    openings.flatMap((o) => o.u)
  )
  const zs = cuts(DIORAMA.base, GROUND, [
    ...EARTH_LAYERS.map(([bottom]) => bottom),
    ...openings.flatMap((o) => o.z)
  ])
  const positions: number[] = []
  const colors: number[] = []
  const color = new THREE.Color()
  for (const [za, zb] of segments(zs)) {
    const mid = (za + zb) / 2
    const layer = EARTH_LAYERS.find(([bottom]) => mid > bottom)
    color.set(layer?.[1] ?? '#2c3036')
    for (const [ua, ub] of segments(us)) {
      const umid = (ua + ub) / 2
      const open = openings.some(
        (o) => umid > o.u[0] && umid < o.u[1] && mid > o.z[0] && mid < o.z[1]
      )
      if (open) continue
      for (const [u, z] of [
        [ua, za],
        [ub, za],
        [ub, zb],
        [ua, za],
        [ub, zb],
        [ua, zb]
      ] as const) {
        const v = place(u, z)
        positions.push(v.x, v.y, v.z)
        colors.push(color.r, color.g, color.b)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return new THREE.Mesh(geometry, material)
}
