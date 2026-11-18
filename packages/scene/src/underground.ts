import context from '@nova-oriente/context/context.json'
import { GROUND } from '@nova-oriente/model/dimensions'
import type { PlanPoint } from '@nova-oriente/model/layout'
import {
  BUS_BAY_STAIRS_X,
  LEVEL_MINUS_2,
  LEVEL_MINUS_3,
  LEVEL_MINUS_4,
  METRO_BASE,
  METRO_GAUGE,
  METRO_RAIL,
  METRO_TRACKS_X,
  ROOMS,
  type RoomUse,
  TUNNEL_CENTRE,
  TUNNEL_HEIGHT,
  TUNNEL_START_NORTH,
  TUNNEL_START_SOUTH,
  TUNNEL_WIDTH
} from '@nova-oriente/model/underground'
import * as THREE from 'three'
import { boreOpenings, type Opening } from './earth'
import {
  boxMatrix,
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  shapeFrom,
  toPlan,
  toPoints,
  unitBox,
  world
} from './frame'
import { straightRoute, Train } from './life'
import { materials } from './materials'
import { shade } from './shading'

const tunnelLines: PlanPoint[][] = [
  toPoints(context.metroTunnels.south),
  toPoints(context.metroTunnels.north)
]

export type Cut = { axis: 'across' | 'along'; at: number }

/**
 * Face coordinate u is x for a cut across, s for a cut along.
 */
export const openingsAt = (cut: Cut): Opening[] => {
  const rooms = ROOMS.flatMap((room): Opening[] => {
    const [along, across] =
      cut.axis === 'across' ? [room.s, room.x] : [room.x, room.s]
    return along[0] < cut.at && cut.at < along[1]
      ? [{ u: across, z: room.z }]
      : []
  })
  const bores = tunnelLines.flatMap((line) =>
    line.flatMap((a, i): Opening[] => {
      const b = line[i + 1]
      if (!b) return []
      if (cut.axis === 'across') {
        if ((a[1] - cut.at) * (b[1] - cut.at) > 0 || a[1] === b[1]) return []
        const x = a[0] + ((b[0] - a[0]) * (cut.at - a[1])) / (b[1] - a[1])
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        const obliqueness = Math.abs(b[1] - a[1]) / length
        return boreOpenings(
          x,
          TUNNEL_CENTRE,
          TUNNEL_WIDTH,
          TUNNEL_HEIGHT,
          obliqueness
        )
      }
      // Cut along the tunnel: a strip as tall as the bore is at this distance from its axis.
      const d = Math.abs((a[0] + b[0]) / 2 - cut.at)
      if (d >= TUNNEL_WIDTH / 2) return []
      const half =
        (TUNNEL_HEIGHT / 2) * Math.sqrt(1 - (d / (TUNNEL_WIDTH / 2)) ** 2)
      return [
        {
          u: [Math.min(a[1], b[1]), Math.max(a[1], b[1])],
          z: [TUNNEL_CENTRE - half, TUNNEL_CENTRE + half]
        }
      ]
    })
  )
  return [...rooms, ...bores]
}

const FLOOR_COLORS: Record<RoomUse, string> = {
  metro: '#d8c6c0',
  concourse: '#e7ddd2',
  gallery: '#ebe5d8',
  technical: '#cdc8be',
  stairs: '#d4cdbf'
}
const SLAB = 0.35
const WALL = 0.4

const interiorFinish = (color: string) =>
  shade(
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      side: THREE.DoubleSide
    }),
    { grain: { size: 1.2, amount: 0.15 }, interior: true }
  )

const floorMaterials: THREE.Material[] = []
const floorMaterial = (color: string) => {
  const material = interiorFinish(color)
  floorMaterials.push(material)
  return material
}
const wallMaterial = interiorFinish('#c7b59f')
wallMaterial.transparent = true
wallMaterial.opacity = 0.62
wallMaterial.depthWrite = false
const tunnelMaterial = new THREE.MeshStandardMaterial({
  color: '#c8433a',
  roughness: 0.6,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  side: THREE.DoubleSide
})
const platformMaterial = floorMaterial('#e8e2d6')
const redLineMaterial = new THREE.MeshStandardMaterial({
  color: '#c8433a',
  roughness: 0.6
})
const trackBedMaterial = floorMaterial('#4d4a46')
const railMaterial = new THREE.MeshStandardMaterial({
  color: '#9aa0a6',
  roughness: 0.3,
  metalness: 0.85
})

const rooms = (group: THREE.Group) => {
  const floors = new Map<RoomUse, InstanceBatch>()
  const walls = new InstanceBatch(unitBox, wallMaterial)
  const lights = new InstanceBatch(unitBox, materials.luminaire)
  for (const room of ROOMS) {
    const batch =
      floors.get(room.use) ??
      new InstanceBatch(unitBox, floorMaterial(FLOOR_COLORS[room.use]))
    floors.set(room.use, batch)
    batch.add(boxMatrix(room.x, room.s, [room.z[0] - SLAB, room.z[0]]))
    const [x0, x1] = room.x
    const [s0, s1] = room.s
    const wallSpans: [x: [number, number], s: [number, number]][] = [
      [[x0, x0 + WALL], room.s],
      [[x1 - WALL, x1], room.s],
      [room.x, [s0, s0 + WALL]],
      [room.x, [s1 - WALL, s1]]
    ]
    for (const [x, s] of wallSpans) walls.add(boxMatrix(x, s, room.z))
    if (
      room.use === 'concourse' ||
      room.use === 'metro' ||
      room.use === 'gallery'
    ) {
      const ceiling = room.z[1] - SLAB
      for (let x = Math.ceil((x0 + 1) / 6) * 6; x < x1 - 1; x += 6) {
        for (let s = Math.ceil((s0 + 2) / 6) * 6; s < s1 - 2; s += 6) {
          lights.add(
            boxMatrix(
              [x - 0.12, x + 0.12],
              [s - 1.4, s + 1.4],
              [ceiling - 0.11, ceiling - 0.04]
            )
          )
        }
      }
    }
  }
  for (const batch of floors.values()) group.add(batch.build())
  group.add(walls.build(false), lights.build(false))
}

/** Platform outlines from OSM. */
const metro = (group: THREE.Group) => {
  for (const ring of context.metroPlatforms) {
    const geometry = toPlan(
      new THREE.ExtrudeGeometry(shapeFrom(ring), {
        depth: LEVEL_MINUS_4 - METRO_BASE,
        bevelEnabled: false
      }),
      METRO_BASE
    )
    const platform = new THREE.Mesh(geometry, platformMaterial)
    platform.receiveShadow = true
    group.add(platform)
  }
  // The red edge strips of the Linha Vermelha along both platform edges.
  const [west, east] = [-48.1, -42.1]
  const edges = new InstanceBatch(unitBox, redLineMaterial)
  for (const x of [west - 0.3, east + 0.3]) {
    edges.add(
      boxMatrix(
        [x - 0.15, x + 0.15],
        [-52, 52],
        [LEVEL_MINUS_4, LEVEL_MINUS_4 + 0.02]
      )
    )
  }
  group.add(edges.build(false))

  const bed = new InstanceBatch(unitBox, trackBedMaterial)
  bed.add(
    boxMatrix(
      [west, east],
      [TUNNEL_START_SOUTH, TUNNEL_START_NORTH],
      [METRO_BASE, METRO_RAIL - 0.17]
    )
  )
  group.add(bed.build(false))
  const rails = new InstanceBatch(unitBox, railMaterial)
  for (const x of METRO_TRACKS_X) {
    for (const side of [-1, 1]) {
      const rx = x + (side * (METRO_GAUGE + 0.07)) / 2
      rails.add(
        boxMatrix(
          [rx - 0.035, rx + 0.035],
          [TUNNEL_START_SOUTH, TUNNEL_START_NORTH],
          [METRO_RAIL - 0.17, METRO_RAIL]
        )
      )
    }
  }
  group.add(rails.build(false))

  const train = new Train(
    6,
    17.3,
    { body: '#f2f2ef', band: '#25303a', stripe: '#c8433a' },
    () => METRO_RAIL
  )
  train.place(straightRoute(METRO_TRACKS_X[1]), 1000 - 52)
  group.add(train.group)
}

const tunnels = (group: THREE.Group) => {
  const segments = 20
  for (const line of tunnelLines) {
    const positions: number[] = []
    const index: number[] = []
    line.forEach((p, i) => {
      const next = line[i + 1] ?? p
      const prev = line[i - 1] ?? p
      const dx = next[0] - prev[0]
      const ds = next[1] - prev[1]
      const length = Math.hypot(dx, ds) || 1
      const nx = -ds / length
      const ns = dx / length
      for (let k = 0; k < segments; k++) {
        const t = (k / segments) * Math.PI * 2
        const across = (TUNNEL_WIDTH / 2) * Math.cos(t)
        const up = (TUNNEL_HEIGHT / 2) * Math.sin(t)
        const v = world(
          p[0] + nx * across,
          p[1] + ns * across,
          TUNNEL_CENTRE + up
        )
        positions.push(v.x, v.y, v.z)
        if (i > 0) {
          const a = (i - 1) * segments + k
          const b = (i - 1) * segments + ((k + 1) % segments)
          index.push(a, b, a + segments, b, b + segments, a + segments)
        }
      }
    })
    group.add(new THREE.Mesh(geometryFrom(positions, index), tunnelMaterial))
  }
}

const stairs = (group: THREE.Group) => {
  const batch = new InstanceBatch(unitBox, floorMaterial(FLOOR_COLORS.stairs))
  const rails = new InstanceBatch(unitBox, materials.steelExisting)
  const flight = (
    a: [number, number, number],
    b: [number, number, number],
    width: number
  ) => {
    const start = world(...a)
    const end = world(...b)
    const steps = Math.ceil((end.y - start.y) / 0.175)
    const rise = (end.y - start.y) / steps
    for (let i = 0; i < steps; i++) {
      const p = start.clone().lerp(end, i / steps)
      const q = start.clone().lerp(end, (i + 1) / steps)
      p.y = q.y = q.y - rise / 2
      batch.add(memberMatrix(p, q, width, rise + 0.04))
    }
    const lateral = new THREE.Vector3(
      end.z - start.z,
      0,
      start.x - end.x
    ).normalize()
    for (const side of [-1, 1]) {
      const offset = lateral.clone().multiplyScalar(side * (width / 2 - 0.08))
      const low = start.clone().add(offset)
      const high = end.clone().add(offset)
      for (let i = 0; i <= steps; i += 4) {
        const foot = low.clone().lerp(high, i / steps)
        rails.add(
          memberMatrix(foot, foot.clone().setY(foot.y + 0.95), 0.05, 0.05)
        )
      }
      low.y += 0.95
      high.y += 0.95
      rails.add(memberMatrix(low, high, 0.08, 0.08))
    }
  }
  // From the bus gallery up to each bus bay, both sides of the gallery (OSM steps).
  for (const x of BUS_BAY_STAIRS_X) {
    for (const side of [-1, 1]) {
      flight([x, side * 7.5, LEVEL_MINUS_2], [x, side * 20, GROUND], 2.6)
    }
  }
  // From the Metro platforms up to the ticket hall, at both ends of each platform (OSM).
  for (const x of [-57, -33.8]) {
    for (const side of [-1, 1]) {
      flight([x, side * 39, LEVEL_MINUS_4], [x, side * 28, LEVEL_MINUS_3], 4)
    }
  }
  // The D series of Anexo 9.1 C draws the escalator runs, but the model does not trace them yet.
  // Here they fill the shaft openings on the plan.
  for (const [dir, start] of [
    [1, -27],
    [-1, -63.5]
  ] as const) {
    flight([start, 0, LEVEL_MINUS_3], [start + dir * 10, 0, LEVEL_MINUS_2], 7)
    flight(
      [start + dir * 12.5, 0, LEVEL_MINUS_2],
      [start + dir * 24, 0, GROUND],
      5
    )
  }
  group.add(batch.build(), rails.build(false))
}

/** Also gives the floor materials, so the view from below can fade them. */
export const buildUnderground = (): {
  underground: THREE.Group
  floors: THREE.Material[]
} => {
  const group = new THREE.Group()
  group.name = 'underground'
  rooms(group)
  metro(group)
  tunnels(group)
  stairs(group)
  return { underground: group, floors: floorMaterials }
}
