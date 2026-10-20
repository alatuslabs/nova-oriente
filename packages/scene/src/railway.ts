import { APPROACH_TRACKS } from '@nova-oriente/model/approach-tracks'
import {
  TRACK_GAUGE,
  TRACK_JOIN,
  ZONE_B_END,
  ZONE_C_END
} from '@nova-oriente/model/dimensions'
import { BALLAST_HALF_WIDTH } from '@nova-oriente/model/earthworks'
import {
  DECK_WEST,
  type PlanPoint,
  railLevel,
  tracks
} from '@nova-oriente/model/layout'
import { segments } from '@nova-oriente/model/polygon'
import { WALL_M10, WALL_NORTH } from '@nova-oriente/model/walls'
import * as THREE from 'three'
import {
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  unitBox,
  world
} from './frame'
import { materials } from './materials'
import { surveyedAt, terrainAt } from './terrain'

const BALLAST_DEPTH = 0.17
const ballastTop = (s: number) => railLevel(s) - BALLAST_DEPTH

const onDeck = (s: number) => s > ZONE_C_END && s < ZONE_B_END

const gridX = tracks().map((t) => t.x)

/** A line that starts or ends at ±TRACK_JOIN meets its grid track there exactly. */
const onGrid = (line: PlanPoint[]): PlanPoint[] =>
  line.map(([x, s]) =>
    Math.abs(Math.abs(s) - TRACK_JOIN) < 0.01
      ? [gridX.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), s]
      : [x, s]
  )

/**
 * The fill behind wall M10, level with the ballast, from the wall east to the existing
 * embankment, every FILL_STEP metres along the wall. In the LiDAR the top of that embankment lies
 * up to half a metre below the ballast, under the existing tracks. No drawing gives the
 * formation level of the fill.
 */
const FILL_STEP = 2
/** Within this depth below the ballast, the terrain counts as the existing embankment. */
const EMBANKMENT_TOP = 1
/** How far east of the wall the fill may reach before the terrain meets it. */
const FILL_REACH = 40

const wall = (stems: number[], fill: number[]) => {
  const [first] = WALL_M10.line
  if (!first) return
  let along = 0
  const length = segments(WALL_M10.line).reduce(
    (sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]),
    0
  )
  for (const [a, b] of segments(WALL_M10.line)) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    // East of a line running north.
    const east: PlanPoint = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d]
    const n = Math.ceil(d / FILL_STEP)
    for (let k = 0; k < n; k++) {
      const p = (t: number): PlanPoint => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t
      ]
      const [p0, p1] = [p(k / n), p((k + 1) / n)]
      const footing =
        length - (along + (d * k) / n) <= WALL_M10.lengthB
          ? WALL_M10.footingB
          : WALL_M10.footingA
      // The outer face stands plumb on the crown line; the inner face leans out to the base.
      for (const offset of [0, null] as const) {
        const top = offset ?? WALL_M10.stemTop
        const base = offset ?? WALL_M10.stemBase
        quad(
          stems,
          world(p0[0] + east[0] * base, p0[1] + east[1] * base, footing),
          world(p1[0] + east[0] * base, p1[1] + east[1] * base, footing),
          world(p1[0] + east[0] * top, p1[1] + east[1] * top, WALL_M10.crown),
          world(p0[0] + east[0] * top, p0[1] + east[1] * top, WALL_M10.crown)
        )
      }
      quad(
        stems,
        world(p0[0], p0[1], WALL_M10.crown),
        world(p1[0], p1[1], WALL_M10.crown),
        world(
          p1[0] + east[0] * WALL_M10.stemTop,
          p1[1] + east[1] * WALL_M10.stemTop,
          WALL_M10.crown
        ),
        world(
          p0[0] + east[0] * WALL_M10.stemTop,
          p0[1] + east[1] * WALL_M10.stemTop,
          WALL_M10.crown
        )
      )
      const reach = (q: PlanPoint) => {
        const level = ballastTop(q[1])
        let r = WALL_M10.stemTop
        while (
          r < FILL_REACH &&
          terrainAt(q[0] + east[0] * r, q[1] + east[1] * r) <
            level - EMBANKMENT_TOP
        )
          r += 1
        return r
      }
      const [r0, r1] = [reach(p0), reach(p1)]
      const z0 = ballastTop(p0[1]) - 0.01
      const z1 = ballastTop(p1[1]) - 0.01
      quad(
        fill,
        world(
          p0[0] + east[0] * WALL_M10.stemTop,
          p0[1] + east[1] * WALL_M10.stemTop,
          z0
        ),
        world(
          p1[0] + east[0] * WALL_M10.stemTop,
          p1[1] + east[1] * WALL_M10.stemTop,
          z1
        ),
        world(p1[0] + east[0] * r1, p1[1] + east[1] * r1, z1),
        world(p0[0] + east[0] * r0, p0[1] + east[1] * r0, z0)
      )
    }
    along += d
  }
}

/** Metres between samples along the edge of the cut. */
const EDGE_STEP = 2
/** A smaller step between the cut and the ground beside it is the grid rounding the edge. */
const LEAST_STEP = 0.3

/**
 * The face that closes the cut on its west side, from the cut ground up to the surveyed ground
 * beside it: along the edge of the deck, then along WALL_NORTH.
 */
const cutFaces = (out: number[]) => {
  const edge: PlanPoint[] = [[DECK_WEST, ZONE_C_END], ...WALL_NORTH]
  const [start] = WALL_NORTH
  if (start) edge.splice(1, 0, [DECK_WEST, start[1]])
  for (const [a, b] of segments(edge)) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d === 0) continue
    // West of a line running north.
    const west: PlanPoint = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]
    const n = Math.ceil(d / EDGE_STEP)
    const at = (t: number): PlanPoint => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t
    ]
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k / n), at((k + 1) / n)]
      const levels = (r: PlanPoint) => ({
        low: terrainAt(r[0] - west[0], r[1] - west[1]),
        high: surveyedAt(r[0] + west[0], r[1] + west[1])
      })
      const [lp, lq] = [levels(p), levels(q)]
      if (lp.high - lp.low < LEAST_STEP && lq.high - lq.low < LEAST_STEP)
        continue
      quad(
        out,
        world(p[0], p[1], lp.low),
        world(q[0], q[1], lq.low),
        world(q[0], q[1], Math.max(lq.low, lq.high)),
        world(p[0], p[1], Math.max(lp.low, lp.high))
      )
    }
  }
}

export const buildRailway = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'railway'
  const ballast: number[] = []
  const skirts: number[] = []
  const stems: number[] = []
  const fill: number[] = []
  const rails = new InstanceBatch(unitBox, materials.rail)

  APPROACH_TRACKS.map(onGrid).forEach((points, index) => {
    // Steps of 3 mm, which repeat every seven lines, stop the flicker where ballast overlaps.
    const lift = (index % 7) * 0.003
    for (const [[ax, as], [bx, bs]] of segments(points)) {
      const length = Math.hypot(bx - ax, bs - as)
      if (length === 0) continue
      // Unit normal to the segment in plan, to the left of its direction.
      const nx = -(bs - as) / length
      const ns = (bx - ax) / length
      const at = (x: number, s: number, offset: number, z: number) =>
        world(x + nx * offset, s + ns * offset, z)
      const w = BALLAST_HALF_WIDTH
      const [ta, tb] = [ballastTop(as) + lift, ballastTop(bs) + lift]
      quad(
        ballast,
        at(ax, as, -w, ta),
        at(bx, bs, -w, tb),
        at(bx, bs, w, tb),
        at(ax, as, w, ta)
      )
      for (const side of [-1, 1]) {
        const offset = (side * (TRACK_GAUGE + 0.07)) / 2
        rails.add(
          memberMatrix(
            at(ax, as, offset, railLevel(as) - BALLAST_DEPTH / 2),
            at(bx, bs, offset, railLevel(bs) - BALLAST_DEPTH / 2),
            0.07,
            BALLAST_DEPTH
          )
        )
      }
      if (onDeck(as) && onDeck(bs)) continue
      // The terrain grid rounds the crest of the embankment, so the ballast edge reaches down
      // to it. Between wall M10 and the south abutment of the transition viaduct, no drawing
      // gives the slope, so the ballast reaches down to the terrain there too. Sheets C240–C245
      // of Anexo 9.1 C show the abutment.
      for (const side of [-1, 1]) {
        const edge = (x: number, s: number) => {
          const p = at(x, s, side * w, 0)
          return terrainAt(p.x, -p.z)
        }
        quad(
          skirts,
          at(ax, as, side * w, ta),
          at(ax, as, side * w, edge(ax, as)),
          at(bx, bs, side * w, edge(bx, bs)),
          at(bx, bs, side * w, tb)
        )
      }
    }
  })
  wall(stems, fill)
  cutFaces(stems)

  for (const [positions, material] of [
    [ballast, materials.trackBed],
    [skirts, materials.embankment],
    [stems, materials.concreteNew],
    [fill, materials.embankment]
  ] as const) {
    const geometry = geometryFrom(positions)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    mesh.castShadow = material === materials.concreteNew
    group.add(mesh)
  }
  group.add(rails.build(false))
  return group
}
