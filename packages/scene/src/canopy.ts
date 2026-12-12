import {
  ARCH_RIB_DEPTH,
  GLAZING_PITCH,
  HALF_MODULE,
  OVERHANG_ALONG,
  PLATFORM,
  ROOF_LOW,
  SHAFT_FORK
} from '@nova-oriente/model/dimensions'
import {
  ARCH_ROWS,
  archCentre,
  archSlope,
  BRANCH_BASE,
  BRANCH_RADIUS,
  branchAngle,
  branchHeightAt,
  type Column,
  columns,
  insideArch,
  isNewRow,
  moduleExtent,
  roofHeight
} from '@nova-oriente/model/layout'
import * as THREE from 'three'
import { platformContacts } from './contact'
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

const FIN_DEPTH = 0.45
const FIN_THICKNESS = 0.06
const RIB_CLEARANCE = 0.35
const BRANCH_SEGMENTS = 16

const shaftGeometry = (() => {
  // Radius against height above the platform: collar, slender shaft, flare into the fork,
  // then a slim mast up to the node where the roof valleys meet.
  const fork = SHAFT_FORK - PLATFORM
  const top = ROOF_LOW - PLATFORM
  const profile: [number, number][] = [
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
    [0.55, top - 0.25],
    [0.55, top],
    [0, top]
  ]
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    20
  )
})()

const branchGeometries = new Map(
  [HALF_MODULE, OVERHANG_ALONG].map((reach) => {
    const sweep = branchAngle(reach)
    const geometry = new THREE.TorusGeometry(
      BRANCH_RADIUS,
      0.22,
      8,
      BRANCH_SEGMENTS,
      sweep
    )
      .rotateZ(Math.PI - sweep)
      .translate(BRANCH_RADIUS, BRANCH_BASE - PLATFORM, 0)
    return [reach, geometry]
  })
)

// Both ends are buried in the steelwork.
const strut = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)
const openBar = (() => {
  const geometry = new THREE.CylinderGeometry(
    Math.SQRT1_2,
    Math.SQRT1_2,
    1,
    4,
    1,
    true
  )
    .rotateY(Math.PI / 4)
    .toNonIndexed()
  geometry.computeVertexNormals()
  return geometry
})()

const ribTop = (s: number) =>
  archCentre(s) + (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s))

const clear = (p: THREE.Vector3) => !insideArch(p.x, -p.z, p.y, RIB_CLEARANCE)

const branchClear = (at: (offset: number) => THREE.Vector3, reach: number) => {
  for (let i = 1; i <= BRANCH_SEGMENTS; i++) {
    if (!clear(at((reach * i) / BRANCH_SEGMENTS))) return false
  }
  return true
}

// Each side of a square on C130 climbs from a valley to the diagonal of the facet.
function* glazingBars(
  dx: number,
  ds: number,
  roof: (x: number, s: number, drop: number) => THREE.Vector3
) {
  const drop = FIN_DEPTH / 2 + 0.02
  const width = Math.abs(dx)
  const length = Math.abs(ds)
  for (let d = GLAZING_PITCH; d < Math.max(width, length); d += GLAZING_PITCH) {
    const u = Math.sign(dx) * Math.min(d, width)
    const v = Math.sign(ds) * Math.min(d, length)
    const tip = roof(u, v, drop)
    if (!clear(tip)) continue
    for (const start of [
      d < width && roof(u, 0, drop),
      d < length && roof(0, v, drop)
    ]) {
      if (start && clear(start) && clear(start.clone().lerp(tip, 0.5)))
        yield memberMatrix(start, tip, FIN_THICKNESS, FIN_DEPTH)
    }
  }
}

const buildStructure = (
  rowColumns: Column[],
  steel: THREE.Material,
  glazing: THREE.Material,
  glass: THREE.Material
) => {
  const shafts = new InstanceBatch(shaftGeometry, steel)
  const stubs = new InstanceBatch(unitRod, steel)
  const branches = new Map(
    Array.from(branchGeometries, ([reach, geometry]) => [
      reach,
      new InstanceBatch(geometry, steel)
    ])
  )
  const struts = new InstanceBatch(strut, steel)
  const ribs = new InstanceBatch(unitBox, steel)
  const fins = new InstanceBatch(openBar, glazing)
  const contacts = platformContacts()
  const panes: number[] = []

  for (const column of rowColumns) {
    const { x, s, row } = column
    const base = world(x, s, PLATFORM)
    const extent = moduleExtent(column)
    const roof = (dx: number, ds: number, drop = 0) =>
      world(x + dx, s + ds, roofHeight(dx, ds) - drop)

    const top = ribTop(s)
    if (ARCH_ROWS.includes(row) && top > PLATFORM && top < SHAFT_FORK + 3) {
      stubs.add(memberMatrix(world(x, s, top), roof(0, 0), 0.5, 0.5))
    } else {
      shafts.add(new THREE.Matrix4().makeTranslation(base))
      contacts.add(new THREE.Matrix4().makeScale(5, 1, 5).setPosition(base))
    }

    for (const [dx, ds, span] of [
      [1, 0, extent.east],
      [-1, 0, extent.west],
      [0, 1, extent.north],
      [0, -1, extent.south]
    ] as const) {
      const end = roof(dx * span, ds * span, 0.28)
      if (clear(end) && clear(roof((dx * span) / 2, (ds * span) / 2))) {
        ribs.add(memberMatrix(roof(0, 0, 0.28), end, 0.3, 0.56))
      }

      // The glass overhang extends past the branch apex in section 00 (C220).
      const reach = Math.min(span, HALF_MODULE)
      const branch = branches.get(reach)
      if (!branch)
        throw new Error(`no branch geometry for a reach of ${reach} m`)
      const at = (d: number) => world(x + dx * d, s + ds * d, branchHeightAt(d))
      if (isNewRow(row) && !branchClear(at, reach)) continue
      branch.add(
        new THREE.Matrix4().makeRotationY(Math.atan2(ds, dx)).setPosition(base)
      )
      for (let d = GLAZING_PITCH; d < reach; d += GLAZING_PITCH) {
        const a = at(d)
        const b = roof(dx * d, ds * d, 0.3)
        if (a.y < b.y) struts.add(memberMatrix(a, b, 0.11, 0.11))
      }
    }

    for (const dx of [-extent.west, extent.east]) {
      for (const ds of [-extent.south, extent.north]) {
        const a = roof(dx, 0)
        const b = roof(0, ds)
        const corner = roof(dx, ds)
        if (dx * ds > 0) quad(panes, roof(0, 0), a, corner, b)
        else quad(panes, roof(0, 0), b, corner, a)

        const ridge = roof(dx, ds, 0.2)
        // On shared edges the western module and the module farther from axis 00
        // carry the longer rib where the roof changes width.
        const mids = []
        if (dx !== -HALF_MODULE) mids.push(roof(dx, 0, 0.2))
        if (Math.abs(ds) !== HALF_MODULE || column.k * ds < 0)
          mids.push(roof(0, ds, 0.2))
        for (const mid of mids) {
          if (clear(mid) && clear(ridge))
            ribs.add(memberMatrix(mid, ridge, 0.24, 0.4))
        }

        for (const bar of glazingBars(dx, ds, roof)) fins.add(bar)
      }
    }
  }

  const mesh = new THREE.Mesh(geometryFrom(panes), glass)
  mesh.receiveShadow = true
  mesh.renderOrder = 2
  return [
    ...[shafts, stubs, ...branches.values(), struts, ribs].map((batch) =>
      batch.build()
    ),
    fins.build(false),
    contacts.build(false, false),
    mesh
  ]
}

export const buildCanopy = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'canopy'
  const all = columns()
  group.add(
    ...buildStructure(
      all.filter((c) => !isNewRow(c.row)),
      materials.steelExisting,
      materials.finsExisting,
      materials.glassExisting
    ),
    ...buildStructure(
      all.filter((c) => isNewRow(c.row)),
      materials.steelNew,
      materials.finsNew,
      materials.glassNew
    )
  )
  return group
}
