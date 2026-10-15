// The line beyond the station grid: OpenStreetMap rail alignments with ballast, rails and,
// past the end of the deck, an embankment down to the ground.

import * as THREE from 'three'
import context from '../data/context.json'
import {
  GROUND,
  RAIL,
  TRACK_GAUGE,
  ZONE_B_END,
  ZONE_C_END
} from '../model/dimensions'
import { InstanceBatch, memberMatrix, unitBox, world } from './frame'
import { materials } from './materials'

const BALLAST_HALF_WIDTH = 1.7
/** Embankment side slope: 1.5 horizontal to 1 vertical, a common earthworks slope. */
const SLOPE = 1.5
const BALLAST_TOP = RAIL - 0.17
const EMBANKMENT_TOP = RAIL - 0.5

const onDeck = (s: number) => s > ZONE_C_END && s < ZONE_B_END

export const buildRailway = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'railway'
  const ballast: number[] = []
  const earth: number[] = []
  const rails = new InstanceBatch(unitBox, materials.rail)
  const quad = (
    target: number[],
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3
  ) => {
    for (const v of [a, b, c, a, c, d]) target.push(v.x, v.y, v.z)
  }
  const foot = BALLAST_HALF_WIDTH + SLOPE * (EMBANKMENT_TOP - GROUND)

  context.rails.forEach((line, index) => {
    // A hair of height per line keeps overlapping ballast at junctions from flickering.
    const lift = (index % 7) * 0.003
    for (let i = 1; i < line.length; i++) {
      const [ax = 0, as = 0] = line[i - 1] ?? []
      const [bx = 0, bs = 0] = line[i] ?? []
      const length = Math.hypot(bx - ax, bs - as)
      if (length === 0) continue
      // Unit normal to the segment in plan, pointing left of its direction.
      const nx = -(bs - as) / length
      const ns = (bx - ax) / length
      const at = (x: number, s: number, offset: number, z: number) =>
        world(x + nx * offset, s + ns * offset, z)
      const w = BALLAST_HALF_WIDTH
      quad(
        ballast,
        at(ax, as, -w, BALLAST_TOP + lift),
        at(bx, bs, -w, BALLAST_TOP + lift),
        at(bx, bs, w, BALLAST_TOP + lift),
        at(ax, as, w, BALLAST_TOP + lift)
      )
      for (const side of [-1, 1]) {
        const offset = (side * (TRACK_GAUGE + 0.07)) / 2
        rails.add(
          memberMatrix(
            at(ax, as, offset, RAIL - 0.085),
            at(bx, bs, offset, RAIL - 0.085),
            0.07,
            0.17
          )
        )
      }
      // Off the deck the track sits on an embankment: one slope on each side.
      if (!onDeck(as) || !onDeck(bs)) {
        for (const side of [-1, 1]) {
          quad(
            earth,
            at(ax, as, side * w, EMBANKMENT_TOP),
            at(ax, as, side * foot, GROUND),
            at(bx, bs, side * foot, GROUND),
            at(bx, bs, side * w, EMBANKMENT_TOP)
          )
        }
      }
    }
  })

  for (const [positions, material] of [
    [ballast, materials.trackBed],
    [earth, materials.embankment]
  ] as const) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  group.add(rails.build(false))
  return group
}
