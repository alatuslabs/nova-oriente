// The ground of the square: the DGT terrain model, with the OSM street surfaces drawn on it.

import context from '@nova-oriente/context/context.json'
import { BUS_BAYS, BUS_TERMINAL } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { terrainLevel } from '@nova-oriente/model/earthworks'
import type { PlanPoint } from '@nova-oriente/model/layout'
import * as THREE from 'three'
import { toPoints, world } from './frame'
import { shade } from './shading'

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
  return terrainLevel(nodeX(k % columns), nodeS(Math.floor(k / columns)), level)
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
    const a = at(i, j) ?? overWater
    const b = at(i + 1, j) ?? overWater
    const c = at(i, j + 1) ?? overWater
    const d = at(i + 1, j + 1) ?? overWater
    return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv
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

/** A100, level 0. The proposed forecourt replaces the existing OSM service roads. */
const busForecourt = (g: CanvasRenderingContext2D) => {
  g.save()
  g.translate(-DIORAMA.west * TEXTURE_SCALE, DIORAMA.north * TEXTURE_SCALE)
  g.scale(TEXTURE_SCALE, -TEXTURE_SCALE)
  g.fillStyle = ROADS.service.color
  g.beginPath()
  g.moveTo(-179, -57)
  g.lineTo(-108, -59)
  g.lineTo(-108, -72)
  g.lineTo(-57, -74)
  g.lineTo(-57, 72)
  g.lineTo(-108, 68)
  g.lineTo(-108, 59)
  g.lineTo(-179, 56)
  g.fill()
  const { fork } = BUS_TERMINAL
  g.fillStyle = PAVING
  for (const { x, island, outerFork } of BUS_BAYS) {
    g.beginPath()
    if (outerFork) {
      g.roundRect(x - 5, -island, 10, 2 * island, 5)
    } else {
      g.moveTo(x - 5, -fork)
      g.lineTo(x - 5, fork)
      g.lineTo(x - 2.6, island - 2.6)
      g.arc(x, island - 2.6, 2.6, Math.PI, 0, true)
      g.lineTo(x + 5, fork)
      g.lineTo(x + 5, -fork)
      g.lineTo(x + 2.6, 2.6 - island)
      g.arc(x, 2.6 - island, 2.6, 0, -Math.PI, true)
    }
    g.fill()
    if (!outerFork) {
      for (const side of [-1, 1]) {
        for (let s = island + 0.5; s < 56; s += 1)
          g.fillRect(x - 2.5, side * s, 5, side * 0.5)
      }
    }
  }
  g.restore()
}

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
    busForecourt(g)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const terrainGeometry = (): THREE.BufferGeometry => {
  const positions: number[] = []
  const uvs: number[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = Math.min(DIORAMA.east, nodeX(i))
      const s = Math.min(DIORAMA.north, nodeS(j))
      const v = world(x, s, node(i, j) ?? RIVERBED)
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

/** The terrain with its street surfaces. */
export const buildTerrain = (aoMap: THREE.Texture): THREE.Mesh => {
  const material = shade(
    new THREE.MeshStandardMaterial({
      roughness: 0.96,
      aoMap,
      map: streetTexture()
    }),
    {
      grain: { size: 3.5, amount: 0.05 },
      lamp: { color: '#ffd9a8', fromBelow: 0, fromAbove: 0.55, around: 0 }
    }
  )
  const mesh = new THREE.Mesh(terrainGeometry(), material)
  mesh.receiveShadow = true
  return mesh
}
