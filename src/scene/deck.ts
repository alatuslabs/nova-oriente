// Deck, platforms, tracks, wind screens, overhead wires and the concrete structure below.

import * as THREE from 'three'
import {
  DECK_SOFFIT,
  EXISTING_DECK_EAST,
  EXISTING_DECK_HALF_LENGTH,
  EXISTING_DECK_WEST,
  EXISTING_PLATFORM_LENGTH,
  GROUND,
  HALF_MODULE,
  ISLAND_Q_X,
  LADDER_START,
  MODULE,
  NEW_DECK_EDGE_PAST_O,
  NEW_PLATFORM_LENGTH,
  PIER_AXES,
  PLATFORM,
  PLATFORM_WIDTH,
  RAIL,
  ROWS,
  type RowName,
  TRACK_GAUGE,
  TRACK_JOIN,
  TRACK_OFFSET,
  VIADUCT_AXES,
  WIND_SCREEN_HEIGHT,
  WIND_SCREEN_LEAN_DEG,
  ZONE_B_END,
  ZONE_C_END
} from '../model/dimensions'
import { isNewRow, rowX } from '../model/layout'
import { InstanceBatch, memberMatrix, unitBox, world } from './frame'
import { materials } from './materials'

const DECK_TOP = RAIL - 0.55
const DECK_WEST = rowX('O') - NEW_DECK_EDGE_PAST_O

/** Axis-aligned box in plan coordinates: x and s ranges, bottom and top levels. */
const box = (
  x0: number,
  x1: number,
  s0: number,
  s1: number,
  z0: number,
  z1: number,
  material: THREE.Material
): THREE.Mesh => {
  const mesh = new THREE.Mesh(unitBox, material)
  mesh.scale.set(x1 - x0, z1 - z0, s1 - s0)
  mesh.position.copy(world((x0 + x1) / 2, (s0 + s1) / 2, (z0 + z1) / 2))
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/**
 * Track centre lines: 8 existing tracks either side of islands Q to T and 3 new ones, with the
 * stretch each runs on the station grid. The existing tracks leave the grid at TRACK_JOIN, where
 * the railway takes over with the OSM alignment; the new ones at LADDER_START, where the railway
 * takes them onto the existing line.
 */
export const tracks = (): {
  x: number
  isNew: boolean
  from: number
  to: number
}[] => {
  const fresh = { isNew: true, from: -LADDER_START, to: LADDER_START }
  const existing = { isNew: false, from: -TRACK_JOIN, to: TRACK_JOIN }
  return [
    { x: rowX('O') + TRACK_OFFSET, ...fresh },
    { x: rowX('P') - TRACK_OFFSET, ...fresh },
    { x: rowX('P') + TRACK_OFFSET, ...fresh },
    ...ROWS.filter((r) => !isNewRow(r)).flatMap((r) => [
      { x: rowX(r) - TRACK_OFFSET, ...existing },
      { x: rowX(r) + TRACK_OFFSET, ...existing }
    ])
  ]
}

const platformLength = (row: RowName) =>
  isNewRow(row) ? NEW_PLATFORM_LENGTH : EXISTING_PLATFORM_LENGTH

const buildTrackLevel = (group: THREE.Group) => {
  // Deck slabs: the 1998 deck between its edges, the new strip to the west, approach decks
  // in zones B and C.
  group.add(
    box(
      EXISTING_DECK_WEST,
      EXISTING_DECK_EAST,
      -EXISTING_DECK_HALF_LENGTH,
      EXISTING_DECK_HALF_LENGTH,
      DECK_SOFFIT,
      DECK_TOP,
      materials.concrete
    ),
    box(
      EXISTING_DECK_WEST,
      EXISTING_DECK_EAST,
      ZONE_C_END,
      -EXISTING_DECK_HALF_LENGTH,
      DECK_SOFFIT + 0.6,
      DECK_TOP,
      materials.concrete
    ),
    box(
      EXISTING_DECK_WEST,
      EXISTING_DECK_EAST,
      EXISTING_DECK_HALF_LENGTH,
      ZONE_B_END,
      DECK_SOFFIT + 0.6,
      DECK_TOP,
      materials.concrete
    ),
    box(
      DECK_WEST,
      EXISTING_DECK_WEST,
      ZONE_C_END,
      ZONE_B_END,
      DECK_SOFFIT,
      DECK_TOP,
      materials.concreteNew
    )
  )

  // Island platforms with yellow safety lines along both edges.
  for (const row of ROWS) {
    const x = rowX(row)
    const half = platformLength(row) / 2
    const west = row === 'O' ? DECK_WEST : x - PLATFORM_WIDTH / 2
    const east = x + PLATFORM_WIDTH / 2
    const isNew = isNewRow(row)
    group.add(
      box(
        west,
        east,
        -half,
        half,
        DECK_TOP,
        PLATFORM,
        isNew ? materials.concreteNew : materials.platform
      )
    )
    for (const edge of [west + 0.6, east - 0.6]) {
      if (row === 'O' && edge < x) continue
      const line = box(
        edge - 0.1,
        edge + 0.1,
        -half,
        half,
        PLATFORM,
        PLATFORM + 0.01,
        materials.safetyLine
      )
      line.castShadow = false
      group.add(line)
    }
  }

  // Track beds and rails.
  const rails = new InstanceBatch(unitBox, materials.rail)
  for (const { x, from, to } of tracks()) {
    const bed = box(
      x - 1.6,
      x + 1.6,
      from,
      to,
      DECK_TOP,
      RAIL - 0.17,
      materials.trackBed
    )
    bed.castShadow = false
    group.add(bed)
    for (const side of [-1, 1]) {
      const rx = x + (side * (TRACK_GAUGE + 0.07)) / 2
      rails.add(
        new THREE.Matrix4()
          .makeScale(0.07, 0.17, to - from)
          .setPosition(world(rx, (from + to) / 2, RAIL - 0.085))
      )
    }
  }
  group.add(rails.build(false))
}

const buildWindScreens = (group: THREE.Group) => {
  const lean = (WIND_SCREEN_LEAN_DEG * Math.PI) / 180
  const posts = new InstanceBatch(unitBox, materials.steelExisting)
  const postsNew = new InstanceBatch(unitBox, materials.steelNew)
  for (const [edge, outward, isNew] of [
    [DECK_WEST, -1, true],
    [EXISTING_DECK_EAST, 1, false]
  ] as const) {
    const top = PLATFORM + WIND_SCREEN_HEIGHT * Math.cos(lean)
    const topX = edge + outward * WIND_SCREEN_HEIGHT * Math.sin(lean)
    const positions: number[] = []
    const corners = [
      world(edge, ZONE_C_END, PLATFORM),
      world(edge, ZONE_B_END, PLATFORM),
      world(topX, ZONE_B_END, top),
      world(topX, ZONE_C_END, top)
    ]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = corners[i] as THREE.Vector3
      positions.push(v.x, v.y, v.z)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.computeVertexNormals()
    group.add(new THREE.Mesh(geometry, materials.screen))
    for (let s = ZONE_C_END; s <= ZONE_B_END; s += 4.25) {
      ;(isNew ? postsNew : posts).add(
        memberMatrix(world(edge, s, DECK_TOP), world(topX, s, top), 0.14, 0.22)
      )
    }
  }
  group.add(posts.build(), postsNew.build())
}

/** Overhead line: contact and messenger wires over every track. */
const buildWires = (group: THREE.Group) => {
  const points: number[] = []
  for (const { x, from, to } of tracks()) {
    for (const h of [5.5, 6.7]) {
      const a = world(x, from, RAIL + h)
      const b = world(x, to, RAIL + h)
      points.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  group.add(new THREE.LineSegments(geometry, materials.wire))
}

/**
 * The 1998 substructure: five rows of twin concrete arches under the track pairs, springing
 * from pier nodes; simple columns under the new deck and the approach viaducts.
 */
const buildSubstructure = (group: THREE.Group) => {
  const archRows = [0, 1, 2, 3, 4].map(
    (j) => ISLAND_Q_X - HALF_MODULE + j * MODULE
  )
  const nodeTop = GROUND + 3.4
  const pieces = new InstanceBatch(unitBox, materials.concrete)
  const piecesNew = new InstanceBatch(unitBox, materials.concreteNew)

  for (const x of archRows) {
    PIER_AXES.forEach((s, i) => {
      // Pier node: a squat block, with V struts up to the deck either side.
      pieces.add(
        new THREE.Matrix4()
          .makeScale(4.4, nodeTop - GROUND, 3.4)
          .setPosition(world(x, s, (GROUND + nodeTop) / 2))
      )
      for (const side of [-1, 1]) {
        pieces.add(
          memberMatrix(
            world(x, s, nodeTop - 0.5),
            world(x, s + side * 6.5, DECK_SOFFIT + 0.3),
            1.2,
            1.6
          )
        )
      }
      const next = PIER_AXES[i + 1]
      if (next === undefined) return
      // Twin shallow arches to the next node, leaning together under the deck.
      for (const twin of [-1.9, 1.9]) {
        const steps = 14
        for (let k = 0; k < steps; k++) {
          const t0 = k / steps
          const t1 = (k + 1) / steps
          const at = (t: number) =>
            world(
              x + twin * (1 - 0.35 * Math.sin(Math.PI * t)),
              s + (next - s) * t,
              nodeTop -
                0.4 +
                (DECK_SOFFIT - nodeTop) * Math.sin(Math.PI * t) ** 0.7
            )
          pieces.add(memberMatrix(at(t0), at(t1), 1.1, 1.5))
        }
      }
    })
  }

  // Columns under the new deck strip, two lines along the new islands.
  for (const row of ['O', 'P'] as const) {
    for (let s = ZONE_C_END + 10; s < ZONE_B_END - 5; s += 2 * MODULE) {
      piecesNew.add(
        new THREE.Matrix4()
          .makeScale(1.6, DECK_SOFFIT - GROUND, 1.6)
          .setPosition(world(rowX(row), s, (GROUND + DECK_SOFFIT) / 2))
      )
    }
  }

  // Approach viaducts: a cross-head on columns at each axis in zones B and C.
  for (const s of VIADUCT_AXES) {
    pieces.add(
      new THREE.Matrix4()
        .makeScale(EXISTING_DECK_EAST - DECK_WEST, 1.6, 2.4)
        .setPosition(
          world((EXISTING_DECK_EAST + DECK_WEST) / 2, s, DECK_SOFFIT - 0.2)
        )
    )
    for (let x = DECK_WEST + 5; x < EXISTING_DECK_EAST - 3; x += 17) {
      pieces.add(
        new THREE.Matrix4()
          .makeScale(1.8, DECK_SOFFIT - GROUND, 1.8)
          .setPosition(world(x, s, (GROUND + DECK_SOFFIT) / 2))
      )
    }
  }
  group.add(pieces.build(), piecesNew.build())
}

export const buildDeck = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'deck'
  buildTrackLevel(group)
  buildWindScreens(group)
  buildWires(group)
  buildSubstructure(group)
  return group
}
