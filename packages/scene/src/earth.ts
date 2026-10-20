import { GROUND } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'

/** Decorative, not a survey of the ground. Anexo 2 of the study holds the survey. */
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

/** Metres between samples of the top edge, as fine as the terrain grid. */
const TOP_STEP = 4

/**
 * `place` maps face coordinates (u along the face, z level) into world space, and `top` gives
 * the level of its top edge at u. `material` comes from earthMaterial.
 */
export const earthFace = (
  u0: number,
  u1: number,
  openings: Opening[],
  place: (u: number, z: number) => THREE.Vector3,
  top: (u: number) => number,
  material: THREE.Material
): THREE.Mesh => {
  const steps = Math.ceil((u1 - u0) / TOP_STEP)
  const us = cuts(u0, u1, [
    ...openings.flatMap((o) => o.u),
    ...Array.from({ length: steps }, (_, k) => u0 + k * TOP_STEP)
  ])
  const positions: number[] = []
  const colors: number[] = []
  const color = new THREE.Color()
  const corner = (u: number, z: number) => {
    const v = place(u, z)
    positions.push(v.x, v.y, v.z)
    colors.push(color.r, color.g, color.b)
  }
  for (const [ua, ub] of segments(us)) {
    const [ta, tb] = [top(ua), top(ub)]
    const umid = (ua + ub) / 2
    const zs = cuts(DIORAMA.base, Math.max(ta, tb), [
      ...EARTH_LAYERS.map(([bottom]) => bottom),
      ...openings.flatMap((o) => o.z)
    ])
    for (const [za, zb] of segments(zs)) {
      if (za >= Math.max(ta, tb)) continue
      const mid = (za + zb) / 2
      const open = openings.some(
        (o) => umid > o.u[0] && umid < o.u[1] && mid > o.z[0] && mid < o.z[1]
      )
      if (open) continue
      color.set(EARTH_LAYERS.find(([bottom]) => mid > bottom)?.[1] ?? '#2c3036')
      // The band ends at the top edge where that runs through it.
      const [ha, hb] = [
        Math.max(za, Math.min(zb, ta)),
        Math.max(za, Math.min(zb, tb))
      ]
      corner(ua, za)
      corner(ub, za)
      corner(ub, hb)
      corner(ua, za)
      corner(ub, hb)
      corner(ua, ha)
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
