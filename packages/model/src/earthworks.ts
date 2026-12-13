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

export const BALLAST_HALF_WIDTH = 1.7
const UNDER_BALLAST = 0.2

const gridTracks: PlanPoint[][] = tracks().map(({ x }) => [
  [x, -TRACK_JOIN],
  [x, TRACK_JOIN]
])

const [wallStart] = WALL_NORTH
const wallSegments = segments(WALL_NORTH)
const lines = [...gridTracks, ...APPROACH_TRACKS].map((line) => segments(line))
const trackSegments = lines.flat()

const cutWest = (s: number): number => {
  if (!wallStart || s < wallStart[1]) return DECK_WEST
  for (const [[ax, as], [bx, bs]] of wallSegments)
    if (s <= bs) return ax + ((bx - ax) * (s - as)) / (bs - as)
  return WALL_NORTH.at(-1)?.[0] ?? DECK_WEST
}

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

// Anexo 9.1 C (C240, C280); Anexo 9.1 A (sheet 020)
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

export const distanceToTrack = (p: PlanPoint): number => {
  let best = Number.POSITIVE_INFINITY
  for (const [a, b] of trackSegments)
    best = Math.min(best, squaredDistanceToSegment(p, a, b))
  return Math.sqrt(best)
}

const FOOTPRINT_STEP = 2

export const inWorks = (ring: readonly PlanPoint[]): boolean => {
  const xs = ring.map((p) => p[0])
  const ss = ring.map((p) => p[1])
  const [west, east] = [Math.min(...xs), Math.max(...xs)]
  const [south, north] = [Math.min(...ss), Math.max(...ss)]
  const points: PlanPoint[] = [...ring]
  for (let x = west; x <= east; x += FOOTPRINT_STEP)
    for (let s = south; s <= north; s += FOOTPRINT_STEP)
      if (inside([x, s], ring)) points.push([x, s])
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
