// Existing canopies around the 1998 station: the bus terminal leaves to the west, the vault
// over the east entrance and the glass lenses on the east façade. Outlines from OpenStreetMap,
// levels from the drawings.

import * as THREE from 'three'
import context from '../data/context.json'
import {
  BUS_ROOF_CROWN,
  BUS_ROOF_EDGE,
  ENTRANCE_CROWN,
  ENTRANCE_SPRING,
  EXISTING_DECK_EAST,
  GROUND,
  LENS_BOTTOM,
  LENS_TOP
} from '../model/dimensions'
import { InstanceBatch, memberMatrix, unitBox, unitRod, world } from './frame'
import { materials } from './materials'

type Point = [number, number]

const toPoints = (ring: number[][]): Point[] =>
  ring.map(([x = 0, s = 0]) => [x, s])

const distanceToSegment = (
  [px, ps]: Point,
  [ax, as]: Point,
  [bx, bs]: Point
): number => {
  const dx = bx - ax
  const ds = bs - as
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (ps - as) * ds) / (dx * dx + ds * ds || 1))
  )
  return Math.hypot(px - ax - t * dx, ps - as - t * ds)
}

const distanceToRing = (p: Point, ring: Point[]): number =>
  ring.reduce(
    (best, a, i) =>
      Math.min(
        best,
        distanceToSegment(p, a, ring[(i + 1) % ring.length] as Point)
      ),
    Number.POSITIVE_INFINITY
  )

const inside = ([px, ps]: Point, ring: Point[]): boolean => {
  let result = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, si] = ring[i] as Point
    const [xj, sj] = ring[j] as Point
    if (si > ps !== sj > ps && px < ((xj - xi) * (ps - si)) / (sj - si) + xi)
      result = !result
  }
  return result
}

const meshFrom = (
  positions: number[],
  material: THREE.Material
): THREE.Mesh => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  mesh.renderOrder = 2
  return mesh
}

/** Half the width of a bus terminal leaf, from the OSM outline (9.3 m). */
const LEAF_HALF_WIDTH = 4.65
const GRID = 0.8

/**
 * Bus terminal: one glass surface over the OSM outline, arched across every leaf and along the
 * spine by its distance from the nearest edge, on columns down the middle of each leaf.
 */
const busTerminal = (group: THREE.Group, ring: Point[]) => {
  const xs = ring.map((p) => p[0])
  const ss = ring.map((p) => p[1])
  const x0 = Math.min(...xs)
  const s0 = Math.min(...ss)
  const nx = Math.ceil((Math.max(...xs) - x0) / GRID)
  const ns = Math.ceil((Math.max(...ss) - s0) / GRID)
  const heights = new Map<number, number>()
  const heightAt = (i: number, j: number) => {
    const key = i * (ns + 1) + j
    const known = heights.get(key)
    if (known !== undefined) return known
    const p: Point = [x0 + i * GRID, s0 + j * GRID]
    const d = inside(p, ring) ? distanceToRing(p, ring) : 0
    const t = Math.min(1, d / LEAF_HALF_WIDTH)
    const z =
      BUS_ROOF_EDGE +
      (BUS_ROOF_CROWN - BUS_ROOF_EDGE) * Math.sqrt(1 - (1 - t) ** 2)
    heights.set(key, z)
    return z
  }
  const positions: number[] = []
  const vertex = (i: number, j: number) => {
    const v = world(x0 + i * GRID, s0 + j * GRID, heightAt(i, j))
    positions.push(v.x, v.y, v.z)
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ns; j++) {
      if (!inside([x0 + (i + 0.5) * GRID, s0 + (j + 0.5) * GRID], ring))
        continue
      vertex(i, j)
      vertex(i + 1, j)
      vertex(i + 1, j + 1)
      vertex(i, j)
      vertex(i + 1, j + 1)
      vertex(i, j + 1)
    }
  }
  group.add(meshFrom(positions, materials.glassExisting))

  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Point
    steel.add(
      memberMatrix(
        world(a[0], a[1], BUS_ROOF_EDGE - 0.2),
        world(b[0], b[1], BUS_ROOF_EDGE - 0.2),
        0.35,
        0.5
      )
    )
  })
  // Columns where the roof is farthest from its edges, at least 12 m apart.
  const columns: Point[] = []
  for (let x = x0; x <= x0 + nx * GRID; x += 1) {
    for (let s = s0; s <= s0 + ns * GRID; s += 1) {
      const p: Point = [x, s]
      if (!inside(p, ring) || distanceToRing(p, ring) < LEAF_HALF_WIDTH - 0.7)
        continue
      if (columns.some((c) => Math.hypot(c[0] - x, c[1] - s) < 12)) continue
      columns.push(p)
    }
  }
  const rods = new InstanceBatch(unitRod, materials.steelExisting)
  for (const [x, s] of columns) {
    rods.add(
      memberMatrix(
        world(x, s, GROUND),
        world(x, s, BUS_ROOF_CROWN - 0.3),
        0.6,
        0.6
      )
    )
  }
  group.add(steel.build(), rods.build())
}

/** Where a vertical line at x crosses the ring: the lowest and highest s. */
const spanAt = (ring: Point[], x: number): [number, number] | null => {
  const hits: number[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Point
    if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) {
      hits.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]))
    }
  })
  return hits.length >= 2 ? [Math.min(...hits), Math.max(...hits)] : null
}

/** East entrance: a glass vault running out from the façade, lower as it narrows. */
const entrance = (group: THREE.Group, ring: Point[]) => {
  const tip = Math.max(...ring.map((p) => p[0]))
  const sections: { x: number; low: number; high: number }[] = []
  for (let x = EXISTING_DECK_EAST + 0.01; x < tip; x += 0.75) {
    const span = spanAt(ring, x)
    if (span) sections.push({ x, low: span[0], high: span[1] })
  }
  const widest = Math.max(...sections.map((c) => c.high - c.low))
  const across = 16
  const point = (c: (typeof sections)[number], k: number) => {
    const t = (2 * k) / across - 1
    const rise =
      (ENTRANCE_CROWN - ENTRANCE_SPRING) * Math.sqrt((c.high - c.low) / widest)
    return world(
      c.x,
      (c.low + c.high) / 2 + (t * (c.high - c.low)) / 2,
      ENTRANCE_SPRING + rise * Math.sqrt(1 - t * t)
    )
  }
  const positions: number[] = []
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1]
    const b = sections[i]
    if (!a || !b) continue
    for (let k = 0; k < across; k++) {
      for (const v of [
        point(a, k),
        point(b, k),
        point(b, k + 1),
        point(a, k),
        point(b, k + 1),
        point(a, k + 1)
      ]) {
        positions.push(v.x, v.y, v.z)
      }
    }
  }
  group.add(meshFrom(positions, materials.glassExisting))

  // Arched ribs every 3 m, edge beams, and posts down to the plaza.
  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  sections.forEach((c, i) => {
    if (i % 4 === 0) {
      for (let k = 0; k < across; k++) {
        steel.add(memberMatrix(point(c, k), point(c, k + 1), 0.18, 0.35))
      }
    }
    const next = sections[i + 1]
    if (!next) return
    for (const k of [0, across / 2, across]) {
      steel.add(memberMatrix(point(c, k), point(next, k), 0.25, 0.4))
    }
  })
  const rods = new InstanceBatch(unitRod, materials.steelExisting)
  sections.forEach((c, i) => {
    if (i % 10 !== 5) return
    for (const s of [c.low, c.high]) {
      rods.add(
        memberMatrix(
          world(c.x, s, GROUND),
          world(c.x, s, ENTRANCE_SPRING),
          0.4,
          0.4
        )
      )
    }
  })
  group.add(steel.build(), rods.build())
}

/** Glass lens on the east façade: an ellipsoid bulge with ribs fanning from its foot. */
const lens = (group: THREE.Group, ring: Point[]) => {
  const ss = ring.map((p) => p[1])
  const low = Math.min(...ss)
  const high = Math.max(...ss)
  const centre = (low + high) / 2
  const half = (high - low) / 2
  const bulge = Math.max(...ring.map((p) => p[0])) - EXISTING_DECK_EAST
  const mid = (LENS_TOP + LENS_BOTTOM) / 2
  const halfHeight = (LENS_TOP - LENS_BOTTOM) / 2
  /** Surface point for a position (s, z) inside the lens outline seen face-on. */
  const at = (s: number, z: number) => {
    const t = Math.max(-1, Math.min(1, (s - centre) / half))
    const width = Math.sqrt(1 - t * t)
    const q =
      width > 0
        ? Math.max(-1, Math.min(1, (z - mid) / (halfHeight * width)))
        : 0
    return world(
      EXISTING_DECK_EAST + bulge * width * Math.sqrt(1 - q * q),
      s,
      z
    )
  }
  const positions: number[] = []
  const nt = 32
  const nq = 12
  const grid = (i: number, j: number) => {
    const t = (2 * i) / nt - 1
    const q = (2 * j) / nq - 1
    return at(centre + t * half, mid + q * halfHeight * Math.sqrt(1 - t * t))
  }
  for (let i = 0; i < nt; i++) {
    for (let j = 0; j < nq; j++) {
      for (const v of [
        grid(i, j),
        grid(i + 1, j),
        grid(i + 1, j + 1),
        grid(i, j),
        grid(i + 1, j + 1),
        grid(i, j + 1)
      ]) {
        positions.push(v.x, v.y, v.z)
      }
    }
  }
  group.add(meshFrom(positions, materials.glassExisting))

  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  for (let k = 1; k < 12; k++) {
    const phi = (Math.PI * k) / 12
    const rim: Point = [
      centre + half * Math.cos(phi),
      mid + halfHeight * Math.sin(phi)
    ]
    const steps = 10
    for (let n = 0; n < steps; n++) {
      const u0 = n / steps
      const u1 = (n + 1) / steps
      const p0 = at(
        centre + (rim[0] - centre) * u0,
        LENS_BOTTOM + (rim[1] - LENS_BOTTOM) * u0
      )
      const p1 = at(
        centre + (rim[0] - centre) * u1,
        LENS_BOTTOM + (rim[1] - LENS_BOTTOM) * u1
      )
      steel.add(memberMatrix(p0, p1, 0.12, 0.2))
    }
  }
  group.add(steel.build())
}

export const buildCanopies = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'canopies'
  const roofs = context.stationRoofs
  busTerminal(group, toPoints(roofs.busTerminal))
  entrance(group, toPoints(roofs.entrance))
  for (const ring of roofs.eastLenses) lens(group, toPoints(ring))
  return group
}
