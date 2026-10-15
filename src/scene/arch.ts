// The twin arch over the new rows O and P, its hangers and the X bracing near each end.

import * as THREE from 'three'
import {
  ARCH_BRACE_BOTTOM,
  ARCH_BRACE_TOP,
  ARCH_HALF_SPAN,
  ARCH_HANGER_RANGE,
  ARCH_RIB_DEPTH,
  MODULE,
  PLATFORM,
  ROOF_LOW
} from '../model/dimensions'
import {
  ARCH_ROWS,
  archCentre,
  archSAtHeight,
  archSlope,
  archWidth,
  rowX
} from '../model/layout'
import { memberMatrix, unitBox, unitRod, world } from './frame'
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

/** One rib swept along the parabola, in its vertical plane over a tree row. */
const ribGeometry = (x: number): THREE.BufferGeometry => {
  const positions: number[] = []
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = -ARCH_HALF_SPAN + (2 * ARCH_HALF_SPAN * i) / SEGMENTS
    const z = archCentre(s)
    const slope = archSlope(s)
    // Unit normal to the centreline in the vertical (s, z) plane.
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
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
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

    // Springing shoes on the deck.
    for (const side of [-1, 1]) {
      const shoe = new THREE.Mesh(unitBox, materials.concreteNew)
      shoe.scale.set(5.2, 2.6, 9)
      shoe.position.copy(
        world(rowX(row), side * (ARCH_HALF_SPAN - 2.5), PLATFORM + 1.3)
      )
      shoe.castShadow = true
      shoe.receiveShadow = true
      group.add(shoe)
    }

    // Hangers from the rib down to the tree heads.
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

  // X bracing between the two ribs where they come down through the canopy.
  const [west, east] = ARCH_ROWS.map(rowX) as [number, number]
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
