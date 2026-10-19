// The plan frame of all packages: x runs east across the tracks (metres from the OSM origin),
// s runs north along the tracks (metres from axis 00). Heights are absolute levels.

import {
  ARCH_CROWN_TOP,
  ARCH_HALF_SPAN,
  ARCH_RIB_DEPTH,
  ARCH_RIB_WIDTH_CROWN,
  ARCH_RIB_WIDTH_SPRING,
  ARCH_SPRING,
  BRANCH_APEX,
  BRANCH_APEX_ANGLE_DEG,
  EXISTING_TREE_RANGE,
  HALF_MODULE,
  ISLAND_Q_X,
  LADDER_START,
  MODULE,
  NEW_DECK_EDGE_PAST_O,
  NEW_ROWS,
  NEW_TREE_RANGE,
  OVERHANG_ACROSS,
  OVERHANG_ALONG,
  ROOF_LOW,
  ROOF_SLOPE,
  ROWS,
  type RowName,
  TRACK_JOIN,
  TRACK_OFFSET
} from './dimensions'

export type PlanPoint = [x: number, s: number]

export const rowX = (row: RowName): number =>
  ISLAND_Q_X + (ROWS.indexOf(row) - 2) * MODULE

/** West edge of the new deck strip. */
export const DECK_WEST = rowX('O') - NEW_DECK_EDGE_PAST_O

export const isNewRow = (row: RowName): boolean => NEW_ROWS.includes(row)

/**
 * Track centre lines: 8 existing tracks either side of islands Q, R, T and U and 3 new ones,
 * with the stretch each runs on the station grid. The existing tracks leave the grid at
 * TRACK_JOIN, where the railway takes over with the OSM alignment. The new ones leave it at
 * LADDER_START, where the railway takes them onto the existing line.
 */
export const tracks = (): {
  x: number
  isNew: boolean
  from: number
  to: number
}[] => {
  const fresh = { isNew: true, from: -LADDER_START, to: LADDER_START }
  const existing = { isNew: false, from: -TRACK_JOIN, to: TRACK_JOIN }
  return [
    { x: rowX('O') + TRACK_OFFSET, ...fresh },
    { x: rowX('P') - TRACK_OFFSET, ...fresh },
    { x: rowX('P') + TRACK_OFFSET, ...fresh },
    ...ROWS.filter((r) => !isNewRow(r)).flatMap((r) => [
      { x: rowX(r) - TRACK_OFFSET, ...existing },
      { x: rowX(r) + TRACK_OFFSET, ...existing }
    ])
  ]
}

const treeRange = (row: RowName): number =>
  isNewRow(row) ? NEW_TREE_RANGE : EXISTING_TREE_RANGE

export type Tree = { row: RowName; k: number; x: number; s: number }

export const trees = (): Tree[] =>
  ROWS.flatMap((row) => {
    const n = treeRange(row)
    return Array.from({ length: 2 * n + 1 }, (_, i) => {
      const k = i - n
      return { row, k, x: rowX(row), s: k * MODULE }
    })
  })

/** Distance from axis 00 to either end of a row's roof. */
export const roofEnd = (row: RowName): number =>
  treeRange(row) * MODULE + OVERHANG_ALONG

const hasTree = (rowIndex: number, k: number): boolean => {
  const row = ROWS[rowIndex]
  return row !== undefined && Math.abs(k) <= treeRange(row)
}

/**
 * Plan extent of one module's roof relative to its trunk. Interior edges stop at the module
 * boundary. Edges with no neighbouring module overhang by the measured amounts.
 */
export const moduleExtent = (tree: Tree) => {
  const r = ROWS.indexOf(tree.row)
  return {
    west: hasTree(r - 1, tree.k) ? HALF_MODULE : OVERHANG_ACROSS,
    east: hasTree(r + 1, tree.k) ? HALF_MODULE : OVERHANG_ACROSS,
    south: hasTree(r, tree.k - 1) ? HALF_MODULE : OVERHANG_ALONG,
    north: hasTree(r, tree.k + 1) ? HALF_MODULE : OVERHANG_ALONG
  }
}

/** Roof surface height at an offset (dx across, ds along) from a trunk. */
export const roofHeight = (dx: number, ds: number): number =>
  ROOF_LOW + ROOF_SLOPE * (Math.abs(dx) + Math.abs(ds))

/** Branch arc: leaves the trunk vertically, meets the neighbour's branch at the module edge. */
const branchSweep = ((90 - BRANCH_APEX_ANGLE_DEG) * Math.PI) / 180
export const BRANCH_RADIUS = HALF_MODULE / (1 - Math.cos(branchSweep))
const BRANCH_BASE = BRANCH_APEX - BRANCH_RADIUS * Math.sin(branchSweep)

/** Point on a branch at sweep angle phi (0 at the trunk axis, branchSweep at the apex). */
export const branchPoint = (phi: number) => ({
  offset: BRANCH_RADIUS * (1 - Math.cos(phi)),
  height: BRANCH_BASE + BRANCH_RADIUS * Math.sin(phi)
})

/** Arch rib centreline height at along-track position s (parabola through both springings). */
const archCentreRise = ARCH_CROWN_TOP - ARCH_RIB_DEPTH / 2 - ARCH_SPRING
export const archCentre = (s: number): number =>
  ARCH_SPRING + archCentreRise * (1 - (s / ARCH_HALF_SPAN) ** 2)

export const archSlope = (s: number): number =>
  (-2 * archCentreRise * s) / ARCH_HALF_SPAN ** 2

/** Rib width across the tracks, linear in the centreline's height above the springing. */
export const archWidth = (s: number): number => {
  const f = Math.max(0, 1 - (s / ARCH_HALF_SPAN) ** 2)
  return (
    ARCH_RIB_WIDTH_SPRING + (ARCH_RIB_WIDTH_CROWN - ARCH_RIB_WIDTH_SPRING) * f
  )
}

/** Along-track position on the rib where the centreline is at height z (positive side). */
export const archSAtHeight = (z: number): number =>
  ARCH_HALF_SPAN *
  Math.sqrt(Math.max(0, 1 - (z - ARCH_SPRING) / archCentreRise))

export const ARCH_ROWS = NEW_ROWS

/**
 * Whether a point lies inside the rib envelope of the arch, with a clearance margin. The model
 * leaves out canopy members that would pass through a rib, because the drawings do not show how
 * the trees and ribs meet there.
 */
export const insideArch = (
  x: number,
  s: number,
  z: number,
  margin: number
): boolean => {
  if (Math.abs(s) > ARCH_HALF_SPAN) return false
  const halfWidth = archWidth(s) / 2 + margin
  // A steep rib covers more height than its depth: depth / cos(angle) measured vertically.
  const halfHeight = (ARCH_RIB_DEPTH / 2) * Math.hypot(1, archSlope(s)) + margin
  const nearRib = ARCH_ROWS.some((row) => Math.abs(x - rowX(row)) <= halfWidth)
  return nearRib && Math.abs(z - archCentre(s)) <= halfHeight
}
