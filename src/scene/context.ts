// Buildings and street trees around the station, from OpenStreetMap.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import context from '../data/context.json'
import { GROUND } from '../model/dimensions'
import { world } from './frame'
import { materials } from './materials'

const shapeFrom = (points: number[][]): THREE.Shape =>
  new THREE.Shape(points.map(([x = 0, s = 0]) => new THREE.Vector2(x, s)))

/** Lays a shape drawn in plan (x, s) into world space at a level: north is -z. */
const toPlan = (geometry: THREE.BufferGeometry, level: number) => {
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, level, 0)
  return geometry
}

const buildings = (group: THREE.Group) => {
  for (const known of [true, false]) {
    const parts = context.buildings
      .filter((b) => b.known === known && b.top > b.base)
      .map((b) =>
        toPlan(
          new THREE.ExtrudeGeometry(shapeFrom(b.footprint), {
            depth: b.top - b.base,
            bevelEnabled: false
          }),
          GROUND + b.base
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

/** Street trees as model-railway trees: a slim trunk and a round crown. */
const trees = (group: THREE.Group) => {
  const count = context.trees.length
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
  context.trees.forEach(([x = 0, s = 0], i) => {
    const r = hash(x, s)
    const height = 6 + r * 4
    const radius = 2.2 + r * 1.4
    const base = world(x, s, GROUND)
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

export const OSM_ATTRIBUTION = context.attribution
