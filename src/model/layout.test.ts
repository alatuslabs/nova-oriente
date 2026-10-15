import { describe, expect, test } from 'bun:test'
import { ROWS } from './dimensions'
import {
  archCentre,
  archSAtHeight,
  archWidth,
  insideArch,
  moduleExtent,
  roofHeight,
  rowX,
  trees
} from './layout'

describe('roof module surface', () => {
  // Levels from section 00: +36.9 at the trunk, +43.8 at the module corners, and halfway
  // between at the middle of each edge.
  test.each([
    [0, 0, 36.9],
    [8.485, 0, 40.35],
    [0, -8.485, 40.35],
    [8.485, 8.485, 43.8],
    [-8.485, 8.485, 43.8],
    [4.2425, 0, 38.625]
  ])('offset (%p, %p) from the trunk is at +%p', (dx, ds, level) => {
    expect(roofHeight(dx, ds)).toBeCloseTo(level, 6)
  })
})

describe('arch', () => {
  test('springs from platform level at axes 01 and 08 and tops out at +74.0', () => {
    expect(archCentre(-110.305)).toBeCloseTo(20.25, 6)
    expect(archCentre(110.305)).toBeCloseTo(20.25, 6)
    // Centreline at the crown sits half the 2.3 m rib depth below the top.
    expect(archCentre(0) + 1.15).toBeCloseTo(74, 6)
  })

  test.each([0, 35, 70.8, 82, 105])(
    'height lookup inverts the rib curve at s = %p',
    (s) => {
      expect(archSAtHeight(archCentre(s))).toBeCloseTo(s, 6)
    }
  )

  test('ribs are 4.9 m wide at the crown and 3.0 m at the springings', () => {
    expect(archWidth(0)).toBeCloseTo(4.9, 6)
    expect(archWidth(110.305)).toBeCloseTo(3, 6)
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

describe('tree layout', () => {
  test('15 trees in each 1998 row and 23 in each new row', () => {
    const perRow = Object.fromEntries(
      ROWS.map((row) => [row, trees().filter((t) => t.row === row).length])
    )
    expect(perRow).toEqual({ O: 23, P: 23, Q: 15, R: 15, S: 15, T: 15 })
  })

  test('rows sit on the existing islands, 16.97 m apart', () => {
    // OSM island centres for rows Q to T: -14.6, 2.4, 19.35, 36.3.
    expect(rowX('Q')).toBeCloseTo(-14.6, 6)
    expect(rowX('T')).toBeCloseTo(36.31, 6)
    expect(rowX('O')).toBeCloseTo(-48.54, 6)
  })

  test.each([
    [
      'an interior tree',
      'Q',
      0,
      { west: 8.485, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'the west edge',
      'O',
      0,
      { west: 9.5, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'the east edge',
      'T',
      0,
      { west: 8.485, east: 9.5, south: 8.485, north: 8.485 }
    ],
    [
      'row P beside the last 1998 tree',
      'P',
      7,
      { west: 8.485, east: 8.485, south: 8.485, north: 8.485 }
    ],
    [
      'row P past the 1998 roof',
      'P',
      8,
      { west: 8.485, east: 9.5, south: 8.485, north: 8.485 }
    ]
  ] as const)('roof extent at %s', (_, row, k, extent) => {
    const tree = trees().find((t) => t.row === row && t.k === k)
    if (!tree) throw new Error(`no tree ${row}${k}`)
    const e = moduleExtent(tree)
    for (const side of ['west', 'east', 'south', 'north'] as const) {
      expect(e[side]).toBeCloseTo(extent[side], 6)
    }
  })
})
