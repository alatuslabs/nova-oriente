// The forest of steel trees and the louvred glass roof they carry.

import * as THREE from 'three'
import {
  ARCH_RIB_DEPTH,
  PLATFORM,
  ROOF_LOW,
  TRUNK_FORK
} from '../model/dimensions'
import {
  ARCH_ROWS,
  archCentre,
  archSlope,
  BRANCH_RADIUS,
  branchPoint,
  insideArch,
  isNewRow,
  moduleExtent,
  roofHeight,
  type Tree,
  trees
} from '../model/layout'
import { InstanceBatch, memberMatrix, unitBox, unitRod, world } from './frame'
import { materials } from './materials'

/** Horizontal spacing of the glazing fins, measured along the roof's contour parameter. */
const FIN_PITCH = 0.85
const FIN_DEPTH = 0.45
const FIN_THICKNESS = 0.06
const RIB_CLEARANCE = 0.35

const trunkGeometry = (() => {
  // Radius against height above the platform: collar, slender shaft, flare into the fork,
  // then a slim mast up to the node where the roof valleys meet.
  const fork = TRUNK_FORK - PLATFORM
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

/** A branch geometry reaching a given horizontal offset from the trunk axis. */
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

/** The four plan directions of a tree's valleys and branches as [dx, ds]. */
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
] as const

const extentToward = (tree: Tree, [dx, ds]: readonly [number, number]) => {
  const e = moduleExtent(tree)
  if (dx > 0) return e.east
  if (dx < 0) return e.west
  return ds > 0 ? e.north : e.south
}

/** Height of a branch at a horizontal offset from the trunk. */
const branchHeightAt = (offset: number) =>
  branchPoint(Math.acos(1 - offset / BRANCH_RADIUS)).height

const ribTop = (s: number) =>
  archCentre(s) + (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s))

/** Trees on the arch rows near the springings, where the rib passes through the trunk. */
const trunkMeetsRib = (tree: Tree) =>
  ARCH_ROWS.includes(tree.row) &&
  ribTop(tree.s) > PLATFORM &&
  ribTop(tree.s) < TRUNK_FORK + 3

type Pair = { existing: InstanceBatch; fresh: InstanceBatch }
const pair = (
  geometry: THREE.BufferGeometry,
  existing: THREE.Material,
  fresh: THREE.Material
) => ({
  existing: new InstanceBatch(geometry, existing),
  fresh: new InstanceBatch(geometry, fresh)
})
const pick = (p: Pair, tree: Tree) =>
  isNewRow(tree.row) ? p.fresh : p.existing

export const buildCanopy = (): THREE.Group => {
  const steel = [materials.steelExisting, materials.steelNew] as const
  const trunks = pair(trunkGeometry, ...steel)
  const stubs = pair(unitRod, ...steel)
  const branchShort = branchGeometry(8.485)
  const branchLong = branchGeometry(9.5)
  const branches = pair(branchShort, ...steel)
  const longBranches = pair(branchLong, ...steel)
  const struts = pair(unitRod, ...steel)
  const ribs = pair(unitBox, ...steel)
  const fins = pair(unitBox, ...steel)
  const glass = { existing: [] as number[], fresh: [] as number[] }

  for (const tree of trees()) {
    const base = world(tree.x, tree.s, PLATFORM)
    const clear = (dx: number, ds: number, z: number) =>
      !insideArch(tree.x + dx, tree.s + ds, z, RIB_CLEARANCE)

    if (trunkMeetsRib(tree)) {
      // The tree stands on the rib: only the mast above it remains.
      pick(stubs, tree).add(
        memberMatrix(
          world(tree.x, tree.s, ribTop(tree.s)),
          world(tree.x, tree.s, ROOF_LOW),
          0.5,
          0.5
        )
      )
    } else {
      pick(trunks, tree).add(new THREE.Matrix4().makeTranslation(base))
    }

    for (const dir of DIRECTIONS) {
      const [dx, ds] = dir
      const reach = extentToward(tree, dir)
      const angle = Math.atan2(ds, dx)
      const end = world(
        tree.x + dx * reach,
        tree.s + ds * reach,
        roofHeight(reach, 0)
      )

      // Branch, unless it would run through an arch rib.
      const samples = Array.from({ length: 12 }, (_, i) => {
        const offset = 1.2 + ((reach - 1.2) * i) / 11
        return clear(dx * offset, ds * offset, branchHeightAt(offset))
      })
      const branchClear = samples.every(Boolean)
      if (branchClear) {
        const target = reach > 9 ? longBranches : branches
        pick(target, tree).add(
          new THREE.Matrix4().makeRotationY(angle).setPosition(base)
        )
        // Struts from the branch up to the roof valley, fanning out like palm fronds.
        for (let d = 1.4; d < reach - 0.5; d += 1) {
          const from = world(
            tree.x + dx * d,
            tree.s + ds * d,
            branchHeightAt(d)
          )
          const to = world(
            tree.x + dx * d,
            tree.s + ds * d,
            roofHeight(d, 0) - 0.3
          )
          pick(struts, tree).add(memberMatrix(from, to, 0.11, 0.11))
        }
      }

      // Valley rib under the glass, from the trunk node to the module edge.
      const node = world(tree.x, tree.s, ROOF_LOW - 0.28)
      const valleyEnd = end.clone().setY(end.y - 0.28)
      if (
        clear(dx * reach * 0.5, ds * reach * 0.5, roofHeight(reach * 0.5, 0)) &&
        clear(dx * reach, ds * reach, roofHeight(reach, 0))
      ) {
        pick(ribs, tree).add(memberMatrix(node, valleyEnd, 0.3, 0.56))
      }
    }

    const e = moduleExtent(tree)
    const corners: [number, number][] = [
      [-e.west, -e.south],
      [e.east, -e.south],
      [e.east, e.north],
      [-e.west, e.north]
    ]

    // Ridge members along the module edges: corner, edge middle, corner.
    corners.forEach((c, i) => {
      const n = corners[(i + 1) % 4] as [number, number]
      const mid: [number, number] = c[0] === n[0] ? [c[0], 0] : [0, c[1]]
      for (const [p, q] of [
        [c, mid],
        [mid, n]
      ] as const) {
        const a = world(
          tree.x + p[0],
          tree.s + p[1],
          roofHeight(p[0], p[1]) - 0.2
        )
        const b = world(
          tree.x + q[0],
          tree.s + q[1],
          roofHeight(q[0], q[1]) - 0.2
        )
        if (clear(p[0], p[1], a.y) && clear(q[0], q[1], b.y))
          pick(ribs, tree).add(memberMatrix(a, b, 0.24, 0.4))
      }
    })

    // Glass facets and the horizontal fins under them, one quadrant at a time.
    const target = isNewRow(tree.row) ? glass.fresh : glass.existing
    for (const sx of [-1, 1]) {
      for (const ss of [-1, 1]) {
        const ex = sx > 0 ? e.east : e.west
        const es = ss > 0 ? e.north : e.south
        const quad = [
          [0, 0],
          [sx * ex, 0],
          [sx * ex, ss * es],
          [0, ss * es]
        ].map(([dx = 0, ds = 0]) =>
          world(tree.x + dx, tree.s + ds, roofHeight(dx, ds))
        )
        const [q0, q1, q2, q3] = quad as [
          THREE.Vector3,
          THREE.Vector3,
          THREE.Vector3,
          THREE.Vector3
        ]
        for (const v of [q0, q1, q2, q0, q2, q3]) target.push(v.x, v.y, v.z)

        for (let c = FIN_PITCH; c < ex + es - 0.3; c += FIN_PITCH) {
          const lo = Math.max(0, c - es)
          const hi = Math.min(ex, c)
          if (hi - lo < 0.35) continue
          const z = roofHeight(c, 0) - FIN_DEPTH / 2 - 0.02
          const a = world(tree.x + sx * lo, tree.s + ss * (c - lo), z)
          const b = world(tree.x + sx * hi, tree.s + ss * (c - hi), z)
          const midDx = (sx * (lo + hi)) / 2
          const midDs = (ss * (2 * c - lo - hi)) / 2
          if (
            clear(sx * lo, ss * (c - lo), z) &&
            clear(sx * hi, ss * (c - hi), z) &&
            clear(midDx, midDs, z)
          ) {
            pick(fins, tree).add(memberMatrix(a, b, FIN_THICKNESS, FIN_DEPTH))
          }
        }
      }
    }
  }

  const group = new THREE.Group()
  group.name = 'canopy'
  for (const p of [trunks, stubs, branches, longBranches, struts, ribs]) {
    group.add(p.existing.build(), p.fresh.build())
  }
  for (const p of [fins]) group.add(p.existing.build(), p.fresh.build())

  for (const [positions, material] of [
    [glass.existing, materials.glassExisting],
    [glass.fresh, materials.glassNew]
  ] as const) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = 2
    group.add(mesh)
  }
  return group
}
