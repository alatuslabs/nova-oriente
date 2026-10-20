import { describe, expect, test } from 'bun:test'
import { ROWS } from './dimensions'
import {
  archCentre,
  archSAtHeight,
  archWidth,
  columns,
  insideArch,
  moduleExtent,
  roofHeight,
  rowX
} from './layout'

describe('roof module surface', () => {
  // +36.9 at the column (section 00), +43.5 at the module corners (the roof level of the 2025
  // set), and halfway between at the middle of each edge.
  test.each([
    [0, 0, 36.9],
    [8.485, 0, 40.2],
    [0, -8.485, 40.2],
    [8.485, 8.485, 43.5],
    [-8.485, 8.485, 43.5],
    [4.2425, 0, 38.55]
  ])('offset (%p, %p) from the column is at +%p', (dx, ds, level) => {
    expect(roofHeight(dx, ds)).toBeCloseTo(level, 6)
  })
})

describe('arch', () => {
  test('springs from platform level at axes 01 and 08 and tops out at +73.8', () => {
    expect(archCentre(-110.305)).toBeCloseTo(20.25, 6)
    expect(archCentre(110.305)).toBeCloseTo(20.25, 6)
    // Centreline at the crown sits half the 1.8 m rib depth below the top.
    expect(archCentre(0) + 0.9).toBeCloseTo(73.8, 6)
  })

  test.each([0, 35, 70.8, 82, 105])(
    'height lookup inverts the rib curve at s = %p',
    (s) => {
      expect(archSAtHeight(archCentre(s))).toBeCloseTo(s, 6)
    }
  )

  // In section 00 the rib width decreases linearly with height, so halfway up the width is
  // halfway between the 5.0 m crown and the 1.1 m base.
  test.each([
    ['the crown', 0, 5],
    ['half the rise', 110.305 / Math.SQRT2, 3.05],
    ['the springing', 110.305, 1.1]
  ])('rib width at %s is %p m', (_, s, width) => {
    expect(archWidth(s)).toBeCloseTo(width, 6)
  })

  test.each([
    ['on the rib over row O', rowX('O'), 50, archCentre(50), true],
    ['on the rib over row P', rowX('P'), -50, archCentre(-50), true],
    ['3 m above the rib', rowX('O'), 50, archCentre(50) + 3, false],
    ['over row Q', rowX('Q'), 50, archCentre(50), false],
    ['past the springing', rowX('O'), 112, 20.5, false]
  ])('a point %s is inside the rib envelope: %p', (_, x, s, z, inside) => {
    expect(insideArch(x, s, z, 0)).toBe(inside)
  })
})

describe('column layout', () => {
  test('15 columns in each 1998 row and 23 in each new row', () => {
    const perRow = Object.fromEntries(
      ROWS.map((row) => [row, columns().filter((t) => t.row === row).length])
    )
    expect(perRow).toEqual({ O: 23, P: 23, Q: 15, R: 15, T: 15, U: 15 })
  })

  test('rows sit on the existing islands, 16.97 m apart', () => {
    // OSM island centres for rows Q, R, T and U: -14.6, 2.4, 19.35, 36.3.
    expect(rowX('Q')).toBeCloseTo(-14.6, 6)
    expect(rowX('U')).toBeCloseTo(36.31, 6)
    expect(rowX('O')).toBeCloseTo(-48.54, 6)
  })

  test.each([
    [
      'an interior column',
      'Q',
      0,
      { west: 8.485, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'the west edge',
      'O',
      0,
      { west: 9.74, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'the east edge',
      'U',
      0,
      { west: 8.485, east: 9.74, south: 8.485, north: 8.485 }
    ],
    [
      'row P beside the last 1998 column',
      'P',
      7,
      { west: 8.485, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'row P past the 1998 roof',
      'P',
      8,
      { west: 8.485, east: 9.74, south: 8.485, north: 8.485 }
    ]
  ] as const)('roof extent at %s', (_, row, k, extent) => {
    const column = columns().find((t) => t.row === row && t.k === k)
    if (!column) throw new Error(`no column ${row}${k}`)
    const e = moduleExtent(column)
    for (const side of ['west', 'east', 'south', 'north'] as const) {
      expect(e[side]).toBeCloseTo(extent[side], 6)
    }
  })
})
