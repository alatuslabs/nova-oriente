import type { PlanPoint } from './layout'

/**
 * Retaining wall M10 west of the new tracks south of the station. The line of its crown comes
 * from Anexo 9.1 A, sheet 019 (traced like approach-tracks.json), and runs north. Levels and
 * section come from 07_MUROS, sheets PF0103.PE.01.09.04.00.002 and 003: the crown at +19.88,
 * stretch A on a footing at +11.88 and stretch B, the last 55.67 m, at +10.88. Its stem is
 * 0.30 m wide at the crown and 0.80 m at the footing, with the fill on its east side.
 *
 * The wall sheets give a length of 250.02 m. On sheet 019 the drawn line is 227.6 m long, and
 * the model follows sheet 019, the only one that places the wall.
 */
export const WALL_M10 = {
  line: [
    [-39.23, -503.95],
    [-39.4, -418.6],
    [-47.15, -276.56]
  ] satisfies PlanPoint[],
  crown: 19.88,
  footingA: 11.88,
  footingB: 10.88,
  lengthB: 55.67,
  stemTop: 0.3,
  stemBase: 0.8
} as const

/**
 * The wall that holds the hill west of the new tracks north of the station, from Anexo 9.1 A,
 * sheet 020 (traced like approach-tracks.json), running north. Sheet 020 does not name it, and
 * the model takes its crown from the terrain behind it.
 */
export const WALL_NORTH: readonly PlanPoint[] = [
  [-42.19, 282.93],
  [-41.53, 288.35],
  [-40.0, 299.9],
  [-38.5, 311.46],
  [-37.0, 323.0],
  [-35.66, 333.51],
  [-33.99, 348.33],
  [-32.46, 363.23],
  [-31.13, 378.1],
  [-30.02, 393.01],
  [-29.08, 407.92],
  [-28.3, 422.88],
  [-27.69, 437.79],
  [-27.3, 452.76],
  [-27.11, 467.68]
]
