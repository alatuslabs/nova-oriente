import { PLATFORM } from '@nova-oriente/model/dimensions'
import { rowX } from '@nova-oriente/model/layout'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { platformContacts } from './contact'
import { InstanceBatch, unitBox, world } from './frame'
import { platformLighting } from './materials'
import { shade } from './shading'
import { terrainAt } from './terrain'

type Triple = [number, number, number]

const NAVY = '#344556'
const LEATHER = '#433a37'
const FRAME = '#697477'

const part = (
  batch: InstanceBatch,
  parent: THREE.Matrix4,
  color: string,
  position: Triple,
  size: Triple,
  tilt = 0
) => {
  const local = new THREE.Matrix4().makeRotationX(tilt)
  local.scale(new THREE.Vector3(...size)).setPosition(...position)
  batch.add(
    new THREE.Matrix4().multiplyMatrices(parent, local),
    new THREE.Color(color)
  )
}

const pose = (x: number, s: number, level: number, heading: number) =>
  new THREE.Matrix4().makeRotationY(heading).setPosition(world(x, s, level))

export const buildPassengers = (): THREE.Group => {
  const paint = shade(new THREE.MeshStandardMaterial({ roughness: 0.72 }), {
    lamp: platformLighting
  })
  const oval = new InstanceBatch(new THREE.SphereGeometry(0.5, 12, 10), paint)
  const limb = new InstanceBatch(
    new THREE.CapsuleGeometry(0.5, 1, 4, 10).scale(1, 0.5, 1),
    paint
  )
  const jacket = new InstanceBatch(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, -0.09),
        new THREE.Vector2(0.195, -0.09),
        new THREE.Vector2(0.18, 0.16),
        new THREE.Vector2(0.215, 0.4),
        new THREE.Vector2(0.195, 0.47),
        new THREE.Vector2(0.09, 0.51),
        new THREE.Vector2(0, 0.51)
      ],
      14
    ),
    paint
  )
  const rounded = new InstanceBatch(
    new RoundedBoxGeometry(1, 1, 1, 2, 0.1),
    paint
  )
  const box = new InstanceBatch(unitBox, paint)
  const contacts = platformContacts()

  const person = (
    at: THREE.Matrix4,
    coat: string,
    skin: string,
    seated = false
  ) => {
    const hip = seated ? 0.57 : 0.92
    const head = hip + 0.69
    part(jacket, at, coat, [0, hip, 0], [1, 1, 0.73])
    part(limb, at, skin, [0, hip + 0.535, 0], [0.13, 0.17, 0.13])
    part(oval, at, skin, [0, head, 0.012], [0.21, 0.28, 0.21])
    part(oval, at, LEATHER, [0, head + 0.067, -0.019], [0.218, 0.18, 0.21])
    for (const side of [-1, 1]) {
      const x = side * 0.115
      const kneeZ = seated ? 0.35 : side * 0.05
      contacts.add(
        at
          .clone()
          .multiply(
            new THREE.Matrix4()
              .makeScale(0.82, 1, 1.08)
              .setPosition(x, 0, kneeZ + 0.05)
          )
      )
      part(
        limb,
        at,
        NAVY,
        [x, (hip + 0.48) / 2, kneeZ / 2],
        [0.18, seated ? 0.45 : 0.51, 0.19],
        seated ? -1.32 : 0
      )
      part(limb, at, NAVY, [x, 0.28, kneeZ], [0.14, 0.49, 0.15])
      part(oval, at, LEATHER, [x, 0.075, kneeZ + 0.05], [0.15, 0.14, 0.26])
      part(
        limb,
        at,
        coat,
        [side * 0.237, hip + 0.19, 0.035],
        [0.135, 0.47, 0.15],
        -0.13
      )
      part(
        oval,
        at,
        skin,
        [side * 0.24, hip - 0.04, 0.065],
        [0.105, 0.15, 0.11]
      )
    }
  }

  const x = rowX('O')
  const bench = pose(x - 0.5, 115.1, PLATFORM, Math.PI / 2)
  contacts.add(bench.clone().scale(new THREE.Vector3(4.2, 1, 1.9)))
  for (const z of [-0.16, 0, 0.16]) {
    part(rounded, bench, '#986e4a', [0, 0.45, z], [2.2, 0.065, 0.14])
  }
  part(rounded, bench, '#986e4a', [0, 0.77, -0.23], [2.2, 0.24, 0.065])
  for (const foot of [-0.76, 0.76]) {
    part(box, bench, FRAME, [foot, 0.22, 0], [0.08, 0.44, 0.32])
    part(box, bench, FRAME, [foot, 0.62, -0.23], [0.065, 0.44, 0.05])
  }
  person(bench, '#8f644e', '#b58060', true)
  person(pose(x + 0.95, 120.1, PLATFORM, 1.5), '#a6563c', '#c58e70')
  person(pose(x + 1.44, 119.45, PLATFORM, -0.55), '#56746f', '#8d604e')
  const traveller = pose(x + 2, 107.8, PLATFORM, 1.8)
  person(traveller, '#526b88', '#d5a384')
  part(rounded, traveller, '#a06c39', [-0.39, 0.32, 0.02], [0.35, 0.56, 0.23])
  part(box, traveller, FRAME, [-0.39, 0.73, 0.02], [0.025, 0.28, 0.03])
  part(box, traveller, LEATHER, [-0.33, 0.87, 0.02], [0.15, 0.034, 0.04])

  for (const [px, ps, heading, coat] of [
    [-92.3, 31.4, -1, '#82704e'],
    [-92.45, 29.8, -1.6, '#537681']
  ] as const) {
    person(pose(px, ps, terrainAt(px, ps), heading), coat, '#bb896e')
  }

  const group = new THREE.Group()
  group.add(
    contacts.build(false, false),
    oval.build(),
    limb.build(),
    jacket.build(),
    rounded.build(),
    box.build()
  )
  return group
}
