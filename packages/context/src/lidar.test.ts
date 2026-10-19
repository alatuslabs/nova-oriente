import { describe, expect, test } from 'bun:test'
import { toTm06 } from './lidar'

describe('PT-TM06 projection', () => {
  // Corners of the LiDAR tiles 115201 and 116200 as the DGT catalogue gives them in ETRS89
  // (cdd.dgterritorio.gov.pt/dgt-be/v1/collections/MDS-50cm/items). The tiles lie on a 1 km
  // grid in PT-TM06. The catalogue rounds to 1e-7 degrees, at most 7 mm here, so 1 cm is enough.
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
