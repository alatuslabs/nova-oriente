import {
  ARCH_BASE_LENGTH,
  ARCH_BASE_TOP,
  ARCH_BRACE_BOTTOM,
  ARCH_BRACE_TOP,
  ARCH_HALF_SPAN,
  ARCH_HANGER_RANGE,
  ARCH_RIB_DEPTH,
  ARCH_RIB_EDGE_DEPTH,
  ARCH_RIB_FLAT,
  ARCH_RIB_WIDTH_SPRING,
  HANGER_DIAMETER,
  HANGER_SPACING,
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
  type PlanPoint,
  rowX
} from '@nova-oriente/model/layout'
import { edges } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import {
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  shapeFrom,
  unitBox,
  unitRod,
  world
} from './frame'
import { materials } from './materials'

const SEGMENTS = 220

// C220, section 00. Each face has its own strip so the folds stay sharp along the curved rib.
const section = (width: number): PlanPoint[] => {
  const edge = width / 2
  const flat = ARCH_RIB_FLAT / 2
  const rise = ARCH_RIB_DEPTH / 2
  const lip = ARCH_RIB_EDGE_DEPTH / 2
  return [
    [edge, lip],
    [flat, rise],
    [-flat, rise],
    [-edge, lip],
    [-edge, -lip],
    [-flat, -rise],
    [flat, -rise],
    [edge, -lip]
  ]
}

const ribGeometry = (): THREE.BufferGeometry => {
  const positions: number[] = []
  const index: number[] = []
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = -ARCH_HALF_SPAN + (2 * ARCH_HALF_SPAN * i) / SEGMENTS
    const slope = archSlope(s)
    const n = Math.hypot(1, slope)
    const profile = section(archWidth(s))
    for (const edge of edges(profile)) {
      const current = positions.length / 3
      for (const [x, normal] of edge) {
        const p = world(x, s - (slope * normal) / n, archCentre(s) + normal / n)
        positions.push(p.x, p.y, p.z)
      }
      if (i === 0) continue
      const previous = current - 2 * profile.length
      index.push(
        previous,
        current,
        previous + 1,
        previous + 1,
        current,
        current + 1
      )
    }
  }
  return geometryFrom(positions, index)
}

const baseGeometry = () => {
  const profile = shapeFrom([
    [ARCH_HALF_SPAN, PLATFORM],
    [ARCH_HALF_SPAN - ARCH_BASE_LENGTH, PLATFORM],
    [ARCH_HALF_SPAN - ARCH_BASE_LENGTH, ARCH_BASE_TOP]
  ])
  return new THREE.ExtrudeGeometry(profile, {
    depth: ARCH_RIB_WIDTH_SPRING,
    bevelEnabled: false
  })
    .translate(0, 0, -ARCH_RIB_WIDTH_SPRING / 2)
    .rotateY(Math.PI / 2)
}

const ribUnderside = (s: number) =>
  archCentre(s) - (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s))

export const buildArch = (): THREE.Group => {
  const steel = materials.steelNew
  const ribs = new InstanceBatch(ribGeometry(), steel)
  const bases = new InstanceBatch(baseGeometry(), steel)
  const cables = new InstanceBatch(unitRod, steel)
  const braces = new InstanceBatch(unitBox, steel)
  const offset = HANGER_SPACING / 2
  for (const row of ARCH_ROWS) {
    const x = rowX(row)
    ribs.add(new THREE.Matrix4().makeTranslation(x, 0, 0))
    for (const angle of [0, Math.PI]) {
      bases.add(new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, 0))
    }
    for (let k = -ARCH_HANGER_RANGE; k <= ARCH_HANGER_RANGE; k++) {
      for (const dx of [-offset, offset]) {
        for (const ds of [-offset, offset]) {
          const s = k * MODULE + ds
          cables.add(
            memberMatrix(
              world(x + dx, s, ROOF_LOW),
              world(x + dx, s, ribUnderside(s)),
              HANGER_DIAMETER,
              HANGER_DIAMETER
            )
          )
        }
      }
    }
  }

  const [westRow, eastRow] = ARCH_ROWS
  const west = rowX(westRow)
  const east = rowX(eastRow)
  const upper = archSAtHeight(ARCH_BRACE_TOP)
  const lower = archSAtHeight(ARCH_BRACE_BOTTOM)
  for (const side of [-1, 1]) {
    const at = (x: number, s: number) => world(x, side * s, archCentre(s))
    braces.add(memberMatrix(at(west, upper), at(east, lower), 1, 1.1))
    braces.add(memberMatrix(at(east, upper), at(west, lower), 1, 1.1))
  }
  const group = new THREE.Group()
  group.name = 'arch'
  group.add(ribs.build(), bases.build(), cables.build(), braces.build())
  return group
}
