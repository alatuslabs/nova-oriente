import data from './approach-tracks.json'
import { TRACK_JOIN } from './dimensions'
import { DIORAMA } from './diorama'
import type { PlanPoint } from './layout'
import { segments } from './polygon'

const isPoint = (p: unknown): p is PlanPoint =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((v) => typeof v === 'number' && Number.isFinite(v))

/**
 * Track centre lines from TRACK_JOIN to the edge of the square at both ends of the station,
 * each one running north (Anexo 9.1 A, sheets 019 and 020; sources/README.md tells how).
 */
export const APPROACH_TRACKS: PlanPoint[][] = data.lines.map((line, i) => {
  if (!line.every(isPoint) || line.length < 2)
    throw new Error(`approach track ${i} is not a list of [x, s] points`)
  return line
})

/** Distance below which two lines count as one track at a junction. */
const JUNCTION = 0.5

type Hit = {
  line: PlanPoint[]
  index: number
  point: PlanPoint
  d: number
  /** Cosine between the segment, oriented by `dir`, and the heading asked for. */
  along: number
}

/**
 * The segment of a line other than `skip` that passes nearest to `p`. Within JUNCTION of `p`,
 * the segment that best keeps `heading`, the direction of travel, wins. `dir` 1 travels north.
 */
const nearest = (
  p: PlanPoint,
  dir: 1 | -1,
  heading: PlanPoint = [0, dir],
  skip?: PlanPoint[]
): Hit | null => {
  const hits: Hit[] = []
  for (const line of APPROACH_TRACKS) {
    if (line === skip) continue
    for (const [i, [[ax, as], [bx, bs]]] of segments(line).entries()) {
      const dx = bx - ax
      const ds = bs - as
      const length = Math.hypot(dx, ds)
      const t = Math.max(
        0,
        Math.min(1, ((p[0] - ax) * dx + (p[1] - as) * ds) / (length * length))
      )
      const point: PlanPoint = [ax + t * dx, as + t * ds]
      const d = Math.hypot(point[0] - p[0], point[1] - p[1])
      const along = (dir * (dx * heading[0] + ds * heading[1])) / length
      hits.push({ line, index: i + 1, point, d, along })
    }
  }
  const close = hits.filter((h) => h.d < JUNCTION)
  if (close.length > 0)
    return close.sort((a, b) => b.along - a.along)[0] ?? null
  return hits.sort((a, b) => a.d - b.d)[0] ?? null
}

/**
 * The route of a train on the grid track at `x`, from the south edge of the square to the north
 * edge. At the end of a line the route goes on along the line that it joins.
 */
export const trackRoute = (x: number): PlanPoint[] => {
  const outward = (dir: 1 | -1): PlanPoint[] => {
    const route: PlanPoint[] = []
    let hit = nearest([x, dir * TRACK_JOIN], dir)
    const edge = dir === 1 ? DIORAMA.north : DIORAMA.south
    while (hit && hit.d < JUNCTION && hit.along > 0.9) {
      const { line, index, point } = hit
      // At a junction the point on the next line lies a hair off the end of the last one.
      if (route.length === 0) route.push(point)
      // Lines run north, so heading south walks them backwards.
      const rest =
        dir === 1 ? line.slice(index) : line.slice(0, index).reverse()
      route.push(...rest)
      const end = rest.at(-1)
      if (!end) break
      if (Math.abs(end[1] - edge) < 0.1) return route
      const before = rest.at(-2) ?? point
      const n = Math.hypot(end[0] - before[0], end[1] - before[1])
      const heading: PlanPoint = [
        (end[0] - before[0]) / n,
        (end[1] - before[1]) / n
      ]
      hit = nearest(end, dir, heading, line)
    }
    throw new Error(`the track at x = ${x} stops short of s = ${edge}`)
  }
  return [...outward(-1).reverse(), ...outward(1)]
}
