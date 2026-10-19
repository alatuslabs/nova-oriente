// The ground of the square: the DGT terrain model, with the OSM street surfaces drawn on it.

import context from '@nova-oriente/context/context.json'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { groundCeiling } from '@nova-oriente/model/earthworks'
import type { PlanPoint } from '@nova-oriente/model/layout'
import * as THREE from 'three'
import { toPoints, world } from './frame'

/** The terrain model reads 0 over the Tagus and its docks, so the water lies at 0. */
export const WATER = 0
/** Decorative, not a survey of the river bed. */
export const RIVERBED = WATER - 9

const { step, columns, rows, decimetres } = context.terrain

const nodeX = (i: number) => DIORAMA.west + i * step
const nodeS = (j: number) => DIORAMA.south + j * step

/** The surveyed levels, and the same levels where the works cut the ground down. */
const surveyed = decimetres.map((v) => (v === null ? null : v / 10))
const built = surveyed.map((level, k) => {
  if (level === null) return null
  const ceiling = groundCeiling(
    nodeX(k % columns),
    nodeS(Math.floor(k / columns))
  )
  return ceiling === null ? level : Math.min(level, ceiling)
})

/** Terrain level at grid node (i, j), or null over the water. */
const nodeOf =
  (levels: (number | null)[]) =>
  (i: number, j: number): number | null => {
    const ci = Math.max(0, Math.min(columns - 1, i))
    const cj = Math.max(0, Math.min(rows - 1, j))
    return levels[cj * columns + ci] ?? null
  }
const node = nodeOf(built)

const sample =
  (at: (i: number, j: number) => number | null) =>
  (x: number, s: number, overWater = WATER): number => {
    const u = (x - DIORAMA.west) / step
    const v = (s - DIORAMA.south) / step
    const i = Math.floor(u)
    const j = Math.floor(v)
    const fu = u - i
    const fv = v - j
    const corners = [
      [at(i, j), (1 - fu) * (1 - fv)],
      [at(i + 1, j), fu * (1 - fv)],
      [at(i, j + 1), (1 - fu) * fv],
      [at(i + 1, j + 1), fu * fv]
    ] as const
    return corners.reduce(
      (sum, [level, w]) => sum + (level ?? overWater) * w,
      0
    )
  }

/**
 * Ground level at a plan point after the works, linear between grid nodes, with water nodes at
 * `overWater`.
 */
export const terrainAt = sample(node)

/** Ground level at a plan point before the works, as surveyed. */
export const surveyedAt = sample(nodeOf(surveyed))

const ROADS = {
  path: { halfWidth: 1.2, color: '#e6dfd0' },
  service: { halfWidth: 2.2, color: '#77797c' },
  minor: { halfWidth: 3.6, color: '#6a6c70' },
  major: { halfWidth: 5.5, color: '#5c5e62' }
} as const
const GROUND_COLOR = '#cbc4b4'
const GREEN = '#93a777'
const PAVING = '#ddd6c6'
/** Pixels per metre of the street texture. */
const TEXTURE_SCALE = 3

/** The OSM street surfaces drawn from above, in the order they cover each other. */
const streetTexture = (): THREE.CanvasTexture => {
  const width = DIORAMA.east - DIORAMA.west
  const depth = DIORAMA.north - DIORAMA.south
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * TEXTURE_SCALE)
  canvas.height = Math.round(depth * TEXTURE_SCALE)
  const g = canvas.getContext('2d')
  if (g) {
    const px = ([x, s]: PlanPoint): [number, number] => [
      (x - DIORAMA.west) * TEXTURE_SCALE,
      (DIORAMA.north - s) * TEXTURE_SCALE
    ]
    const fill = (rings: number[][][], color: string) => {
      g.fillStyle = color
      for (const ring of rings) {
        g.beginPath()
        toPoints(ring).forEach((p, k) => {
          const [u, v] = px(p)
          if (k === 0) g.moveTo(u, v)
          else g.lineTo(u, v)
        })
        g.closePath()
        g.fill()
      }
    }
    g.fillStyle = GROUND_COLOR
    g.fillRect(0, 0, canvas.width, canvas.height)
    fill(context.greens, GREEN)
    fill(context.paving, PAVING)
    g.lineCap = 'round'
    g.lineJoin = 'round'
    for (const [kind, { halfWidth, color }] of Object.entries(ROADS)) {
      g.strokeStyle = color
      g.lineWidth = 2 * halfWidth * TEXTURE_SCALE
      for (const line of context.roads[kind as keyof typeof ROADS]) {
        g.beginPath()
        toPoints(line).forEach((p, k) => {
          const [u, v] = px(p)
          if (k === 0) g.moveTo(u, v)
          else g.lineTo(u, v)
        })
        g.stroke()
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** A grid over the square at the terrain nodes, `offset` metres off the terrain. */
const terrainGeometry = (offset: number): THREE.BufferGeometry => {
  const positions: number[] = []
  const uvs: number[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = Math.min(DIORAMA.east, nodeX(i))
      const s = Math.min(DIORAMA.north, nodeS(j))
      const v = world(x, s, (node(i, j) ?? RIVERBED) + offset)
      positions.push(v.x, v.y, v.z)
      uvs.push(
        (x - DIORAMA.west) / (DIORAMA.east - DIORAMA.west),
        (s - DIORAMA.south) / (DIORAMA.north - DIORAMA.south)
      )
    }
  }
  const index: number[] = []
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const a = j * columns + i
      const b = a + 1
      const c = a + columns
      const d = c + 1
      // North is -z, so this winding faces up.
      index.push(a, b, d, a, d, c)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export const groundMaterial = new THREE.MeshStandardMaterial({ roughness: 1 })

/** The terrain with its street surfaces. */
export const buildTerrain = (): THREE.Mesh => {
  groundMaterial.map = streetTexture()
  const mesh = new THREE.Mesh(terrainGeometry(0), groundMaterial)
  mesh.receiveShadow = true
  return mesh
}

/**
 * How far below the terrain its underside lies. Buildings and columns end at the terrain, and
 * from far off the depth buffer cannot tell a few centimetres apart, so a metre keeps their
 * bottoms behind the underside.
 */
const UNDERSIDE_DEPTH = 1

/** The terrain seen from below, facing down, so it hides the city above. */
export const buildUnderside = (material: THREE.Material): THREE.Mesh => {
  const geometry = terrainGeometry(-UNDERSIDE_DEPTH)
  const index = geometry.getIndex()
  if (index) {
    const flipped = Array.from(index.array)
    for (let k = 0; k < flipped.length; k += 3) {
      const b = flipped[k + 1] ?? 0
      flipped[k + 1] = flipped[k + 2] ?? 0
      flipped[k + 2] = b
    }
    geometry.setIndex(flipped)
    geometry.computeVertexNormals()
  }
  return new THREE.Mesh(geometry, material)
}
