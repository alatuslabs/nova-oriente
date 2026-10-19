import context from '@nova-oriente/context/context.json'
import { DIORAMA } from '@nova-oriente/model/diorama'
import type { PlanPoint } from '@nova-oriente/model/layout'
import { edges } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import { earthFace, earthMaterial } from './earth'
import { geometryFrom, quad, shapeFrom, toPlan, toPoints, world } from './frame'
import { materials } from './materials'
import {
  buildTerrain,
  buildUnderside,
  RIVERBED,
  terrainAt,
  WATER
} from './terrain'
import { openingsAt } from './underground'

/**
 * Clipping planes that keep only what lies inside the square. They apply to everything except
 * the slab itself, whose sides lie exactly on them.
 */
export const dioramaPlanes = [
  new THREE.Plane(new THREE.Vector3(1, 0, 0), -DIORAMA.west),
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), DIORAMA.east),
  // North is -z in world space.
  new THREE.Plane(new THREE.Vector3(0, 0, -1), -DIORAMA.south),
  new THREE.Plane(new THREE.Vector3(0, 0, 1), DIORAMA.north)
]

/** The level of the earth under a plan point: the terrain, or the river bed under the water. */
export const earthTop = (x: number, s: number): number =>
  terrainAt(x, s, RIVERBED)

const sides = (): THREE.Mesh[] => {
  const material = earthMaterial()
  return [
    earthFace(
      DIORAMA.west,
      DIORAMA.east,
      openingsAt({ axis: 'across', at: DIORAMA.south }),
      (u, z) => world(u, DIORAMA.south, z),
      (u) => earthTop(u, DIORAMA.south),
      material
    ),
    earthFace(
      DIORAMA.west,
      DIORAMA.east,
      openingsAt({ axis: 'across', at: DIORAMA.north }),
      (u, z) => world(u, DIORAMA.north, z),
      (u) => earthTop(u, DIORAMA.north),
      material
    ),
    earthFace(
      DIORAMA.south,
      DIORAMA.north,
      openingsAt({ axis: 'along', at: DIORAMA.west }),
      (u, z) => world(DIORAMA.west, u, z),
      (u) => earthTop(DIORAMA.west, u),
      material
    ),
    earthFace(
      DIORAMA.south,
      DIORAMA.north,
      openingsAt({ axis: 'along', at: DIORAMA.east }),
      (u, z) => world(DIORAMA.east, u, z),
      (u) => earthTop(DIORAMA.east, u),
      material
    )
  ]
}

const waterSections = (): THREE.Mesh => {
  const positions: number[] = []
  const onEdge = (p: PlanPoint, axis: 0 | 1, value: number) =>
    Math.abs(p[axis] - value) < 0.2
  const squareEdges: [0 | 1, number, number][] = [
    [0, DIORAMA.west, -1],
    [0, DIORAMA.east, 1],
    [1, DIORAMA.south, -1],
    [1, DIORAMA.north, 1]
  ]
  for (const ring of context.water) {
    const points = toPoints(ring)
    for (const [a, b] of edges(points)) {
      for (const [axis, value, outward] of squareEdges) {
        if (!onEdge(a, axis, value) || !onEdge(b, axis, value)) continue
        // 10 cm outside the earth layers, so the water face is in front of them.
        const push = (p: PlanPoint): PlanPoint =>
          axis === 0
            ? [p[0] + outward * 0.1, p[1]]
            : [p[0], p[1] + outward * 0.1]
        const [pa, pb] = [push(a), push(b)]
        quad(
          positions,
          world(pa[0], pa[1], RIVERBED),
          world(pb[0], pb[1], RIVERBED),
          world(pb[0], pb[1], WATER),
          world(pa[0], pa[1], WATER)
        )
      }
    }
  }
  return new THREE.Mesh(geometryFrom(positions), materials.waterSection)
}

const contactShadow = (): THREE.Mesh => {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const g = canvas.getContext('2d')
  if (g) {
    // A stack of translucent squares makes a soft edge without canvas filters.
    g.fillStyle = 'rgba(20, 28, 40, 0.035)'
    for (let k = 0; k < 24; k++) {
      const inset = size * 0.14 + k * 1.6
      g.fillRect(inset, inset, size - 2 * inset, size - 2 * inset)
    }
  }
  const width = DIORAMA.east - DIORAMA.west
  const depth = DIORAMA.north - DIORAMA.south
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width / 0.6, depth / 0.6),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false
    })
  )
  mesh.rotateX(-Math.PI / 2)
  mesh.position.copy(
    world(
      (DIORAMA.west + DIORAMA.east) / 2,
      (DIORAMA.south + DIORAMA.north) / 2,
      DIORAMA.base - 6
    )
  )
  return mesh
}

export const buildDiorama = (): {
  slab: THREE.Group
  ground: THREE.Group
  underside: THREE.Mesh
} => {
  const slab = new THREE.Group()
  slab.name = 'slab'
  slab.add(...sides())
  slab.add(waterSections(), contactShadow())

  const ground = new THREE.Group()
  ground.name = 'ground'
  ground.add(buildTerrain())
  if (context.water.length > 0) {
    const water = new THREE.Mesh(
      toPlan(new THREE.ShapeGeometry(context.water.map(shapeFrom)), WATER),
      materials.water
    )
    water.receiveShadow = true
    ground.add(water)
  }

  const underside = buildUnderside(materials.groundUnderside)
  underside.name = 'underside'
  return { slab, ground, underside }
}
