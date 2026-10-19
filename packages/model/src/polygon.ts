// Point and ring tests in any planar frame measured in metres.

type Point = readonly [number, number]

/** Each pair of consecutive points along a polyline. */
export const segments = <T>(line: readonly T[]): [T, T][] => {
  const out: [T, T][] = []
  let previous: T | undefined
  for (const p of line) {
    if (previous !== undefined) out.push([previous, p])
    previous = p
  }
  return out
}

/** Each edge of a closed ring, the closing edge from the last point to the first included. */
export const edges = <T>(ring: readonly T[]): [T, T][] =>
  segments([...ring, ...ring.slice(0, 1)])

const distanceToSegment = (
  [px, py]: Point,
  [ax, ay]: Point,
  [bx, by]: Point
): number => {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))
  )
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

export const distanceToRing = (p: Point, ring: readonly Point[]): number =>
  edges(ring).reduce(
    (best, [a, b]) => Math.min(best, distanceToSegment(p, a, b)),
    Number.POSITIVE_INFINITY
  )

/** Even–odd rule, so a point exactly on an edge can fall either way. */
export const inside = ([px, py]: Point, ring: readonly Point[]): boolean => {
  let result = false
  for (const [[xi, yi], [xj, yj]] of edges(ring)) {
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
      result = !result
  }
  return result
}
