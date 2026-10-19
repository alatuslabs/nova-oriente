import { APPROACH_TRACKS } from './approach-tracks'
import {
  ARCH_HALF_SPAN,
  EXISTING_DECK_EAST,
  EXISTING_DECK_WEST,
  GROUND,
  TRACK_JOIN,
  ZONE_C_END
} from './dimensions'
import { DECK_WEST, type PlanPoint, railLevel, tracks } from './layout'
import { segments } from './polygon'
import { WALL_NORTH } from './walls'

/** Depth below the rail of the ground under the ballast, which the scene draws 0.17 m down. */
const UNDER_BALLAST = 0.2

const [wallStart] = WALL_NORTH

/** The x of the west edge of the cut north of the station at s. */
const cutWest = (s: number): number => {
  if (!wallStart || s < wallStart[1]) return DECK_WEST
  for (const [[ax, as], [bx, bs]] of segments(WALL_NORTH))
    if (s <= bs) return ax + ((bx - ax) * (s - as)) / (bs - as)
  return WALL_NORTH.at(-1)?.[0] ?? DECK_WEST
}

/**
 * The highest the ground may stand at a plan point inside the works, or null outside them.
 * Under the new deck strip, from the south abutment to axis 08, the ground lies at level 0
 * (Anexo 9.1 C, C240 and C280). North of axis 08 the new tracks run on the hill at track level
 * (C240), east of the edge of the deck and then east of WALL_NORTH (Anexo 9.1 A, sheet 020).
 */
export const groundCeiling = (x: number, s: number): number | null => {
  if (
    s >= ZONE_C_END &&
    s <= ARCH_HALF_SPAN &&
    x >= DECK_WEST &&
    x <= EXISTING_DECK_WEST
  )
    return GROUND
  if (s > ARCH_HALF_SPAN && x >= cutWest(s) && x <= EXISTING_DECK_EAST)
    return railLevel(s) - UNDER_BALLAST
  return null
}

const distanceToLine = (p: PlanPoint, line: readonly PlanPoint[]): number => {
  let best = Number.POSITIVE_INFINITY
  for (const [[ax, as], [bx, bs]] of segments(line)) {
    const dx = bx - ax
    const ds = bs - as
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - ax) * dx + (p[1] - as) * ds) / (dx * dx + ds * ds))
    )
    best = Math.min(best, Math.hypot(ax + t * dx - p[0], as + t * ds - p[1]))
  }
  return best
}

const gridTracks: PlanPoint[][] = tracks().map(({ x }) => [
  [x, -TRACK_JOIN],
  [x, TRACK_JOIN]
])

/** Distance from a plan point to the centre line of the nearest track. */
export const distanceToTrack = (p: PlanPoint): number =>
  Math.min(
    ...[...gridTracks, ...APPROACH_TRACKS].map((line) =>
      distanceToLine(p, line)
    )
  )
