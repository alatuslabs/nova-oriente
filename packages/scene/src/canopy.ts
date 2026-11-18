import {
  ARCH_RIB_DEPTH,
  HALF_MODULE,
  OVERHANG_ACROSS,
  OVERHANG_ALONG,
  PLATFORM,
  ROOF_LOW,
  SHAFT_FORK
} from '@nova-oriente/model/dimensions'
import {
  ARCH_ROWS,
  archCentre,
  archSlope,
  BRANCH_RADIUS,
  branchPoint,
  type Column,
  columns,
  insideArch,
  isNewRow,
  moduleExtent,
  roofHeight
} from '@nova-oriente/model/layout'
import { edges } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import {
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  unitBox,
  unitRod,
  world
} from './frame'
import { materials } from './materials'

/** Horizontal spacing of the glazing fins, measured along the roof's contour parameter. */
const FIN_PITCH = 0.85
const FIN_DEPTH = 0.45
const FIN_THICKNESS = 0.06
const RIB_CLEARANCE = 0.35

const shaftGeometry = (() => {
  // Radius against height above the platform: collar, slender shaft, flare into the fork,
  // then a slim mast up to the node where the roof valleys meet.
  const fork = SHAFT_FORK - PLATFORM
  const top = ROOF_LOW - PLATFORM
  const profile: [number, number][] = [
    [0, 0],
    [0.62, 0],
    [0.62, 0.3],
    [0.5, 0.6],
    [0.4, 3.5],
    [0.46, 5],
    [0.7, fork - 0.6],
    [0.95, fork],
    [0.55, fork + 0.7],
    [0.24, fork + 1.6],
    [0.2, top - 0.6],
    [0.42, top - 0.25],
    [0.42, top],
    [0, top]
  ]
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    20
  )
})()

const branchGeometry = (reach: number) => {
  const sweep = Math.acos(1 - reach / BRANCH_RADIUS)
  const start = 0.14
  const points = Array.from({ length: 24 }, (_, i) => {
    const p = branchPoint(start + ((sweep - start) * i) / 23)
    return new THREE.Vector3(p.offset, p.height - PLATFORM, 0)
  })
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points),
    32,
    0.22,
    8,
    false
  )
}

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
] as const

const extentToward = (column: Column, [dx, ds]: readonly [number, number]) => {
  const e = moduleExtent(column)
  if (dx > 0) return e.east
  if (dx < 0) return e.west
  return ds > 0 ? e.north : e.south
}

const branchHeightAt = (offset: number) =>
  branchPoint(Math.acos(1 - offset / BRANCH_RADIUS)).height

const ribTop = (s: number) =>
  archCentre(s) + (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s))

/** Columns on the arch rows near the springings, where the rib passes through the shaft. */
const shaftMeetsRib = (column: Column) =>
  ARCH_ROWS.includes(column.row) &&
  ribTop(column.s) > PLATFORM &&
  ribTop(column.s) < SHAFT_FORK + 3

type Pair = { existing: InstanceBatch; fresh: InstanceBatch }
const pair = (
  geometry: THREE.BufferGeometry,
  existing: THREE.Material,
  fresh: THREE.Material
) => ({
  existing: new InstanceBatch(geometry, existing),
  fresh: new InstanceBatch(geometry, fresh)
})
const pick = (p: Pair, column: Column) =>
  isNewRow(column.row) ? p.fresh : p.existing

export const buildCanopy = (): THREE.Group => {
  const steel = [materials.steelExisting, materials.steelNew] as const
  const shafts = pair(shaftGeometry, ...steel)
  const stubs = pair(unitRod, ...steel)
  // moduleExtent gives every branch one of these reaches.
  const branches = new Map(
    [HALF_MODULE, OVERHANG_ALONG, OVERHANG_ACROSS].map((reach) => [
      reach,
      pair(branchGeometry(reach), ...steel)
    ])
  )
  const struts = pair(unitRod, ...steel)
  const ribs = pair(unitBox, ...steel)
  const fins = pair(unitBox, materials.finsExisting, materials.finsNew)
  const glass = { existing: [] as number[], fresh: [] as number[] }

  for (const column of columns()) {
    const base = world(column.x, column.s, PLATFORM)
    const clear = (dx: number, ds: number, z: number) =>
      !insideArch(column.x + dx, column.s + ds, z, RIB_CLEARANCE)

    if (shaftMeetsRib(column)) {
      // The column stands on the rib: only the mast above it remains.
      pick(stubs, column).add(
        memberMatrix(
          world(column.x, column.s, ribTop(column.s)),
          world(column.x, column.s, ROOF_LOW),
          0.5,
          0.5
        )
      )
    } else {
      pick(shafts, column).add(new THREE.Matrix4().makeTranslation(base))
    }

    for (const dir of DIRECTIONS) {
      const [dx, ds] = dir
      const reach = extentToward(column, dir)
      const angle = Math.atan2(ds, dx)
      const end = world(
        column.x + dx * reach,
        column.s + ds * reach,
        roofHeight(reach, 0)
      )

      // Branch, unless it would run through an arch rib.
      const samples = Array.from({ length: 12 }, (_, i) => {
        const offset = 1.2 + ((reach - 1.2) * i) / 11
        return clear(dx * offset, ds * offset, branchHeightAt(offset))
      })
      const branchClear = samples.every(Boolean)
      if (branchClear) {
        const target = branches.get(reach)
        if (!target)
          throw new Error(`no branch geometry for a reach of ${reach} m`)
        pick(target, column).add(
          new THREE.Matrix4().makeRotationY(angle).setPosition(base)
        )
        for (let d = 1.4; d < reach - 0.5; d += 1) {
          const from = world(
            column.x + dx * d,
            column.s + ds * d,
            branchHeightAt(d)
          )
          const to = world(
            column.x + dx * d,
            column.s + ds * d,
            roofHeight(d, 0) - 0.3
          )
          pick(struts, column).add(memberMatrix(from, to, 0.11, 0.11))
        }
      }

      const node = world(column.x, column.s, ROOF_LOW - 0.28)
      const valleyEnd = end.clone().setY(end.y - 0.28)
      if (
        clear(dx * reach * 0.5, ds * reach * 0.5, roofHeight(reach * 0.5, 0)) &&
        clear(dx * reach, ds * reach, roofHeight(reach, 0))
      ) {
        pick(ribs, column).add(memberMatrix(node, valleyEnd, 0.3, 0.56))
      }
    }

    const e = moduleExtent(column)
    const corners: [number, number][] = [
      [-e.west, -e.south],
      [e.east, -e.south],
      [e.east, e.north],
      [-e.west, e.north]
    ]

    for (const [c, n] of edges(corners)) {
      const mid: [number, number] = c[0] === n[0] ? [c[0], 0] : [0, c[1]]
      for (const [p, q] of [
        [c, mid],
        [mid, n]
      ] as const) {
        const a = world(
          column.x + p[0],
          column.s + p[1],
          roofHeight(p[0], p[1]) - 0.2
        )
        const b = world(
          column.x + q[0],
          column.s + q[1],
          roofHeight(q[0], q[1]) - 0.2
        )
        if (clear(p[0], p[1], a.y) && clear(q[0], q[1], b.y))
          pick(ribs, column).add(memberMatrix(a, b, 0.24, 0.4))
      }
    }

    const target = isNewRow(column.row) ? glass.fresh : glass.existing
    for (const sx of [-1, 1]) {
      for (const ss of [-1, 1]) {
        const ex = sx > 0 ? e.east : e.west
        const es = ss > 0 ? e.north : e.south
        const roof = (dx: number, ds: number) =>
          world(column.x + dx, column.s + ds, roofHeight(dx, ds))
        quad(
          target,
          roof(0, 0),
          roof(sx * ex, 0),
          roof(sx * ex, ss * es),
          roof(0, ss * es)
        )

        for (let c = FIN_PITCH; c < ex + es - 0.3; c += FIN_PITCH) {
          const lo = Math.max(0, c - es)
          const hi = Math.min(ex, c)
          if (hi - lo < 0.35) continue
          const z = roofHeight(c, 0) - FIN_DEPTH / 2 - 0.02
          const a = world(column.x + sx * lo, column.s + ss * (c - lo), z)
          const b = world(column.x + sx * hi, column.s + ss * (c - hi), z)
          const midDx = (sx * (lo + hi)) / 2
          const midDs = (ss * (2 * c - lo - hi)) / 2
          if (
            clear(sx * lo, ss * (c - lo), z) &&
            clear(sx * hi, ss * (c - hi), z) &&
            clear(midDx, midDs, z)
          ) {
            pick(fins, column).add(memberMatrix(a, b, FIN_THICKNESS, FIN_DEPTH))
          }
        }
      }
    }
  }

  const group = new THREE.Group()
  group.name = 'canopy'
  for (const p of [shafts, stubs, ...branches.values(), struts, ribs]) {
    group.add(p.existing.build(), p.fresh.build())
  }
  group.add(fins.existing.build(false), fins.fresh.build(false))

  for (const [positions, material] of [
    [glass.existing, materials.glassExisting],
    [glass.fresh, materials.glassNew]
  ] as const) {
    const mesh = new THREE.Mesh(geometryFrom(positions), material)
    mesh.renderOrder = 2
    group.add(mesh)
  }
  return group
}
