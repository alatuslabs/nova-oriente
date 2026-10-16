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
import type { PlanPoint } from '../model/layout'
import { tracks } from './deck'
import {
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  toPoints,
  unitBox,
  world
} from './frame'
import { materials } from './materials'

const BALLAST_HALF_WIDTH = 1.7
/** Embankment side slope: 1.5 horizontal to 1 vertical, a common earthworks slope. */
const SLOPE = 1.5
const BALLAST_TOP = RAIL - 0.17
const EMBANKMENT_TOP = RAIL - 0.5

const onDeck = (s: number) => s > ZONE_C_END && s < ZONE_B_END
const FOOT = BALLAST_HALF_WIDTH + SLOPE * (EMBANKMENT_TOP - GROUND)

const EDGES: [axis: 0 | 1, value: number][] = [
  [0, DIORAMA.west],
  [0, DIORAMA.east],
  [1, DIORAMA.south],
  [1, DIORAMA.north]
]

/**
 * Without a cut face, an embankment would show open where a line leaves the square.
 */
const cutFace = (end: PlanPoint, before: PlanPoint, out: number[]) => {
  const edge = EDGES.find(([axis, value]) => Math.abs(end[axis] - value) < 0.2)
  if (!edge || onDeck(end[1])) return
  const [axis, value] = edge
  const length = Math.hypot(end[0] - before[0], end[1] - before[1])
  if (length === 0) return
  const d: PlanPoint = [
    (end[0] - before[0]) / length,
    (end[1] - before[1]) / length
  ]
  const n: PlanPoint = [-d[1], d[0]]
  const onCut = (offset: number, z: number) => {
    const p: PlanPoint = [end[0] + n[0] * offset, end[1] + n[1] * offset]
    const t = Math.abs(d[axis]) > 1e-6 ? (value - p[axis]) / d[axis] : 0
    return world(p[0] + d[0] * t, p[1] + d[1] * t, z)
  }
  const w = BALLAST_HALF_WIDTH
  quad(
    out,
    onCut(-FOOT, GROUND),
    onCut(-w, EMBANKMENT_TOP),
    onCut(w, EMBANKMENT_TOP),
    onCut(FOOT, GROUND)
  )
}

const xAt = (line: PlanPoint[], s: number): number | null => {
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
const connections = (lines: PlanPoint[][]): PlanPoint[][] => {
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

  const cuts: number[] = []
  const osm = context.rails.map(toPoints)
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
    const mesh = new THREE.Mesh(geometryFrom(positions), material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  group.add(rails.build(false))
  return group
}
