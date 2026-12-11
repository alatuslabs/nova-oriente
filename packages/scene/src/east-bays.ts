import {
  CONCOURSE,
  EAST_BAY,
  EXISTING_DECK_EAST,
  GROUND,
  PIER_AXES
} from '@nova-oriente/model/dimensions'
import type { PlanPoint } from '@nova-oriente/model/layout'
import { crossingX, edges, segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import {
  boxMatrix,
  extrudeSection,
  geometryFrom,
  InstanceBatch,
  memberMatrix,
  quad,
  unitBox,
  world
} from './frame'
import { materials } from './materials'

const face = EXISTING_DECK_EAST
const back = face - EAST_BAY.roofSetback
const balcony = face + EAST_BAY.balconyProjection
const half = EAST_BAY.balconyHalfSpan
const guard = CONCOURSE + EAST_BAY.parapet
const shop = face - EAST_BAY.shopSetback
const rear = shop - EAST_BAY.shopDepth
const front = EAST_BAY.shopHalfSpan
const underside = (d: number) =>
  THREE.MathUtils.lerp(
    EAST_BAY.balconySoffit,
    EAST_BAY.balconyEnd,
    (d / half) ** 2
  )

// A300, east elevation. The lower curve belongs to the balcony, the upper one to the roof.
const balconyGeometry = extrudeSection(
  [
    [-half, CONCOURSE],
    ...Array.from({ length: 33 }, (_, i): PlanPoint => {
      const d = half * (i / 16 - 1)
      return [d, underside(d)]
    }),
    [half, CONCOURSE]
  ],
  shop,
  balcony
)

// A300, the concrete arch continues past the ends of the glass to the pier nodes.
const span = (PIER_AXES[4] - PIER_AXES[3]) / 2
const archGeometry = extrudeSection(
  [
    [-half, EAST_BAY.edgeSoffit],
    [-span, EAST_BAY.pierJoint + 1],
    ...Array.from({ length: 49 }, (_, i): PlanPoint => {
      const t = i / 24 - 1
      return [
        span * t,
        THREE.MathUtils.lerp(EAST_BAY.roofCrown, EAST_BAY.pierJoint, t * t)
      ]
    }),
    [span, EAST_BAY.pierJoint + 1],
    [half, EAST_BAY.edgeSoffit]
  ],
  back,
  face
)

const roofSection = (ring: PlanPoint[]) => {
  const outline = edges(ring)
  const offsets = ring.map(([, s]) => s)
  const low = Math.min(...offsets)
  const high = Math.max(...offsets)
  const centre = (low + high) / 2
  const reach = (high - low) / 2
  const count = Math.floor(reach / EAST_BAY.ribPitch)
  const stations = [
    low,
    ...Array.from(
      { length: 2 * count + 1 },
      (_, i) => centre + (i - count) * EAST_BAY.ribPitch
    ),
    high
  ]
  const sections = stations.map((s) => {
    let rim = face
    for (const [a, b] of outline)
      rim = Math.max(rim, crossingX(s, a, b) ?? face)
    const z = THREE.MathUtils.lerp(
      EAST_BAY.roofCrown,
      EAST_BAY.roofSpring,
      ((s - centre) / reach) ** 2
    )
    return { inner: world(back, s, z), outer: world(rim, s, z) }
  })
  return { centre, sections }
}

export const buildEastBays = (rings: PlanPoint[][]) => {
  const group = new THREE.Group()
  group.name = 'east-bays'
  const balconies = new InstanceBatch(balconyGeometry, materials.concrete)
  const arches = new InstanceBatch(archGeometry, materials.concrete)
  const concrete = new InstanceBatch(unitBox, materials.concrete)
  const steel = new InstanceBatch(unitBox, materials.steelExisting)
  const panes: number[] = []
  const rails: number[] = []
  for (const ring of rings) {
    const { centre, sections } = roofSection(ring)
    const at = (x: number, d: number, z: number) => world(x, centre + d, z)
    const placement = new THREE.Matrix4().makeTranslation(0, 0, -centre)
    balconies.add(placement)
    arches.add(placement)
    for (const { inner, outer } of sections)
      steel.add(memberMatrix(inner, outer, 0.07, 0.12))
    for (const [a, b] of segments(sections)) {
      quad(panes, a.inner, a.outer, b.outer, b.inner)
      steel.add(memberMatrix(a.outer, b.outer, 0.13, 0.16))
    }

    concrete.add(
      boxMatrix(
        [rear, shop],
        [centre - half, centre + half],
        [EAST_BAY.balconyEnd, CONCOURSE]
      )
    )
    // The horizontal strips on the balcony fascia end at the curved soffit (A300).
    for (let k = 1; k < 10; k++) {
      const span = half * Math.sqrt(k / 10)
      const z = underside(span)
      steel.add(
        memberMatrix(at(balcony, -span, z), at(balcony, span, z), 0.12, 0.06)
      )
    }
    // A110 shows the upper rooms set back from the rail.
    const gallery = face - EAST_BAY.gallerySetback
    quad(
      panes,
      at(gallery, -half, CONCOURSE),
      at(gallery, half, CONCOURSE),
      at(gallery, half, EAST_BAY.roofCrown),
      at(gallery, -half, EAST_BAY.roofCrown)
    )
    // Shopfronts at street level (A100, A300).
    quad(
      panes,
      at(shop, -front, GROUND),
      at(shop, front, GROUND),
      at(shop, front, EAST_BAY.balconyEnd),
      at(shop, -front, EAST_BAY.balconyEnd)
    )
    for (let i = 0; i <= 16; i++) {
      const a = front * (i / 8 - 1)
      const post = half * (i / 8 - 1)
      steel.add(
        memberMatrix(
          at(balcony, post, CONCOURSE),
          at(balcony, post, guard),
          0.04,
          0.04
        )
      )
      steel.add(
        memberMatrix(
          at(shop, a, GROUND),
          at(shop, a, EAST_BAY.balconyEnd),
          0.07,
          0.09
        )
      )
    }
    quad(
      rails,
      at(balcony, -half, CONCOURSE),
      at(balcony, half, CONCOURSE),
      at(balcony, half, guard),
      at(balcony, -half, guard)
    )
    steel.add(
      memberMatrix(
        at(balcony, -half, guard),
        at(balcony, half, guard),
        0.07,
        0.07
      )
    )

    // Stairs at the ends of the landing (A100, A110 and east elevation A300).
    for (const side of [-1, 1]) {
      const end = side * half
      const foot = end + side * EAST_BAY.stairRun
      const stairX = face - EAST_BAY.stairWidth / 2
      const bottom = at(stairX, foot, GROUND)
      const top = at(stairX, end, CONCOURSE)
      const steps = 28
      const rise = (CONCOURSE - GROUND) / steps
      for (let i = 0; i < steps; i++) {
        const a = bottom.clone().lerp(top, i / steps)
        const b = bottom.clone().lerp(top, (i + 1) / steps)
        b.y -= rise / 2
        a.y = b.y
        concrete.add(memberMatrix(a, b, EAST_BAY.stairWidth, rise))
      }
      concrete.add(
        memberMatrix(
          at(stairX, foot, GROUND - 0.25),
          at(stairX, end, CONCOURSE - 0.25),
          EAST_BAY.stairWidth,
          0.5
        )
      )
      quad(
        rails,
        at(face, foot, GROUND),
        at(face, end, CONCOURSE),
        at(face, end, guard),
        at(face, foot, GROUND + EAST_BAY.parapet)
      )
      steel.add(
        memberMatrix(
          at(face, foot, GROUND + EAST_BAY.parapet),
          at(face, end, guard),
          0.07,
          0.07
        )
      )
      steel.add(
        memberMatrix(at(face, end, guard), at(balcony, end, guard), 0.07, 0.07)
      )
      const joint = at((back + face) / 2, side * span, EAST_BAY.pierJoint + 0.5)
      concrete.add(
        memberMatrix(joint, at(stairX, foot, GROUND), face - back, 0.85)
      )
      concrete.add(
        boxMatrix(
          [rear, shop],
          [centre + side * front - 0.1, centre + side * front + 0.1],
          [GROUND, EAST_BAY.balconyEnd]
        )
      )
    }
  }
  const glass = new THREE.Mesh(geometryFrom(panes), materials.glassExisting)
  glass.receiveShadow = true
  glass.renderOrder = 2
  const parapets = new THREE.Mesh(geometryFrom(rails), materials.screen)
  parapets.renderOrder = 3
  group.add(
    balconies.build(),
    arches.build(),
    concrete.build(),
    steel.build(),
    glass,
    parapets
  )
  return group
}
