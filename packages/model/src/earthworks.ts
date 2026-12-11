import { APPROACH_TRACKS } from './approach-tracks'
import {
  APPROACH_SOFFIT,
  ARCH_HALF_SPAN,
  DECK_SOFFIT,
  EXISTING_DECK_EAST,
  EXISTING_DECK_HALF_LENGTH,
  EXISTING_DECK_WEST,
  GROUND,
  TRACK_JOIN,
  ZONE_B_END,
  ZONE_C_END
} from './dimensions'
import { DECK_WEST, type PlanPoint, railLevel, tracks } from './layout'
import { inside, segments, squaredDistanceToSegment } from './polygon'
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
const wallSegments = segments(WALL_NORTH)
const lines = [...gridTracks, ...APPROACH_TRACKS].map((line) => segments(line))
const trackSegments = lines.flat()

/** The x of the west edge of the cut north of the station at s. */
const cutWest = (s: number): number => {
  if (!wallStart || s < wallStart[1]) return DECK_WEST
  for (const [[ax, as], [bx, bs]] of wallSegments)
    if (s <= bs) return ax + ((bx - ax) * (s - as)) / (bs - as)
  return WALL_NORTH.at(-1)?.[0] ?? DECK_WEST
}

/** The x of the east edge of the ballast of the eastmost track at s. */
const tracksEast = (s: number): number => {
  let east = Number.NEGATIVE_INFINITY
  for (const line of lines) {
    for (const [[ax, as], [bx, bs]] of line) {
      if (as === bs || (as - s) * (bs - s) > 0) continue
      east = Math.max(east, ax + ((bx - ax) * (s - as)) / (bs - as))
      break
    }
  }
  return east + BALLAST_HALF_WIDTH
}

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

/** The retained deck limits the surface of the terrain without extending the demolition area. */
export const terrainLevel = (
  x: number,
  s: number,
  surveyed: number
): number => {
  const ground = Math.min(surveyed, groundCeiling(x, s) ?? surveyed)
  if (
    s < ZONE_C_END ||
    s > ZONE_B_END ||
    x < DECK_WEST ||
    x > EXISTING_DECK_EAST
  )
    return ground
  const approach =
    x >= EXISTING_DECK_WEST && Math.abs(s) > EXISTING_DECK_HALF_LENGTH
  return Math.min(ground, approach ? APPROACH_SOFFIT : DECK_SOFFIT)
}

/** Distance from a plan point to the centre line of the nearest track. */
export const distanceToTrack = (p: PlanPoint): number => {
  let best = Number.POSITIVE_INFINITY
  for (const [a, b] of trackSegments)
    best = Math.min(best, squaredDistanceToSegment(p, a, b))
  return Math.sqrt(best)
}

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
      near.some(
        ([a, b]) => squaredDistanceToSegment(p, a, b) < BALLAST_HALF_WIDTH ** 2
      )
  )
}
