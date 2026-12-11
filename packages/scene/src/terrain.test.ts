import { expect, test } from 'bun:test'
import { trackRoute } from '@nova-oriente/model/approach-tracks'
import { TRACK_GAUGE } from '@nova-oriente/model/dimensions'
import { type PlanPoint, railLevel, tracks } from '@nova-oriente/model/layout'
import { segments } from '@nova-oriente/model/polygon'
import { terrainAt } from './terrain'

test('both rails stay above the terrain along every station route', () => {
  const buried: PlanPoint[] = []
  for (const { x } of tracks()) {
    for (const [[ax, a], [bx, b]] of segments(trackRoute(x))) {
      for (let s = Math.ceil(a); s < b; s++) {
        const centre = ax + ((bx - ax) * (s - a)) / (b - a)
        for (const rail of [centre - TRACK_GAUGE / 2, centre + TRACK_GAUGE / 2])
          if (terrainAt(rail, s) >= railLevel(s)) buried.push([rail, s])
      }
    }
  }
  expect(buried).toEqual([])
})
