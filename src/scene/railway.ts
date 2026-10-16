// The line beyond the station grid: OpenStreetMap rail alignments and the ladders that take the
// new tracks onto them, with ballast, rails and, past the end of the deck, an embankment down to
// the ground.

import * as THREE from 'three'
import context from '../data/context.json'
import {
  GROUND,
  LADDER_START,
  RAIL,
  TRACK_GAUGE,
  ZONE_B_END,
  ZONE_C_END
} from '../model/dimensions'
import { DIORAMA } from '../model/diorama'
import { ladder } from '../model/ladder'
import { tracks } from './deck'
import { InstanceBatch, memberMatrix, unitBox, world } from './frame'
import { materials } from './materials'

const BALLAST_HALF_WIDTH = 1.7
/** Embankment side slope: 1.5 horizontal to 1 vertical, a common earthworks slope. */
const SLOPE = 1.5
const BALLAST_TOP = RAIL - 0.17
const EMBANKMENT_TOP = RAIL - 0.5

const onDeck = (s: number) => s > ZONE_C_END && s < ZONE_B_END
const FOOT = BALLAST_HALF_WIDTH + SLOPE * (EMBANKMENT_TOP - GROUND)

type Point = [number, number]
const EDGES: [axis: 0 | 1, value: number][] = [
  [0, DIORAMA.west],
  [0, DIORAMA.east],
  [1, DIORAMA.south],
  [1, DIORAMA.north]
]

/**
 * Closes the embankment where a line leaves the diorama: its section, cut along the edge of the
 * square, from the end point of the line and the point before it.
 */
const cutFace = (end: Point, before: Point, out: number[]) => {
  const edge = EDGES.find(([axis, value]) => Math.abs(end[axis] - value) < 0.2)
  if (!edge || onDeck(end[1])) return
  const [axis, value] = edge
  const length = Math.hypot(end[0] - before[0], end[1] - before[1])
  if (length === 0) return
  const d: Point = [
    (end[0] - before[0]) / length,
    (end[1] - before[1]) / length
  ]
  const n: Point = [-d[1], d[0]]
  // A point beside the track, carried along the track to the cut.
  const onCut = (offset: number, z: number) => {
    const p: Point = [end[0] + n[0] * offset, end[1] + n[1] * offset]
    const t = Math.abs(d[axis]) > 1e-6 ? (value - p[axis]) / d[axis] : 0
    return world(p[0] + d[0] * t, p[1] + d[1] * t, z)
  }
  const w = BALLAST_HALF_WIDTH
  const face = [
    onCut(-FOOT, GROUND),
    onCut(-w, EMBANKMENT_TOP),
    onCut(w, EMBANKMENT_TOP),
    onCut(FOOT, GROUND)
  ]
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const v = face[k] as THREE.Vector3
    out.push(v.x, v.y, v.z)
  }
}

/** Where a line crosses s, or null if it does not. */
const xAt = (line: Point[], s: number): number | null => {
  for (let i = 1; i < line.length; i++) {
    const [ax, as] = line[i - 1] ?? [0, 0]
    const [bx, bs] = line[i] ?? [0, 0]
    if (as !== bs && (as - s) * (bs - s) <= 0)
      return ax + ((bx - ax) * (s - as)) / (bs - as)
  }
  return null
}

/**
 * Both ladders: the new tracks, farthest first, onto the westernmost OSM track. That track drifts
 * a few centimetres along the ladder, so each ladder is laid once to find where it ends and again
 * onto where the track runs there.
 */
const connections = (lines: Point[][]): Point[][] => {
  const westmost = (s: number) =>
    Math.min(
      ...lines.flatMap((line) => {
        const x = xAt(line, s)
        return x === null ? [] : [x]
      })
    )
  const fresh = tracks()
    .filter((t) => t.isNew)
    .map((t) => t.x)
    .sort((a, b) => a - b)
  return ([1, -1] as const).flatMap((dir) => {
    const first = ladder(fresh, westmost(dir * LADDER_START), LADDER_START, dir)
    const end = first[0]?.at(-1)
    return end ? ladder(fresh, westmost(end[1]), LADDER_START, dir) : first
  })
}

export const buildRailway = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'railway'
  const ballast: number[] = []
  const earth: number[] = []
  const rails = new InstanceBatch(unitBox, materials.rail)
  const quad = (
    target: number[],
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3
  ) => {
    for (const v of [a, b, c, a, c, d]) target.push(v.x, v.y, v.z)
  }

  const cuts: number[] = []
  const osm = context.rails.map((line) =>
    line.map(([x = 0, s = 0]): Point => [x, s])
  )
  ;[...osm, ...connections(osm)].forEach((points, index) => {
    const [first, second] = points
    const [last, beforeLast] = [
      points[points.length - 1],
      points[points.length - 2]
    ]
    if (first && second) cutFace(first, second, cuts)
    if (last && beforeLast) cutFace(last, beforeLast, cuts)
    // A hair of height per line keeps overlapping ballast at junctions from flickering.
    const lift = (index % 7) * 0.003
    for (let i = 1; i < points.length; i++) {
      const [ax, as] = points[i - 1] ?? [0, 0]
      const [bx, bs] = points[i] ?? [0, 0]
      const length = Math.hypot(bx - ax, bs - as)
      if (length === 0) continue
      // Unit normal to the segment in plan, pointing left of its direction.
      const nx = -(bs - as) / length
      const ns = (bx - ax) / length
      const at = (x: number, s: number, offset: number, z: number) =>
        world(x + nx * offset, s + ns * offset, z)
      const w = BALLAST_HALF_WIDTH
      quad(
        ballast,
        at(ax, as, -w, BALLAST_TOP + lift),
        at(bx, bs, -w, BALLAST_TOP + lift),
        at(bx, bs, w, BALLAST_TOP + lift),
        at(ax, as, w, BALLAST_TOP + lift)
      )
      for (const side of [-1, 1]) {
        const offset = (side * (TRACK_GAUGE + 0.07)) / 2
        rails.add(
          memberMatrix(
            at(ax, as, offset, RAIL - 0.085),
            at(bx, bs, offset, RAIL - 0.085),
            0.07,
            0.17
          )
        )
      }
      // Off the deck the track sits on an embankment: one slope on each side.
      if (!onDeck(as) || !onDeck(bs)) {
        for (const side of [-1, 1]) {
          quad(
            earth,
            at(ax, as, side * w, EMBANKMENT_TOP),
            at(ax, as, side * FOOT, GROUND),
            at(bx, bs, side * FOOT, GROUND),
            at(bx, bs, side * w, EMBANKMENT_TOP)
          )
        }
      }
    }
  })

  for (const [positions, material] of [
    [ballast, materials.trackBed],
    [earth, materials.embankment],
    [cuts, materials.embankmentCut]
  ] as const) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  group.add(rails.build(false))
  return group
}
