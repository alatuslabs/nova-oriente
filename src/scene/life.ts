// Trains and people, for scale.

import * as THREE from 'three'
import {
  MODULE,
  PLATFORM,
  PLATFORM_WIDTH,
  RAIL,
  ROWS
} from '../model/dimensions'
import { rowX } from '../model/layout'
import { world } from './frame'

const BODY_HEIGHT = 3.3
const BODY_WIDTH = 2.9
const FLOOR = 0.95
const NOSE = 11

type Livery = { body: string; band: string; stripe: string }

const liveryMaterials = (l: Livery) => ({
  body: new THREE.MeshStandardMaterial({
    color: l.body,
    roughness: 0.35,
    metalness: 0.2
  }),
  band: new THREE.MeshStandardMaterial({
    color: l.band,
    roughness: 0.15,
    metalness: 0.5
  }),
  stripe: new THREE.MeshStandardMaterial({ color: l.stripe, roughness: 0.5 }),
  under: new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.8 })
})

/** Side profile of a car, extruded across its width. Nose cars taper over their front. */
const carGeometry = (length: number, nose: boolean): THREE.BufferGeometry => {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  if (nose) {
    shape.lineTo(length - 1.2, 0)
    shape.quadraticCurveTo(length, 0.1, length, 0.9)
    shape.bezierCurveTo(
      length - 2,
      2.6,
      length - NOSE + 2,
      BODY_HEIGHT,
      length - NOSE,
      BODY_HEIGHT
    )
  } else {
    shape.lineTo(length, 0)
    shape.lineTo(length, BODY_HEIGHT)
  }
  shape.lineTo(0, BODY_HEIGHT)
  shape.lineTo(0, 0)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: BODY_WIDTH - 0.5,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.25,
    bevelSegments: 3,
    curveSegments: 10
  })
  // Shape x runs along the track (north), shape y up, extrusion across: centre it on the track.
  geometry.rotateY(Math.PI / 2)
  geometry.translate(-(BODY_WIDTH - 0.5) / 2, 0, 0)
  return geometry
}

/** A train standing on the track at x, rear end at s, running north. */
export const buildTrain = (
  cars: number,
  carLength: number,
  livery: Livery
): THREE.Group => {
  const m = liveryMaterials(livery)
  const train = new THREE.Group()
  const middle = carGeometry(carLength, false)
  const nose = carGeometry(carLength, true)
  for (let i = 0; i < cars; i++) {
    const isFront = i === cars - 1
    const isRear = i === 0
    const body = new THREE.Mesh(isFront || isRear ? nose : middle, m.body)
    body.castShadow = true
    body.receiveShadow = true
    const car = new THREE.Group()
    car.add(body)
    // Window band and livery stripe, kept clear of the nose taper.
    const bandStart = 0.6
    const bandEnd = isFront || isRear ? carLength - NOSE : carLength - 0.6
    const span = bandEnd - bandStart
    for (const [mat, y0, y1] of [
      [m.band, 1.45, 2.35],
      [m.stripe, 0.85, 1.05]
    ] as const) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(BODY_WIDTH + 0.04, y1 - y0, span),
        mat
      )
      strip.position.set(0, (y0 + y1) / 2, -(bandStart + span / 2))
      car.add(strip)
    }
    const under = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, FLOOR - 0.25, carLength - 3),
      m.under
    )
    under.position.set(0, -(FLOOR - 0.25) / 2, -carLength / 2)
    car.add(under)
    if (isRear) {
      // Mirror the rear car so its nose faces south.
      car.scale.z = -1
      car.position.z = -carLength
    }
    car.position.z += -i * (carLength + 0.6)
    train.add(car)
  }
  train.position.y = RAIL + FLOOR
  return train
}

export const placeTrain = (
  train: THREE.Group,
  x: number,
  rearS: number
): void => {
  const p = world(x, rearS, train.position.y)
  train.position.set(p.x, p.y, p.z)
}

/** Deterministic random numbers, so the crowd stands in the same places on every load. */
const mulberry32 = (seed: number) => {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CLOTHES = [
  '#2f3b4c',
  '#7a3e3a',
  '#c9b48a',
  '#3f5a48',
  '#e6e2da',
  '#5c5f66',
  '#8b6f9e',
  '#bb5a2e'
]

export const buildPeople = (perPlatform: number): THREE.InstancedMesh => {
  const random = mulberry32(1998)
  const geometry = new THREE.CapsuleGeometry(0.24, 1.22, 3, 8)
  const material = new THREE.MeshStandardMaterial({ roughness: 0.8 })
  const mesh = new THREE.InstancedMesh(
    geometry,
    material,
    ROWS.length * perPlatform
  )
  const color = new THREE.Color()
  let i = 0
  for (const row of ROWS) {
    const x0 = rowX(row)
    let placed = 0
    while (placed < perPlatform) {
      const s = (random() - 0.5) * 240
      const x = x0 + (random() - 0.5) * (PLATFORM_WIDTH - 2.4)
      // Keep clear of the trunks on the platform centre line.
      const nearTrunk =
        Math.abs(x - x0) < 1.4 &&
        Math.abs(s - Math.round(s / MODULE) * MODULE) < 1.6
      if (nearTrunk) continue
      const height = 1.55 + random() * 0.35
      const p = world(x, s, PLATFORM + height / 2)
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().makeScale(1, height / 1.7, 1).setPosition(p)
      )
      mesh.setColorAt(
        i,
        color.set(CLOTHES[Math.floor(random() * CLOTHES.length)] ?? '#555')
      )
      i++
      placed++
    }
  }
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/**
 * A suburban train that runs in, stops at the platform and leaves again, on a loop.
 * Returns the along-track position of its rear for a time in seconds.
 */
export const arrivalCycle = (stopRearS: number) => {
  const approach = 420
  const speed = 22
  const decel = speed ** 2 / (2 * approach)
  const brake = speed / decel
  const dwell = 22
  const away = 6
  const period = 2 * brake + dwell + away
  return (t: number): number => {
    const u = t % period
    if (u < brake) return stopRearS - approach + speed * u - (decel * u * u) / 2
    if (u < brake + dwell) return stopRearS
    const v = u - brake - dwell
    if (v < brake) return stopRearS + (decel * v * v) / 2
    return stopRearS + 2000
  }
}
