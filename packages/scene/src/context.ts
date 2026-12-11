// All from OpenStreetMap, standing on the terrain, with building levels from OSM tags or the DGT
// LiDAR survey.

import context from '@nova-oriente/context/context.json'
import {
  EXISTING_DECK_EAST,
  ZONE_B_END,
  ZONE_C_END
} from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import {
  BALLAST_HALF_WIDTH,
  distanceToTrack,
  groundCeiling,
  inWorks
} from '@nova-oriente/model/earthworks'
import { DECK_WEST } from '@nova-oriente/model/layout'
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

const CROWNS = ['#597764', '#738d65', '#41664e', '#93a474', '#6b8052']

/** Half the width of the ballast and the widest crown: closer to a track, a crown hangs over it. */
const CROWN_RADIUS = 2.2
const CROWN_SPREAD = 1.4
const TRACK_CLEARANCE = BALLAST_HALF_WIDTH + CROWN_RADIUS + CROWN_SPREAD

// The works clear the trees that stand on the tracks to be or inside the cut.
const standing = context.trees.filter(
  ([x = 0, s = 0]) =>
    groundCeiling(x, s) === null && distanceToTrack([x, s]) > TRACK_CLEARANCE
)

// Bake the loss of diffuse skylight from the same footprints as the visible model.
export const groundOcclusion = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = DIORAMA.east - DIORAMA.west
  canvas.height = DIORAMA.north - DIORAMA.south
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Cannot draw the ground occlusion map')
  g.fillStyle = 'white'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.setTransform(1, 0, 0, -1, -DIORAMA.west, DIORAMA.north)
  g.lineJoin = 'round'
  const footprints = new Path2D()
  for (const b of kept) {
    if (b.top <= b.base) continue
    const [start, ...rest] = toPoints(b.footprint)
    if (!start) continue
    footprints.moveTo(...start)
    for (const p of rest) footprints.lineTo(...p)
    footprints.closePath()
  }
  const deck = new Path2D()
  deck.rect(
    DECK_WEST,
    ZONE_C_END,
    EXISTING_DECK_EAST - DECK_WEST,
    ZONE_B_END - ZONE_C_END
  )
  g.fillStyle = 'rgba(0,0,0,0.64)'
  g.fill(deck)
  for (const width of [22, 14, 9, 6, 4, 2]) {
    g.lineWidth = width
    g.strokeStyle = 'rgba(0,0,0,0.15)'
    g.stroke(footprints)
    g.strokeStyle = 'rgba(0,0,0,0.09)'
    g.stroke(deck)
  }
  for (const [x = 0, s = 0] of standing) {
    const r = CROWN_RADIUS + hash(x, s) * CROWN_SPREAD
    const shade = g.createRadialGradient(x, s, 0, x, s, 1.6 * r)
    shade.addColorStop(0, 'rgba(0,0,0,0.7)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = shade
    g.fillRect(x - 2 * r, s - 2 * r, 4 * r, 4 * r)
  }
  return new THREE.CanvasTexture(canvas)
}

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
