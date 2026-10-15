// Surroundings from OpenStreetMap: ground, the Tagus, and building massing.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import context from '../data/context.json'
import { GROUND } from '../model/dimensions'
import { materials } from './materials'

const shapeFrom = (points: number[][]): THREE.Shape =>
  new THREE.Shape(points.map(([x = 0, s = 0]) => new THREE.Vector2(x, s)))

/** Lays a shape drawn in plan (x, s) into world space at a level: north is -z. */
const toPlan = (geometry: THREE.BufferGeometry, level: number) => {
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, level, 0)
  return geometry
}

export const buildGround = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'ground'
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(6000, 64),
    materials.ground
  )
  ground.rotateX(-Math.PI / 2)
  ground.position.y = GROUND
  ground.receiveShadow = true
  group.add(ground)

  const water = context.water.map((ring) =>
    toPlan(new THREE.ShapeGeometry(shapeFrom(ring)), GROUND + 0.04)
  )
  const merged = mergeGeometries(water)
  if (merged) {
    const mesh = new THREE.Mesh(merged, materials.water)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

export const buildContext = (): THREE.Group => {
  const group = new THREE.Group()
  group.name = 'context'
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
  return group
}

export const OSM_ATTRIBUTION = context.attribution
