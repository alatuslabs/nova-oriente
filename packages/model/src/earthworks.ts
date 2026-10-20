import { APPROACH_TRACKS } from './approach-tracks'
import {
  ARCH_HALF_SPAN,
  EXISTING_DECK_WEST,
  GROUND,
  TRACK_JOIN,
  ZONE_C_END
} from './dimensions'
import { DECK_WEST, type PlanPoint, railLevel, tracks } from './layout'
import { inside, segments } from './polygon'
import { WALL_NORTH } from './walls'

/** Half the width of the ballast that the scene draws along each track. */
export const BALLAST_HALF_WIDTH = 1.7

/** Depth below the rail of the ground under the ballast, which the scene draws 0.17 m down. */
const UNDER_BALLAST = 0.2

const gridTracks: PlanPoint[][] = tracks().map(({ x }) => [
  [x, -TRACK_JOIN],
  [x, TRACK_JOIN]
])

const [wallStart] = WALL_NORTH

/** The x of the west edge of the cut north of the station at s. */
const cutWest = (s: number): number => {
  if (!wallStart || s < wallStart[1]) return DECK_WEST
  for (const [[ax, as], [bx, bs]] of segments(WALL_NORTH))
    if (s <= bs) return ax + ((bx - ax) * (s - as)) / (bs - as)
  return WALL_NORTH.at(-1)?.[0] ?? DECK_WEST
}

const xAt = (line: readonly PlanPoint[], s: number): number | null => {
  for (const [[ax, as], [bx, bs]] of segments(line))
    if (as !== bs && (as - s) * (bs - s) <= 0)
      return ax + ((bx - ax) * (s - as)) / (bs - as)
  return null
}

/** The x of the east edge of the ballast of the eastmost track at s. */
const tracksEast = (s: number): number =>
  Math.max(
    ...[...gridTracks, ...APPROACH_TRACKS].flatMap((line) => {
      const x = xAt(line, s)
      return x === null ? [] : [x]
    })
  ) + BALLAST_HALF_WIDTH

/**
 * The highest the ground may stand at a plan point inside the works, or null outside them.
 * Under the new deck strip, from the south abutment to axis 08, the ground lies at level 0
 * (Anexo 9.1 C, C240 and C280). North of axis 08 the new tracks run on the hill at track level
 * (C240), from the edge of the deck, and then from WALL_NORTH (Anexo 9.1 A, sheet 020), to the
 * eastmost track.
 */
export const groundCeiling = (x: number, s: number): number | null => {
  if (
    s >= ZONE_C_END &&
    s <= ARCH_HALF_SPAN &&
    x >= DECK_WEST &&
    x <= EXISTING_DECK_WEST
  )
    return GROUND
  if (s > ARCH_HALF_SPAN && x >= cutWest(s) && x <= tracksEast(s))
    return railLevel(s) - UNDER_BALLAST
  return null
}

type Segment = [PlanPoint, PlanPoint]

const trackSegments: Segment[] = [...gridTracks, ...APPROACH_TRACKS].flatMap(
  (line) => segments(line)
)

const distanceToSegment = (p: PlanPoint, [[ax, as], [bx, bs]]: Segment) => {
  const dx = bx - ax
  const ds = bs - as
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - ax) * dx + (p[1] - as) * ds) / (dx * dx + ds * ds))
  )
  return Math.hypot(ax + t * dx - p[0], as + t * ds - p[1])
}

/** Distance from a plan point to the centre line of the nearest track. */
export const distanceToTrack = (p: PlanPoint): number =>
  Math.min(...trackSegments.map((segment) => distanceToSegment(p, segment)))

/** Metres between the points that test a footprint. */
const FOOTPRINT_STEP = 2

/** Whether a footprint reaches into the works or onto the ballast of a track. */
export const inWorks = (ring: readonly PlanPoint[]): boolean => {
  const xs = ring.map((p) => p[0])
  const ss = ring.map((p) => p[1])
  const [west, east] = [Math.min(...xs), Math.max(...xs)]
  const [south, north] = [Math.min(...ss), Math.max(...ss)]
  const points: PlanPoint[] = [...ring]
  for (let x = west; x <= east; x += FOOTPRINT_STEP)
    for (let s = south; s <= north; s += FOOTPRINT_STEP)
      if (inside([x, s], ring)) points.push([x, s])
  // A segment whose box stays more than the ballast half-width from the box of the footprint
  // cannot come that close to any point of it.
  const near = trackSegments.filter(
    ([[ax, as], [bx, bs]]) =>
      Math.max(ax, bx) >= west - BALLAST_HALF_WIDTH &&
      Math.min(ax, bx) <= east + BALLAST_HALF_WIDTH &&
      Math.max(as, bs) >= south - BALLAST_HALF_WIDTH &&
      Math.min(as, bs) <= north + BALLAST_HALF_WIDTH
  )
  return points.some(
    (p) =>
      groundCeiling(p[0], p[1]) !== null ||
      near.some((segment) => distanceToSegment(p, segment) < BALLAST_HALF_WIDTH)
  )
}
