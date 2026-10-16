// The slab of city the model sits on: a square cut out of Lisbon, with the earth showing on
// its four sides, the street plan on top and the Tagus cut open where it reaches the edge.

import * as THREE from 'three'
import context from '../data/context.json'
import { GROUND } from '../model/dimensions'
import { DIORAMA } from '../model/diorama'
import { earthFace } from './earth'
import { world } from './frame'
import { materials } from './materials'
import { openingsAt } from './underground'

type Point = [number, number]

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

/** Riverbed level where the Tagus is cut open at the edge. */
const RIVERBED = GROUND - 9

/** The four cut sides of the slab, with openings where tunnels leave the square. */
const sides = (): THREE.Mesh[] => [
  earthFace(
    DIORAMA.west,
    DIORAMA.east,
    openingsAt({ axis: 'across', at: DIORAMA.south }),
    (u, z) => world(u, DIORAMA.south, z)
  ),
  earthFace(
    DIORAMA.west,
    DIORAMA.east,
    openingsAt({ axis: 'across', at: DIORAMA.north }),
    (u, z) => world(u, DIORAMA.north, z)
  ),
  earthFace(
    DIORAMA.south,
    DIORAMA.north,
    openingsAt({ axis: 'along', at: DIORAMA.west }),
    (u, z) => world(DIORAMA.west, u, z)
  ),
  earthFace(
    DIORAMA.south,
    DIORAMA.north,
    openingsAt({ axis: 'along', at: DIORAMA.east }),
    (u, z) => world(DIORAMA.east, u, z)
  )
]

const flat = (
  rings: number[][][],
  level: number,
  material: THREE.Material
): THREE.Mesh | null => {
  const shapes = rings.map(
    (ring) =>
      new THREE.Shape(ring.map(([x = 0, s = 0]) => new THREE.Vector2(x, s)))
  )
  if (shapes.length === 0) return null
  const geometry = new THREE.ShapeGeometry(shapes)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, level, 0)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

/** Where the water reaches the edge of the square, its section shows on the side. */
const waterSections = (): THREE.Mesh => {
  const positions: number[] = []
  const onEdge = (p: Point, axis: 0 | 1, value: number) =>
    Math.abs(p[axis] - value) < 0.2
  const edges: [0 | 1, number, number][] = [
    [0, DIORAMA.west, -1],
    [0, DIORAMA.east, 1],
    [1, DIORAMA.south, -1],
    [1, DIORAMA.north, 1]
  ]
  for (const ring of context.water) {
    const points = ring.map(([x = 0, s = 0]): Point => [x, s])
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length] as Point
      for (const [axis, value, outward] of edges) {
        if (!onEdge(a, axis, value) || !onEdge(b, axis, value)) continue
        // A hand's breadth outside the earth layers, so the water face sits in front.
        const push = (p: Point): Point =>
          axis === 0
            ? [p[0] + outward * 0.1, p[1]]
            : [p[0], p[1] + outward * 0.1]
        const [pa, pb] = [push(a), push(b)]
        const quad = [
          world(pa[0], pa[1], RIVERBED),
          world(pb[0], pb[1], RIVERBED),
          world(pb[0], pb[1], GROUND + 0.05),
          world(pa[0], pa[1], GROUND + 0.05)
        ]
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const v = quad[k] as THREE.Vector3
          positions.push(v.x, v.y, v.z)
        }
      }
    })
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.computeVertexNormals()
  return new THREE.Mesh(geometry, materials.waterSection)
}

/** A soft shadow on the floor under the slab, drawn as a blurred dark square. */
const contactShadow = (): THREE.Mesh => {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const g = canvas.getContext('2d')
  if (g) {
    // Stacked translucent squares make a soft edge without relying on canvas filters.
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

/** Street surfaces lie on the slab in layers; polygon offset keeps each above the last. */
const layered = (color: string, order: number) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -order,
    polygonOffsetUnits: -order * 2
  })

const ROAD_STYLE = {
  path: { halfWidth: 1.2, material: layered('#e6dfd0', 3) },
  service: { halfWidth: 2.2, material: layered('#77797c', 4) },
  minor: { halfWidth: 3.6, material: layered('#6a6c70', 5) },
  major: { halfWidth: 5.5, material: layered('#5c5e62', 6) }
} as const

/** A flat ribbon along a polyline with mitred joints. */
const ribbon = (line: number[][], halfWidth: number, out: number[]) => {
  const points = line.map(([x = 0, s = 0]): Point => [x, s])
  const normals = points.map((p, i) => {
    const prev = points[i - 1] ?? p
    const next = points[i + 1] ?? p
    const dir = (a: Point, b: Point): Point => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    }
    const d1 = dir(prev, p)
    const d2 = dir(p, next)
    const last = i === points.length - 1
    const d: Point = i === 0 ? d2 : last ? d1 : [d1[0] + d2[0], d1[1] + d2[1]]
    const l = Math.hypot(d[0], d[1]) || 1
    const n: Point = [-d[1] / l, d[0] / l]
    // Lengthen the offset at a bend so the ribbon keeps its width, within reason.
    const segment = last ? d1 : d2
    const cos = Math.max(0.5, n[0] * -segment[1] + n[1] * segment[0])
    return [n[0] / cos, n[1] / cos] as Point
  })
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point
    const b = points[i] as Point
    const na = normals[i - 1] as Point
    const nb = normals[i] as Point
    const quad = [
      world(a[0] - na[0] * halfWidth, a[1] - na[1] * halfWidth, GROUND),
      world(b[0] - nb[0] * halfWidth, b[1] - nb[1] * halfWidth, GROUND),
      world(b[0] + nb[0] * halfWidth, b[1] + nb[1] * halfWidth, GROUND),
      world(a[0] + na[0] * halfWidth, a[1] + na[1] * halfWidth, GROUND)
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const v = quad[k] as THREE.Vector3
      out.push(v.x, v.y, v.z)
    }
  }
}

const streets = (group: THREE.Group) => {
  for (const [kind, style] of Object.entries(ROAD_STYLE)) {
    const lines = context.roads[kind as keyof typeof ROAD_STYLE]
    const positions: number[] = []
    for (const line of lines) ribbon(line, style.halfWidth, positions)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    )
    // Ribbons can wind either way; their normals all point up.
    const normals = new Float32Array(positions.length)
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    style.material.side = THREE.DoubleSide
    const mesh = new THREE.Mesh(geometry, style.material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  for (const [rings, material] of [
    [context.greens, layered('#93a777', 1)],
    [context.paving, layered('#ddd6c6', 2)]
  ] as const) {
    const mesh = flat(rings, GROUND, material)
    if (mesh) group.add(mesh)
  }
}

/**
 * How far below the street plan its underside lies. Buildings and columns end at street level,
 * and from far off the depth buffer cannot tell a few centimetres apart; a metre keeps their
 * bottoms hidden behind the underside. The highest room below ground, the bus gallery, stays clear
 * under it.
 */
const UNDERSIDE_DEPTH = 1

export const buildDiorama = (): {
  slab: THREE.Group
  ground: THREE.Group
  underside: THREE.Mesh
} => {
  const slab = new THREE.Group()
  slab.name = 'slab'
  slab.add(...sides())
  slab.add(waterSections(), contactShadow())

  const width = DIORAMA.east - DIORAMA.west
  const depth = DIORAMA.north - DIORAMA.south
  const centre = (level: number) =>
    world(
      (DIORAMA.west + DIORAMA.east) / 2,
      (DIORAMA.south + DIORAMA.north) / 2,
      level
    )

  const ground = new THREE.Group()
  ground.name = 'ground'
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    materials.ground
  )
  surface.rotateX(-Math.PI / 2)
  surface.position.copy(centre(GROUND))
  surface.receiveShadow = true
  ground.add(surface)
  streets(ground)
  const water = flat(context.water, GROUND, materials.water)
  if (water) ground.add(water)

  // Faces down, so it shows only from under the slab, where it hides the city above.
  const underside = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    materials.groundUnderside
  )
  underside.name = 'underside'
  underside.rotateX(Math.PI / 2)
  underside.position.copy(centre(GROUND - UNDERSIDE_DEPTH))
  return { slab, ground, underside }
}
