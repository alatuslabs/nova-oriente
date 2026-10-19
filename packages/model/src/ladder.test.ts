import { describe, expect, test } from 'bun:test'
import { TURNOUT_ANGLE } from './dimensions'
import { ladder } from './ladder'
import type { PlanPoint } from './layout'

// The new tracks west of the line, farthest first, and the westernmost existing track.
const TRACKS = [-42.25, -37.86, -25.28]
const MAIN = -20.6
const START = 220

/** Distance from p to the infinite line through a and b. */
const offLine = (p: PlanPoint, a: PlanPoint, b: PlanPoint) =>
  Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) /
  Math.hypot(b[0] - a[0], b[1] - a[1])

describe('track ladder', () => {
  test.each([1, -1] as const)('joins every track (dir %i)', (dir) => {
    const [far = [], ...others] = ladder(TRACKS, MAIN, START, dir)
    const tracksStart = [far, ...others].map((line) => line[0])
    expect(tracksStart).toEqual(TRACKS.map((x) => [x, dir * START]))

    // The farthest track ends on the main track and runs along it. The last chord of the curve is
    // half a step angle off parallel, well under a tenth of the turnout angle.
    const end = far.at(-1) ?? [0, 0]
    const beforeEnd = far.at(-2) ?? [0, 0]
    expect(end[0]).toBeCloseTo(MAIN, 9)
    expect(
      Math.atan2(
        Math.abs(end[0] - beforeEnd[0]),
        Math.abs(end[1] - beforeEnd[1])
      )
    ).toBeLessThan(TURNOUT_ANGLE / 10)

    // The ladder is the farthest track's longest segment, at the turnout angle.
    const segments = far
      .slice(1)
      .map((b, i): [PlanPoint, PlanPoint] => [far[i] ?? b, b])
    const [a, b] = segments.reduce((best, s) =>
      Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) >
      Math.hypot(best[1][0] - best[0][0], best[1][1] - best[0][1])
        ? s
        : best
    )
    expect(Math.abs((b[0] - a[0]) / (b[1] - a[1]))).toBeCloseTo(
      Math.tan(TURNOUT_ANGLE),
      9
    )

    // Every other track ends on the ladder, between its ends.
    for (const line of others) {
      const p = line.at(-1) ?? [0, 0]
      expect(offLine(p, a, b)).toBeLessThan(1e-9)
      expect(dir * p[1]).toBeGreaterThan(dir * a[1])
      expect(dir * p[1]).toBeLessThanOrEqual(dir * b[1])
    }
  })

  test('refuses a track too close to the main track', () => {
    expect(() => ladder([-42.25, -22], MAIN, START, 1)).toThrow(
      'The track at x = -22 joins the ladder past its end; it lies too close to the main track at x = -20.6.'
    )
  })
})
