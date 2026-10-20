import {
  CONCOURSE,
  EXISTING_DECK_EAST,
  FOOTBRIDGE_ARCH_FROM,
  FOOTBRIDGE_ARCH_OFFSET,
  FOOTBRIDGE_ARCH_RISE,
  FOOTBRIDGE_ARCH_TO,
  FOOTBRIDGE_DEPTH,
  FOOTBRIDGE_HANGER_SPACING,
  FOOTBRIDGE_LENGTH,
  FOOTBRIDGE_MAST_AT,
  FOOTBRIDGE_MAST_FOOT,
  FOOTBRIDGE_MAST_HEAD,
  FOOTBRIDGE_PARAPET,
  FOOTBRIDGE_STAY_TO,
  FOOTBRIDGE_WIDTH,
  GROUND,
  MODULE
} from '@nova-oriente/model/dimensions'
import * as THREE from 'three'
import {
  boxMatrix,
  InstanceBatch,
  memberMatrix,
  unitBox,
  unitRod,
  world
} from './frame'
import { materials } from './materials'

/**
 * Section 00 hides the mast head behind the entrance vault, so it stands below the vault crown
 * (+17.65). The model puts it 3 m above the walkway. Figura 3.86 of the Relatório Síntese shows
 * the masts in perspective, but the model does not use it yet.
 */
const MAST_HEAD_LEVEL = CONCOURSE + 3
/** In section 00 the soffit curve rises towards both ends of the deck. */
const END_DEPTH = 0.3
const SEGMENTS = 24

const x0 = EXISTING_DECK_EAST
const half = FOOTBRIDGE_WIDTH / 2
const soffit = (x: number) => {
  const u = (x - x0) / FOOTBRIDGE_LENGTH
  return (
    CONCOURSE - END_DEPTH - (FOOTBRIDGE_DEPTH - END_DEPTH) * 4 * u * (1 - u)
  )
}

export const buildFootbridges = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'footbridges'
  const walkways = new InstanceBatch(unitBox, materials.platform)
  const parapets = new InstanceBatch(unitBox, materials.screen)
  const steel = new InstanceBatch(unitRod, materials.steelExisting)
  const rod = (a: THREE.Vector3, b: THREE.Vector3, diameter: number) =>
    steel.add(memberMatrix(a, b, diameter, diameter))
  const x1 = x0 + FOOTBRIDGE_LENGTH

  // Axis 05 to the north, axis 04 to the south. The arch leans towards axis 00, the mast away.
  for (const side of [1, -1]) {
    const s = side * MODULE
    const inner = s - side * half
    const outer = s + side * half
    walkways.add(
      boxMatrix([x0, x1], [s - half, s + half], [CONCOURSE - 0.2, CONCOURSE])
    )

    // Triangular deck (Betar): two edge chords under the walkway and a chord along the soffit.
    const step = FOOTBRIDGE_LENGTH / SEGMENTS
    for (let i = 0; i < SEGMENTS; i++) {
      const a = x0 + i * step
      const b = a + step
      rod(world(a, s, soffit(a)), world(b, s, soffit(b)), 0.35)
      for (const edge of [inner, outer]) {
        rod(
          world(a, edge, CONCOURSE - 0.2),
          world(b, edge, CONCOURSE - 0.2),
          0.25
        )
        rod(world(a, s, soffit(a)), world(a, edge, CONCOURSE - 0.2), 0.12)
      }
    }
    for (const edge of [inner, outer]) {
      parapets.add(
        memberMatrix(
          world(x0, edge, CONCOURSE + FOOTBRIDGE_PARAPET / 2),
          world(x1, edge, CONCOURSE + FOOTBRIDGE_PARAPET / 2),
          0.03,
          FOOTBRIDGE_PARAPET
        )
      )
      rod(
        world(x0, edge, CONCOURSE + FOOTBRIDGE_PARAPET),
        world(x1, edge, CONCOURSE + FOOTBRIDGE_PARAPET),
        0.06
      )
    }

    // The arch: a parabola in plan and in elevation, from the inner deck edge out and up.
    const from = x0 + FOOTBRIDGE_ARCH_FROM
    const to = x0 + FOOTBRIDGE_ARCH_TO
    const springing = soffit(from)
    const arch = (x: number) => {
      const t = (x - from) / (to - from)
      const k = 4 * t * (1 - t)
      return world(
        x,
        inner - side * (FOOTBRIDGE_ARCH_OFFSET - half) * k,
        springing + (CONCOURSE + FOOTBRIDGE_ARCH_RISE - springing) * k
      )
    }
    const archStep = (to - from) / SEGMENTS
    for (let i = 0; i < SEGMENTS; i++) {
      rod(arch(from + i * archStep), arch(from + (i + 1) * archStep), 0.35)
    }
    for (
      let x = from + FOOTBRIDGE_HANGER_SPACING;
      x < to - FOOTBRIDGE_HANGER_SPACING / 2;
      x += FOOTBRIDGE_HANGER_SPACING
    ) {
      rod(arch(x), world(x, inner, soffit(x)), 0.08)
    }

    // The mast in the plaza and its two stays to the outer deck edge.
    const mastX = x0 + FOOTBRIDGE_MAST_AT
    const head = world(mastX, s + side * FOOTBRIDGE_MAST_HEAD, MAST_HEAD_LEVEL)
    rod(world(mastX, s + side * FOOTBRIDGE_MAST_FOOT, GROUND), head, 0.45)
    for (const x of [x0, x0 + FOOTBRIDGE_STAY_TO]) {
      rod(head, world(x, outer, CONCOURSE - 0.2), 0.06)
    }
  }
  group.add(walkways.build(), parapets.build(false), steel.build())
  return group
}
