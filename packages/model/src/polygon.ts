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

const segmentFraction = (
  [px, py]: Point,
  [ax, ay]: Point,
  [bx, by]: Point
): number => {
  const dx = bx - ax
  const dy = by - ay
  return Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))
  )
}

export const squaredDistanceToSegment = (p: Point, a: Point, b: Point) => {
  const t = segmentFraction(p, a, b)
  return (
    (p[0] - a[0] - t * (b[0] - a[0])) ** 2 +
    (p[1] - a[1] - t * (b[1] - a[1])) ** 2
  )
}

export const distanceToRing = (p: Point, ring: readonly Point[]): number => {
  let a = ring.at(-1)
  if (!a) return Number.POSITIVE_INFINITY
  let best = Number.POSITIVE_INFINITY
  for (const b of ring) {
    best = Math.min(best, squaredDistanceToSegment(p, a, b))
    a = b
  }
  return Math.sqrt(best)
}

export const crossingX = (y: number, [ax, ay]: Point, [bx, by]: Point) =>
  ay > y !== by > y ? ax + ((bx - ax) * (y - ay)) / (by - ay) : null

/** Even–odd rule, so a point exactly on an edge can fall either way. */
export const inside = ([px, py]: Point, ring: readonly Point[]): boolean => {
  let result = false
  let a = ring.at(-1)
  if (!a) return false
  for (const b of ring) {
    const x = crossingX(py, a, b)
    if (x !== null && px < x) result = !result
    a = b
  }
  return result
}
