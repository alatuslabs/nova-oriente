// Outlines from OpenStreetMap, levels from the drawings.

import context from '@nova-oriente/context/context.json'
import {
  ENTRANCE_CROWN,
  ENTRANCE_RADIUS,
  ENTRANCE_RIB_PITCH,
  ENTRANCE_TIP,
  EXISTING_DECK_EAST
} from '@nova-oriente/model/dimensions'
import type { PlanPoint } from '@nova-oriente/model/layout'
import { crossingX, edges, segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import { buildBusTerminal } from './bus-terminal'
import { buildEastBays } from './east-bays'
import {
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  toPoints,
  unitBox,
  world
} from './frame'
import { materials } from './materials'

const entrance = (group: THREE.Group, ring: PlanPoint[]) => {
  const root = EXISTING_DECK_EAST
  const tip = Math.max(...ring.map(([x]) => x))
  const outline = edges(ring)
  const point = (x: number, s: number) => {
    const crown = THREE.MathUtils.lerp(
      ENTRANCE_CROWN,
      ENTRANCE_TIP,
      (x - root) / (tip - root)
    )
    return world(
      x,
      s,
      crown - ENTRANCE_RADIUS + Math.sqrt(ENTRANCE_RADIUS ** 2 - s ** 2)
    )
  }
  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  const glass: number[] = []
  // A120: the ribs run out from the station and terminate at the curved perimeter.
  const extent = Math.max(...ring.map(([, s]) => Math.abs(s)))
  const count = Math.floor(extent / ENTRANCE_RIB_PITCH)
  const bars = new Set(
    Array.from(
      { length: count * 2 + 1 },
      (_, i) => (i - count) * ENTRANCE_RIB_PITCH
    )
  )
  const stations = new Set([...ring.map(([, s]) => s), ...bars])
  const sections = [...stations]
    .sort((a, b) => a - b)
    .map((s) => {
      const hits = ring.filter((p) => p[1] === s).map((p) => p[0])
      for (const [a, b] of outline) {
        const x = crossingX(s, a, b)
        if (x !== null) hits.push(x)
      }
      const a = point(Math.min(...hits), s)
      const b = point(Math.max(...hits), s)
      if (bars.has(s)) steel.add(memberMatrix(a, b, 0.16, 0.3))
      return { a, b }
    })
  for (const [left, right] of segments(sections)) {
    if (!left.a.equals(left.b)) {
      for (const p of [left.a, left.b, right.b]) glass.push(p.x, p.y, p.z)
    }
    if (!right.a.equals(right.b)) {
      for (const p of [left.a, right.b, right.a]) glass.push(p.x, p.y, p.z)
    }
    steel.add(memberMatrix(left.b, right.b, 0.24, 0.34))
    steel.add(memberMatrix(left.a, right.a, 0.24, 0.34))
  }
  const panes = new THREE.Mesh(geometryFrom(glass), materials.glassExisting)
  panes.receiveShadow = true
  panes.renderOrder = 2
  group.add(panes, steel.build())
}

export const buildCanopies = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'canopies'
  const roofs = context.stationRoofs
  group.add(buildBusTerminal(toPoints(roofs.westEntrance)))
  entrance(group, toPoints(roofs.entrance))
  group.add(buildEastBays(roofs.eastCanopies.map(toPoints)))
  return group
}
