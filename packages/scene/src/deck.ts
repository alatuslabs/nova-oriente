import {
  APPROACH_SOFFIT,
  DECK_SOFFIT,
  EAST_BAY,
  EAST_SCREEN_PANELS,
  EAST_SCREEN_PITCH,
  EXISTING_DECK_EAST,
  EXISTING_DECK_HALF_LENGTH,
  EXISTING_DECK_WEST,
  EXISTING_PLATFORM_LENGTH,
  EXISTING_PLATFORM_NOSE,
  GROUND,
  HALF_MODULE,
  ISLAND_Q_X,
  MODULE,
  NEW_PLATFORM_LENGTH,
  NEW_PLATFORM_NOSE,
  NEW_ROWS,
  PIER_AXES,
  PLATFORM,
  PLATFORM_WIDTH,
  RAIL,
  ROWS,
  type RowName,
  TRACK_GAUGE,
  TRACK_JOIN,
  VIADUCT_AXES,
  WIND_SCREEN_HEIGHT,
  WIND_SCREEN_LEAN_DEG,
  ZONE_B_END,
  ZONE_C_END
} from '@nova-oriente/model/dimensions'
import {
  DECK_WEST,
  isNewRow,
  railLevel,
  railStops,
  rowX,
  tracks
} from '@nova-oriente/model/layout'
import { segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import {
  boxMatrix,
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  shapeFrom,
  toPlan,
  unitBox,
  world
} from './frame'
import { materials } from './materials'
import { terrainAt } from './terrain'

const DECK_TOP = RAIL - 0.55
const RAIL_HEIGHT = 0.17
// Thick enough under the highest rail on the deck. Where the rails run lower, the bed reaches
// into the deck.
const BED_DEPTH = 0.6
const RAIL_STOPS = railStops(-TRACK_JOIN, TRACK_JOIN)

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

const platformLength = (row: RowName) =>
  isNewRow(row) ? NEW_PLATFORM_LENGTH : EXISTING_PLATFORM_LENGTH
const platformNose = (row: RowName) =>
  isNewRow(row) ? NEW_PLATFORM_NOSE : EXISTING_PLATFORM_NOSE

const NOSE_STEPS = 8

/**
 * Plan outline of a platform between `west` and `east`, `half` its length from the middle to
 * each tip. Each nose is two circular arcs, tangent to the long sides, that meet at the tip on
 * the centre line.
 */
const platformOutline = (
  west: number,
  east: number,
  half: number,
  nose: number
): number[][] => {
  const centre = (west + east) / 2
  const w = (east - west) / 2
  const r = (w * w + nose * nose) / (2 * w)
  const sweep = Math.asin(nose / r)
  const body = half - nose
  const arc = (side: 1 | -1, dir: 1 | -1, from: number, to: number) =>
    Array.from({ length: NOSE_STEPS + 1 }, (_, k) => {
      const t = from + ((to - from) * k) / NOSE_STEPS
      return [
        centre + side * (w - r + r * Math.cos(t)),
        dir * (body + r * Math.sin(t))
      ]
    })
  return [
    ...arc(1, 1, 0, sweep),
    ...arc(-1, 1, sweep, 0).slice(1),
    ...arc(-1, -1, 0, sweep),
    ...arc(1, -1, sweep, 0).slice(1)
  ]
}

const buildTrackLevel = (group: THREE.Group) => {
  const edge = EXISTING_DECK_EAST - EAST_BAY.roofSetback
  group.add(
    box(
      EXISTING_DECK_WEST,
      edge,
      -EXISTING_DECK_HALF_LENGTH,
      EXISTING_DECK_HALF_LENGTH,
      DECK_SOFFIT,
      DECK_TOP,
      materials.concrete
    ),
    box(
      edge,
      EXISTING_DECK_EAST,
      -EXISTING_DECK_HALF_LENGTH,
      EXISTING_DECK_HALF_LENGTH,
      EAST_BAY.edgeSoffit,
      DECK_TOP,
      materials.concrete
    ),
    box(
      EXISTING_DECK_WEST,
      EXISTING_DECK_EAST,
      ZONE_C_END,
      -EXISTING_DECK_HALF_LENGTH,
      APPROACH_SOFFIT,
      DECK_TOP,
      materials.concrete
    ),
    box(
      EXISTING_DECK_WEST,
      EXISTING_DECK_EAST,
      EXISTING_DECK_HALF_LENGTH,
      ZONE_B_END,
      APPROACH_SOFFIT,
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

  for (const row of ROWS) {
    const x = rowX(row)
    const half = platformLength(row) / 2
    const body = half - platformNose(row)
    const west = x - PLATFORM_WIDTH / 2
    const east = x + PLATFORM_WIDTH / 2
    const platform = new THREE.Mesh(
      toPlan(
        new THREE.ExtrudeGeometry(
          shapeFrom(platformOutline(west, east, half, platformNose(row))),
          { depth: PLATFORM - DECK_TOP, bevelEnabled: false }
        ),
        DECK_TOP
      ),
      isNewRow(row) ? materials.platformNew : materials.platform
    )
    platform.castShadow = true
    platform.receiveShadow = true
    group.add(platform)
    for (const edge of [west + 0.6, east - 0.6]) {
      if (row === 'O' && edge < x) continue
      const line = box(
        edge - 0.1,
        edge + 0.1,
        -body,
        body,
        PLATFORM,
        PLATFORM + 0.01,
        materials.safetyLine
      )
      line.castShadow = false
      group.add(line)
    }
  }

  const rails = new InstanceBatch(unitBox, materials.rail)
  const beds = new InstanceBatch(unitBox, materials.trackBed)
  for (const { x } of tracks()) {
    for (const [s0, s1] of segments(RAIL_STOPS)) {
      const [z0, z1] = [railLevel(s0), railLevel(s1)]
      beds.add(
        memberMatrix(
          world(x, s0, z0 - RAIL_HEIGHT - BED_DEPTH / 2),
          world(x, s1, z1 - RAIL_HEIGHT - BED_DEPTH / 2),
          3.2,
          BED_DEPTH
        )
      )
      for (const side of [-1, 1]) {
        const rx = x + (side * (TRACK_GAUGE + 0.07)) / 2
        rails.add(
          memberMatrix(
            world(rx, s0, z0 - RAIL_HEIGHT / 2),
            world(rx, s1, z1 - RAIL_HEIGHT / 2),
            0.07,
            RAIL_HEIGHT
          )
        )
      }
    }
  }
  group.add(beds.build(false), rails.build(false))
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
    quad(
      positions,
      world(edge, ZONE_C_END, PLATFORM),
      world(edge, ZONE_B_END, PLATFORM),
      world(topX, ZONE_B_END, top),
      world(topX, ZONE_C_END, top)
    )
    const screen = new THREE.Mesh(geometryFrom(positions), materials.screen)
    screen.renderOrder = 3
    group.add(screen)
    const batch = isNew ? postsNew : posts
    for (
      let s = ZONE_C_END;
      s <= ZONE_B_END;
      s += isNew ? 4.25 : EAST_SCREEN_PITCH
    ) {
      batch.add(
        memberMatrix(world(edge, s, DECK_TOP), world(topX, s, top), 0.14, 0.22)
      )
    }
    if (!isNew) {
      for (let i = 0; i <= EAST_SCREEN_PANELS; i++) {
        const t = i / EAST_SCREEN_PANELS
        const x = THREE.MathUtils.lerp(edge, topX, t)
        const z = THREE.MathUtils.lerp(PLATFORM, top, t)
        batch.add(
          memberMatrix(
            world(x, ZONE_C_END, z),
            world(x, ZONE_B_END, z),
            0.07,
            0.07
          )
        )
      }
    }
  }
  group.add(posts.build(), postsNew.build())
}

const buildWires = (group: THREE.Group) => {
  const points: number[] = []
  for (const { x } of tracks()) {
    for (const [s0, s1] of segments(RAIL_STOPS)) {
      for (const h of [5.5, 6.7]) {
        const a = world(x, s0, railLevel(s0) + h)
        const b = world(x, s1, railLevel(s1) + h)
        points.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  group.add(new THREE.LineSegments(geometry, materials.wire))
}

/**
 * The east elevation shows five rows of twin arches between pier nodes under the 1998 deck. The
 * E series of Anexo 9.1 C and sheets C280–C286 show the structure under the new strip and the
 * viaducts. The model does not trace them yet, so those parts get plain columns.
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
      pieces.add(
        boxMatrix([x - 2.2, x + 2.2], [s - 1.7, s + 1.7], [GROUND, nodeTop])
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

  for (const row of NEW_ROWS) {
    const x = rowX(row)
    for (let s = ZONE_C_END + 10; s < ZONE_B_END - 5; s += 2 * MODULE) {
      // Where the deck stands on the ground, it needs no column.
      if (terrainAt(x, s) >= DECK_SOFFIT) continue
      piecesNew.add(
        boxMatrix(
          [x - 0.8, x + 0.8],
          [s - 0.8, s + 0.8],
          [terrainAt(x, s), DECK_SOFFIT]
        )
      )
    }
  }

  for (const s of VIADUCT_AXES) {
    pieces.add(
      boxMatrix(
        [DECK_WEST, EXISTING_DECK_EAST],
        [s - 1.2, s + 1.2],
        [DECK_SOFFIT - 1, APPROACH_SOFFIT]
      )
    )
    for (let x = DECK_WEST + 5; x < EXISTING_DECK_EAST - 3; x += 17) {
      if (terrainAt(x, s) >= DECK_SOFFIT) continue
      pieces.add(
        boxMatrix(
          [x - 0.9, x + 0.9],
          [s - 0.9, s + 0.9],
          [terrainAt(x, s), DECK_SOFFIT]
        )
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
