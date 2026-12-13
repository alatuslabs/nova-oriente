import type { PlanPoint } from './layout'

// Anexo 9.1 A, sheet 019 (line); 07_MUROS, PF0103.PE.01.09.04.00.002–003 (section)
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

// Anexo 9.1 A, sheet 020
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
