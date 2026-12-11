import { BUS_BAYS, BUS_TERMINAL } from '@nova-oriente/model/dimensions'
import type { PlanPoint } from '@nova-oriente/model/layout'
import { crossingX, edges, segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import {
  boxMatrix,
  extrudeSection,
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  unitBox,
  world
} from './frame'
import { materials } from './materials'
import { stairFlight } from './stair-flight'
import { terrainAt } from './terrain'

const {
  westPortal,
  eastPortal,
  eastEnd,
  spineHalfWidth,
  wingHalfWidth,
  taper,
  ribPitch,
  fork
} = BUS_TERMINAL

// A210 axis 00 and DGT MDS-50cm. The central vault falls eastwards, about 0.49 m per bay.
const crown = (x: number) => 22.4 - 0.021 * Math.max(0, x - eastPortal)
const vaultDrop = (s: number) => 0.0206 * s * s
const vault = (x: number, s: number) => world(x, s, crown(x) - vaultDrop(s))
// +17.68 at the western landing on A110, parallel to the roof on section A210.
const walkway = (x: number) => crown(x) - 4.72

// DGT MDS-50cm, profiles along the retained wings relative to the crown on axis 00.
// A120 extends the two eastern pairs beyond the surveyed tips.
const drop = (s: number) => {
  const edge = vaultDrop(spineHalfWidth)
  if (s < fork)
    return 3.65 - (3.65 - edge) * ((fork - s) / (fork - spineHalfWidth)) ** 2
  return 3.65 - 0.2 * Math.min(1, (s - fork) / 28) ** 2
}

const wingStations = (tip: number) => {
  const ribs = Math.floor((tip - spineHalfWidth) / ribPitch)
  const stations = Array.from(
    { length: ribs + 1 },
    (_, i) => spineHalfWidth + i * ribPitch
  )
  // Subdivide the elliptical end beyond the last glazing bar (A120).
  const last = spineHalfWidth + ribs * ribPitch
  for (const fraction of [0.6, 0.25, 0])
    stations.push(tip - fraction * (tip - last))
  return stations.map((s) => {
    const t = Math.max(0, 1 - (tip - s) / taper)
    return { s, half: wingHalfWidth * Math.sqrt(1 - t * t), rib: s <= last }
  })
}

// A300 west elevation, the two transverse concrete frames at the outer entrance.
const portalProfile = () => {
  const shoulder: PlanPoint[] = [
    [0, 24.2],
    [4, 24],
    [8, 23.5],
    [12, 22.7],
    [16, 21.9],
    [20, 21.6],
    [24, 21.5],
    [21.7, 19.5],
    [24.6, 11.6],
    [23.2, 11.6],
    [23, 12.9],
    [20, 14.8],
    [16, 16.9],
    [12, 18.9],
    [8, 20.8],
    [4, 22.1],
    [0, 22.6]
  ]
  const other = shoulder
    .slice(1, -1)
    .reverse()
    .map(([s, z]): PlanPoint => [-s, z])
  return extrudeSection([...shoulder, ...other], -0.65, 0.65)
}

export const buildBusTerminal = (entrance: PlanPoint[]) => {
  const group = new THREE.Group()
  group.name = 'bus-terminal'
  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  const glass: number[] = []
  const beam = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    width: number,
    depth: number
  ) => steel.add(memberMatrix(a, b, width, depth))

  const westEntrance = () => {
    const portals = new InstanceBatch(portalProfile(), materials.concrete)
    for (const x of [westPortal, eastPortal]) {
      portals.add(new THREE.Matrix4().makeTranslation(x, 0, 0))
    }
    group.add(portals.build())
    // A120, the landings on either side of the west entrance.
    for (const side of [-1, 1]) {
      const s = side * 10
      steel.add(
        boxMatrix(
          [westPortal, eastPortal],
          [s - 4.25, s + 4.25],
          [walkway(westPortal) - 0.5, walkway(westPortal)]
        )
      )
    }
    const outline = edges(entrance)
    const span = Math.max(...entrance.map(([, s]) => Math.abs(s)))
    const portal = Array.from({ length: 29 }, (_, i) => {
      const s = ((i - 14) * span) / 14
      let x: number = westPortal
      for (const [a, b] of outline)
        x = Math.min(x, crossingX(s, a, b) ?? westPortal)
      const rim = vault(x, s)
      const root = vault(westPortal, s)
      if (x < westPortal) beam(rim, root, 0.12, 0.22)
      return { rim, root }
    })
    for (const [a, b] of segments(portal)) {
      quad(glass, a.rim, a.root, b.root, b.rim)
      beam(a.rim, b.rim, 0.22, 0.32)
    }
  }

  const spine = () => {
    const strips = Array.from(
      { length: 11 },
      (_, i) => (spineHalfWidth * (i - 5)) / 5
    )
    for (const [start, end] of segments([westPortal, eastPortal, eastEnd])) {
      for (const s of strips) beam(vault(start, s), vault(end, s), 0.13, 0.22)
      for (const [a, b] of segments(strips)) {
        quad(
          glass,
          vault(start, a),
          vault(end, a),
          vault(end, b),
          vault(start, b)
        )
        for (let x = end; x > start; x -= 4.63)
          beam(vault(x, a), vault(x, b), 0.09, 0.14)
      }
      beam(
        world(start, 0, walkway(start) - 0.25),
        world(end, 0, walkway(end) - 0.25),
        11.5,
        0.5
      )
    }

    // A110: railings between the stair landings.
    const gaps = [
      eastPortal,
      ...BUS_BAYS.flatMap(({ x }) => [x - 1.6, x + 1.6]),
      eastEnd
    ]
    for (const [i, [start, end]] of segments(gaps).entries()) {
      if (i % 2) continue
      for (const s of [-5.7, 5.7]) {
        beam(
          world(start, s, walkway(start) + 1),
          world(end, s, walkway(end) + 1),
          0.09,
          0.09
        )
        const count = Math.ceil((end - start) / 2)
        for (let j = 0; j <= count; j++) {
          const x = THREE.MathUtils.lerp(start, end, j / count)
          beam(world(x, s, walkway(x)), world(x, s, walkway(x) + 1), 0.06, 0.06)
        }
      }
    }
  }

  const bay = ({ x, tip, outerFork }: (typeof BUS_BAYS)[number]) => {
    beam(world(x, 0, terrainAt(x, 0)), world(x, 0, crown(x) - 0.12), 1.1, 1.1)
    const stations = wingStations(tip)
    for (const side of [-1, 1]) {
      const at = (dx: number, s: number, level: number) =>
        world(x + dx, side * s, level)
      const roof = (dx: number, s: number) => at(dx, s, crown(x + dx) - drop(s))
      const sections = stations.map(({ s, half, rib }) => {
        const a = roof(-half, s)
        const b = roof(half, s)
        if (rib) beam(a, b, 0.13, 0.22)
        return { a, b, s }
      })
      for (const [p, q] of segments(sections)) {
        quad(glass, p.a, p.b, q.b, q.a)
      }
      const rim = sections.filter(
        ({ s }) => s <= fork || s >= tip - taper - ribPitch
      )
      for (const [p, q] of segments(rim)) {
        beam(p.a, q.a, 0.18, 0.28)
        beam(p.b, q.b, 0.18, 0.28)
      }
      const landing = walkway(x)
      const bottom = terrainAt(x, side * fork)
      beam(at(0, 5.75, landing - 0.25), at(0, 10, landing - 0.25), 3.2, 0.5)
      beam(at(0, 10, landing - 0.3), at(0, fork, bottom - 0.3), 3.2, 0.48)
      const stairs = stairFlight(
        [x, side * fork, bottom],
        [x, side * 10, landing],
        3.2
      )
      for (const tread of stairs.treads) steel.add(tread)
      for (const rail of stairs.rails) steel.add(rail)
      // A100, A110 and D290: the feet flank the stairs, with a second pair under each extension.
      for (const d of [-1, 1]) {
        const foot = (s: number, dx: number) =>
          at(dx, s, terrainAt(x + dx, side * s))
        const base = foot(fork, d * 3.5)
        beam(
          at(d * 1.52, 5.75, landing + 0.95),
          at(d * 1.52, 10, landing + 0.95),
          0.08,
          0.08
        )
        beam(
          at(d * 1.52, 10, landing),
          at(d * 1.52, 10, landing + 0.95),
          0.06,
          0.06
        )
        beam(base, roof(d * 1.6, 11), 0.48, 0.68)
        beam(base, roof(d * 1.1, 36), 0.48, 0.68)
        if (outerFork) {
          const outer = foot(outerFork, d * 3)
          beam(outer, roof(d * 1.1, 36), 0.46, 0.65)
          beam(outer, roof(d * 1.1, outerFork + 11), 0.46, 0.65)
        }
      }
      const girder = [spineHalfWidth, 12, 16, 20, fork, 36, tip - 5, tip]
      const soffit = (s: number) => at(0, s, crown(x) - drop(s) - 0.38)
      for (const [a, b] of segments(girder)) {
        beam(soffit(a), soffit(b), 0.48, 0.65)
      }
    }
  }
  westEntrance()
  spine()
  for (const island of BUS_BAYS) bay(island)
  const panes = new THREE.Mesh(geometryFrom(glass), materials.busGlass)
  panes.receiveShadow = true
  panes.renderOrder = 2
  group.add(panes, steel.build())
  return group
}
