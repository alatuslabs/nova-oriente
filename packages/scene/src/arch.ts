import {
  ARCH_BASE_LENGTH,
  ARCH_BASE_TOP,
  ARCH_BRACE_BOTTOM,
  ARCH_BRACE_TOP,
  ARCH_HALF_SPAN,
  ARCH_HANGER_RANGE,
  ARCH_RIB_DEPTH,
  ARCH_RIB_WIDTH_SPRING,
  MODULE,
  PLATFORM,
  ROOF_LOW
} from '@nova-oriente/model/dimensions'
import {
  ARCH_ROWS,
  archCentre,
  archSAtHeight,
  archSlope,
  archWidth,
  rowX
} from '@nova-oriente/model/layout'
import * as THREE from 'three'
import {
  geometryFrom,
  memberMatrix,
  quad,
  unitBox,
  unitRod,
  world
} from './frame'
import { materials } from './materials'

const SEGMENTS = 220
const SECTION_POINTS = 16

/** Rounded-box rib section: points (across, normal) on a superellipse. */
const section = (width: number, depth: number): [number, number][] =>
  Array.from({ length: SECTION_POINTS }, (_, i) => {
    const t = (i / SECTION_POINTS) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    return [
      (width / 2) * Math.sign(c) * Math.abs(c) ** 0.55,
      (depth / 2) * Math.sign(s) * Math.abs(s) ** 0.55
    ]
  })

const ribGeometry = (x: number): THREE.BufferGeometry => {
  const positions: number[] = []
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = -ARCH_HALF_SPAN + (2 * ARCH_HALF_SPAN * i) / SEGMENTS
    const z = archCentre(s)
    const slope = archSlope(s)
    const n = Math.hypot(1, slope)
    const ns = -slope / n
    const nz = 1 / n
    for (const [across, normal] of section(archWidth(s), ARCH_RIB_DEPTH)) {
      const p = world(x + across, s + ns * normal, z + nz * normal)
      positions.push(p.x, p.y, p.z)
    }
  }
  const index: number[] = []
  for (let i = 0; i < SEGMENTS; i++) {
    for (let j = 0; j < SECTION_POINTS; j++) {
      const a = i * SECTION_POINTS + j
      const b = i * SECTION_POINTS + ((j + 1) % SECTION_POINTS)
      const c = a + SECTION_POINTS
      const d = b + SECTION_POINTS
      index.push(a, c, b, b, c, d)
    }
  }
  return geometryFrom(positions, index)
}

/**
 * Triangular base under one end of the rib over x: from the springing on the deck back to the
 * shaft of the last column, where it rises to ARCH_BASE_TOP. side is 1 for the north end.
 */
const baseGeometry = (x: number, side: 1 | -1): THREE.BufferGeometry => {
  const half = ARCH_RIB_WIDTH_SPRING / 2
  const tip = side * ARCH_HALF_SPAN
  const back = side * (ARCH_HALF_SPAN - ARCH_BASE_LENGTH)
  const corners = (dx: number) =>
    [
      world(x + dx, tip, PLATFORM),
      world(x + dx, back, PLATFORM),
      world(x + dx, back, ARCH_BASE_TOP)
    ] as const
  const [w0, w1, w2] = corners(-half)
  const [e0, e1, e2] = corners(half)
  const centre = new THREE.Vector3()
    .add(w0)
    .add(w1)
    .add(w2)
    .add(e0)
    .add(e1)
    .add(e2)
    .divideScalar(6)
  const positions: number[] = []
  // The steel material renders front faces only, so each face turns away from the centre.
  const face = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3
  ) => {
    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
    if (normal.dot(new THREE.Vector3().subVectors(a, centre)) > 0)
      quad(positions, a, b, c, d)
    else quad(positions, a, d, c, b)
  }
  // Each triangular end is a quad with its last corner twice. The second half has no area.
  face(w0, w1, w2, w2)
  face(e0, e1, e2, e2)
  face(w0, w1, e1, e0)
  face(w1, w2, e2, e1)
  face(w2, w0, e0, e2)
  return geometryFrom(positions)
}

const ribUnderside = (s: number) =>
  archCentre(s) - (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s))

export const buildArch = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'arch'
  const steel = materials.steelNew

  for (const row of ARCH_ROWS) {
    const rib = new THREE.Mesh(ribGeometry(rowX(row)), steel)
    rib.castShadow = true
    rib.receiveShadow = true
    group.add(rib)

    for (const side of [-1, 1] as const) {
      const base = new THREE.Mesh(baseGeometry(rowX(row), side), steel)
      base.castShadow = true
      base.receiveShadow = true
      group.add(base)
    }

    for (let k = -ARCH_HANGER_RANGE; k <= ARCH_HANGER_RANGE; k++) {
      const s = k * MODULE
      const hanger = new THREE.Mesh(unitRod, steel)
      hanger.matrixAutoUpdate = false
      hanger.matrix.copy(
        memberMatrix(
          world(rowX(row), s, ROOF_LOW + 0.2),
          world(rowX(row), s, ribUnderside(s)),
          0.24,
          0.24
        )
      )
      hanger.castShadow = true
      group.add(hanger)
    }
  }

  const [westRow, eastRow] = ARCH_ROWS
  const west = rowX(westRow)
  const east = rowX(eastRow)
  const upper = archSAtHeight(ARCH_BRACE_TOP)
  const lower = archSAtHeight(ARCH_BRACE_BOTTOM)
  for (const side of [-1, 1]) {
    const at = (x: number, s: number) => world(x, side * s, archCentre(s))
    for (const [a, b] of [
      [at(west, upper), at(east, lower)],
      [at(east, upper), at(west, lower)]
    ] as const) {
      const brace = new THREE.Mesh(unitBox, steel)
      brace.matrixAutoUpdate = false
      brace.matrix.copy(memberMatrix(a, b, 1, 1.1))
      brace.castShadow = true
      group.add(brace)
    }
  }
  return group
}
