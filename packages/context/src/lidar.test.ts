import { describe, expect, test } from 'bun:test'
import { toTm06 } from './lidar'

describe('PT-TM06 projection', () => {
  // DGT MDS-50cm tile corners (115201, 116200) in ETRS89
  test.each([
    [38.772432, -9.1111977, -85000, -99000],
    [38.7725278, -9.0996923, -84000, -99000],
    [38.7545141, -9.0994493, -84000, -101000],
    [38.7546086, -9.0879467, -83000, -101000]
  ])('%p N %p E lies on the tile grid at M %p, P %p', (lat, lon, m, p) => {
    const [east, north] = toTm06(lat, lon)
    expect(Math.abs(east - m)).toBeLessThan(0.01)
    expect(Math.abs(north - p)).toBeLessThan(0.01)
  })
})
