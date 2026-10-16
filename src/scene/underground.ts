// Everything under the street that serves the trains, buses and Metro: the Metro station and its
// Red Line tunnels, the galleries of floor -2, and the stairs and escalators between them.

import * as THREE from 'three'
import context from '../data/context.json'
import { GROUND } from '../model/dimensions'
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
} from '../model/underground'
import { boreOpenings, type Opening } from './earth'
import { InstanceBatch, memberMatrix, unitBox, world } from './frame'
import { straightRoute, Train } from './life'

type Point = [number, number]
const toPoints = (ring: number[][]): Point[] =>
  ring.map(([x = 0, s = 0]) => [x, s])

/** Centre lines of the two Red Line bores, each running outward from the station box. */
export const tunnelLines: Point[][] = [
  toPoints(context.metroTunnels.south),
  toPoints(context.metroTunnels.north)
]

export type Cut = { axis: 'across' | 'along'; at: number }

/**
 * The openings a cut leaves in the earth: every room it passes through and the tunnel bores. Face coordinate u is x for a cut across, s for a cut along.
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

const floorMaterials: THREE.Material[] = []
// Public spaces below ground are lit, so their floors glow a little against the earth.
const floorMaterial = (color: string) => {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.9,
    side: THREE.DoubleSide,
    emissive: color,
    emissiveIntensity: 0.35
  })
  floorMaterials.push(material)
  return material
}
const wallMaterial = new THREE.MeshStandardMaterial({
  color: '#c9c4ba',
  roughness: 0.9,
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
  side: THREE.DoubleSide
})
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

/** A box between plan and level ranges, as a matrix for the unit box. */
const boxMatrix = (
  x: [number, number],
  s: [number, number],
  z: [number, number]
) =>
  new THREE.Matrix4()
    .makeScale(x[1] - x[0], z[1] - z[0], s[1] - s[0])
    .setPosition(world((x[0] + x[1]) / 2, (s[0] + s[1]) / 2, (z[0] + z[1]) / 2))

const rooms = (group: THREE.Group) => {
  const floors = new Map<RoomUse, InstanceBatch>()
  const walls = new InstanceBatch(unitBox, wallMaterial)
  for (const room of ROOMS) {
    const batch =
      floors.get(room.use) ??
      new InstanceBatch(unitBox, floorMaterial(FLOOR_COLORS[room.use]))
    floors.set(room.use, batch)
    batch.add(boxMatrix(room.x, room.s, [room.z[0] - SLAB, room.z[0]]))
    const [x0, x1] = room.x
    const [s0, s1] = room.s
    for (const [x, s] of [
      [[x0, x0 + WALL], room.s],
      [[x1 - WALL, x1], room.s],
      [room.x, [s0, s0 + WALL]],
      [room.x, [s1 - WALL, s1]]
    ] as [[number, number], [number, number]][]) {
      walls.add(boxMatrix(x, s, room.z))
    }
  }
  for (const batch of floors.values()) group.add(batch.build())
  group.add(walls.build(false))
}

/** Metro platforms (OSM outlines), the track bed between them and the rails. */
const metro = (group: THREE.Group) => {
  for (const ring of context.metroPlatforms) {
    const shape = new THREE.Shape(
      ring.map(([x = 0, s = 0]) => new THREE.Vector2(x, s))
    )
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: LEVEL_MINUS_4 - METRO_BASE,
      bevelEnabled: false
    })
    geometry.rotateX(-Math.PI / 2)
    geometry.translate(0, METRO_BASE, 0)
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

  // A six-car Metro train standing at the southbound platform.
  const train = new Train(
    6,
    17.3,
    { body: '#f2f2ef', band: '#25303a', stripe: '#c8433a' },
    METRO_RAIL
  )
  train.place(straightRoute(METRO_TRACKS_X[1]), 1000 - 52)
  group.add(train.group)
}

/** Elliptical bores along the tunnel centre lines. */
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
      // Horizontal unit normal to the line in plan.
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
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    group.add(new THREE.Mesh(geometry, tunnelMaterial))
  }
}

/** Stairs and escalators between floors, drawn as inclined slabs. */
const stairs = (group: THREE.Group) => {
  const batch = new InstanceBatch(unitBox, floorMaterial(FLOOR_COLORS.stairs))
  const flight = (
    a: [number, number, number],
    b: [number, number, number],
    width: number
  ) => batch.add(memberMatrix(world(...a), world(...b), width, 0.3))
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
  // Escalator banks in the east and west shafts: ticket hall to gallery, gallery to street.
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
  group.add(batch.build())
}

/** The underground, and the materials of its floors, platforms and stairs. */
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
