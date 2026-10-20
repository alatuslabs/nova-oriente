// All from OpenStreetMap, standing on the terrain, with building levels from OSM tags or the DGT
// LiDAR survey.

import context from '@nova-oriente/context/context.json'
import {
  BALLAST_HALF_WIDTH,
  distanceToTrack,
  groundCeiling,
  inWorks
} from '@nova-oriente/model/earthworks'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { shapeFrom, toPlan, toPoints, world } from './frame'
import { materials } from './materials'
import { terrainAt } from './terrain'

// The works demolish the buildings that stand in the cut or on the tracks.
const kept = context.buildings.filter((b) => !inWorks(toPoints(b.footprint)))

const buildings = (group: THREE.Group) => {
  // See-through buildings mark guessed heights.
  for (const known of [true, false]) {
    const parts = kept
      .filter((b) => (b.heightSource !== 'guess') === known && b.top > b.base)
      .map((b) =>
        toPlan(
          new THREE.ExtrudeGeometry(shapeFrom(b.footprint), {
            depth: b.top - b.base,
            bevelEnabled: false
          }),
          b.base
        )
      )
    const merged = mergeGeometries(parts)
    if (!merged) continue
    const mesh = new THREE.Mesh(
      merged,
      known ? materials.building : materials.buildingApprox
    )
    mesh.castShadow = known
    mesh.receiveShadow = true
    group.add(mesh)
  }
}

/** Deterministic hash of a position, so each tree keeps its size and shade on every load. */
const hash = (x: number, s: number) => {
  const h = Math.sin(x * 12.9898 + s * 78.233) * 43758.5453
  return h - Math.floor(h)
}

const CROWNS = ['#6f8f55', '#7d9a5c', '#62834f', '#88a266', '#728c4e']

/** Half the width of the ballast and the widest crown: closer to a track, a crown hangs over it. */
const CROWN_RADIUS = 2.2
const CROWN_SPREAD = 1.4
const TRACK_CLEARANCE = BALLAST_HALF_WIDTH + CROWN_RADIUS + CROWN_SPREAD

// The works clear the trees that stand on the tracks to be or inside the cut.
const standing = context.trees.filter(
  ([x = 0, s = 0]) =>
    groundCeiling(x, s) === null && distanceToTrack([x, s]) > TRACK_CLEARANCE
)

const trees = (group: THREE.Group) => {
  const count = standing.length
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.26, 1, 6),
    materials.treeTrunk,
    count
  )
  const crown = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    materials.treeCrown,
    count
  )
  const color = new THREE.Color()
  standing.forEach(([x = 0, s = 0], i) => {
    const r = hash(x, s)
    // The LiDAR surface model records the real heights, but the context file does not carry them.
    const height = 6 + r * 4
    const radius = CROWN_RADIUS + r * CROWN_SPREAD
    const base = world(x, s, terrainAt(x, s))
    trunk.setMatrixAt(
      i,
      new THREE.Matrix4()
        .makeScale(1, height * 0.55, 1)
        .setPosition(base.x, base.y + height * 0.275, base.z)
    )
    crown.setMatrixAt(
      i,
      new THREE.Matrix4()
        .makeScale(radius, radius * 0.9, radius)
        .setPosition(base.x, base.y + height - radius * 0.6, base.z)
    )
    crown.setColorAt(
      i,
      color.set(CROWNS[Math.floor(r * CROWNS.length)] ?? '#6f8f55')
    )
  })
  for (const mesh of [trunk, crown]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }
}

export const buildContext = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'context'
  buildings(group)
  trees(group)
  return group
}
