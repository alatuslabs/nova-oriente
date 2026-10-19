import { expect, test } from 'bun:test'
import { trackRoute } from './approach-tracks'
import { DIORAMA } from './diorama'
import { tracks } from './layout'

// A gap or a wrong turn in the traced lines would stop a train short of the edge or send it back.
test.each(tracks().map((t) => [t.x]))(
  'the grid track at x = %p runs on from edge to edge of the square',
  (x) => {
    const route = trackRoute(x)
    expect([route[0]?.[1], route.at(-1)?.[1]]).toEqual([
      DIORAMA.south,
      DIORAMA.north
    ])
    const backwards = route.filter(
      (p, i) => i > 0 && p[1] < (route[i - 1]?.[1] ?? 0)
    )
    expect(backwards).toEqual([])
  }
)
