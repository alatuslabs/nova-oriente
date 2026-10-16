// Track ladders: the turnouts that gather the new platform tracks onto the existing line.

import { TURNOUT_ANGLE, TURNOUT_RADIUS } from './dimensions'

/** A point in plan: x across the tracks, s along them, in metres from axis 00. */
export type PlanPoint = [x: number, s: number]

/** Spacing of points along a turnout curve, in metres. */
const CURVE_STEP = 3

/**
 * One end of a ladder that gathers parallel tracks onto a main track. `tracks` holds the x of
 * the station tracks, the one farthest from the main track first. They leave the station grid
 * at `start` metres from axis 00, to the north for `dir` 1 and to the south for -1. The farthest
 * track turns onto the ladder, a straight at the turnout angle, which turns onto the main track
 * at x = `main`. Every other track runs on until it can turn onto the ladder. Returns one
 * polyline per track, in the order given, from `start` to where the track joins.
 */
export const ladder = (
  tracks: readonly number[],
  main: number,
  start: number,
  dir: 1 | -1
): PlanPoint[][] => {
  const [far, ...others] = tracks
  if (far === undefined) return []
  const side = Math.sign(main - far)
  const R = TURNOUT_RADIUS
  const angle = TURNOUT_ANGLE
  // Across and along one turnout curve.
  const rise = R * (1 - Math.cos(angle))
  const run = R * Math.sin(angle)
  const steps = Math.ceil(run / CURVE_STEP)
  // Local frame: u across towards the main track from the farthest track, v outwards along.
  const plan = (u: number, v: number): PlanPoint => [far + side * u, dir * v]
  const thetas = Array.from(
    { length: steps },
    (_, k) => (angle * (k + 1)) / steps
  )
  // A curve that leaves (u, v) along the tracks and ends on the ladder.
  const leave = (u: number, v: number) =>
    thetas.map((t) => plan(u + R * (1 - Math.cos(t)), v + R * Math.sin(t)))

  // The ladder starts where the farthest track's curve ends, at (rise, start + run).
  const toMain = Math.abs(main - far)
  const ladderEnd = {
    u: toMain - rise,
    v: start + run + (toMain - 2 * rise) / Math.tan(angle)
  }
  // The curve from the end of the ladder onto the main track, ending along the tracks.
  const join = [...thetas]
    .reverse()
    .map((t) =>
      plan(toMain - R * (1 - Math.cos(t)), ladderEnd.v + run - R * Math.sin(t))
    )
  join.push(plan(toMain, ladderEnd.v + run))

  return [
    [plan(0, start), ...leave(0, start), ...join],
    ...others.map((x) => {
      const u = Math.abs(x - far)
      // Runs on until its curve ends on the ladder.
      const v = start + u / Math.tan(angle)
      if (u + rise > ladderEnd.u)
        throw new Error(
          `The track at x = ${x} joins the ladder past its end; it lies too close to the main track at x = ${main}.`
        )
      return [plan(u, start), plan(u, v), ...leave(u, v)]
    })
  ]
}
