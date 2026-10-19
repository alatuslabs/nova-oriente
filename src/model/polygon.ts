// Point and ring tests in any planar frame measured in metres.

type Point = readonly [number, number]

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
  ring.reduce(
    (best, a, i) =>
      Math.min(
        best,
        distanceToSegment(p, a, ring[(i + 1) % ring.length] as Point)
      ),
    Number.POSITIVE_INFINITY
  )

/** Even–odd rule, so a point exactly on an edge can fall either way. */
export const inside = ([px, py]: Point, ring: readonly Point[]): boolean => {
  let result = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as Point
    const [xj, yj] = ring[j] as Point
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
      result = !result
  }
  return result
}
