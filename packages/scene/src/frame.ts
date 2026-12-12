import type { PlanPoint } from '@nova-oriente/model/layout'
import * as THREE from 'three'

/**
 * Maps the plan frame (x east across the tracks, s north along them, z = level) to three.js
 * world space, where y is up and north points to -z.
 */
export const world = (x: number, s: number, z: number): THREE.Vector3 =>
  new THREE.Vector3(x, z, -s)

/** The types do not guarantee that the inner arrays of a JSON ring are pairs. */
export const toPoints = (ring: number[][]): PlanPoint[] =>
  ring.map(([x = 0, s = 0]) => [x, s])

export const shapeFrom = (ring: number[][]): THREE.Shape =>
  new THREE.Shape(ring.map(([x = 0, s = 0]) => new THREE.Vector2(x, s)))

/** Extrude a vertical section in (s, level) along the east axis. */
export const extrudeSection = (
  profile: PlanPoint[],
  start: number,
  end: number
) => {
  const geometry = new THREE.ExtrudeGeometry(shapeFrom(profile), {
    depth: end - start,
    bevelEnabled: false
  })
  return geometry.rotateY(Math.PI / 2).translate(start, 0, 0)
}

/** Turns the shape's y axis, s, into -z, which is north. */
export const toPlan = (
  geometry: THREE.BufferGeometry,
  level: number
): THREE.BufferGeometry => {
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, level, 0)
  return geometry
}

export const quad = (
  out: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3
): void => {
  for (const v of [a, b, c, a, c, d]) out.push(v.x, v.y, v.z)
}

export const geometryFrom = (
  positions: number[],
  index?: number[]
): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  if (index) geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export const boxMatrix = (
  x: [number, number],
  s: [number, number],
  z: [number, number]
): THREE.Matrix4 =>
  new THREE.Matrix4()
    .makeScale(x[1] - x[0], z[1] - z[0], s[1] - s[0])
    .setPosition(world((x[0] + x[1]) / 2, (s[0] + s[1]) / 2, (z[0] + z[1]) / 2))

const axis = new THREE.Vector3()
const ref = new THREE.Vector3()
const depthAxis = new THREE.Vector3()
const widthAxis = new THREE.Vector3()
const midpoint = new THREE.Vector3()

/**
 * Matrix that stretches a unit member (centred on the origin, length 1 along +y) between two
 * points. The section's depth (local z) points as close to vertical as the member allows, so a
 * horizontal fin hangs straight down and an inclined beam stands upright.
 */
export const memberMatrix = (
  a: THREE.Vector3,
  b: THREE.Vector3,
  width: number,
  depth: number
): THREE.Matrix4 => {
  axis.subVectors(b, a)
  const length = axis.length()
  if (length < 1e-6) return new THREE.Matrix4().makeScale(0, 0, 0)
  axis.divideScalar(length)
  if (Math.abs(axis.y) > 0.98) ref.set(1, 0, 0)
  else ref.set(0, 1, 0)
  depthAxis.copy(ref).addScaledVector(axis, -ref.dot(axis)).normalize()
  widthAxis.crossVectors(axis, depthAxis)
  return new THREE.Matrix4()
    .makeBasis(
      widthAxis.multiplyScalar(width),
      axis.multiplyScalar(length),
      depthAxis.multiplyScalar(depth)
    )
    .setPosition(midpoint.addVectors(a, b).multiplyScalar(0.5))
}

export class InstanceBatch {
  private readonly matrices: THREE.Matrix4[] = []
  private readonly colors = new Map<number, THREE.Color>()

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    private readonly material: THREE.Material
  ) {}

  add(matrix: THREE.Matrix4, color?: THREE.Color): void {
    if (color) this.colors.set(this.matrices.length, color)
    this.matrices.push(matrix)
  }

  build(castShadow = true, receiveShadow = true): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      this.geometry,
      this.material,
      this.matrices.length
    )
    this.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
    })
    for (const [i, color] of this.colors) mesh.setColorAt(i, color)
    mesh.instanceMatrix.needsUpdate = true
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow
    mesh.computeBoundingSphere()
    return mesh
  }
}

/** A unit box whose long axis is +y, for members built with memberMatrix. */
export const unitBox = new THREE.BoxGeometry(1, 1, 1)
/** A unit cylinder whose axis is +y, for members built with memberMatrix (scale x = z = diameter). */
export const unitRod = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1)
