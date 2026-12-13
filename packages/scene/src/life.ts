import { type PlanPoint, railLevel } from '@nova-oriente/model/layout'
import { segments } from '@nova-oriente/model/polygon'
import * as THREE from 'three'
import { carriageShadow } from './contact'
import { world } from './frame'
import { carriageMaterial, type Livery } from './train-material'

const BODY_HEIGHT = 3.3
const BODY_WIDTH = 2.9
const FLOOR = 0.95
const NOSE = 11
const CAR_GAP = 0.6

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
  geometry.rotateY(Math.PI / 2)
  geometry.translate(-(BODY_WIDTH - 0.5) / 2, 0, 0)
  return geometry
}

type Leg = { a: PlanPoint; b: PlanPoint; start: number; length: number }

export class Route {
  private readonly legs: Leg[]

  constructor(points: PlanPoint[]) {
    let start = 0
    this.legs = segments(points).map(([a, b]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const leg = { a, b, start, length }
      start += length
      return leg
    })
    if (this.legs.length === 0) throw new Error('a route needs two points')
  }

  at(distance: number): PlanPoint {
    const leg =
      this.legs.find((l) => l.start + l.length >= distance) ?? this.legs.at(-1)
    if (!leg) throw new Error('a route needs two points')
    const { a, b } = leg
    const t = (distance - leg.start) / (leg.length || 1)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }

  distanceAtS(s: number): number {
    for (const { a, b, start, length } of this.legs) {
      if ((a[1] - s) * (b[1] - s) <= 0 && a[1] !== b[1])
        return start + (length * (s - a[1])) / (b[1] - a[1])
    }
    throw new Error(`route never reaches s = ${s}`)
  }
}

export const straightRoute = (x: number): Route =>
  new Route([
    [x, -1000],
    [x, 1000]
  ])

export class Train {
  readonly group = new THREE.Group()
  private readonly cars: THREE.Group[] = []

  constructor(
    count: number,
    private readonly carLength: number,
    livery: Livery,
    private readonly levelAt: (s: number) => number = railLevel,
    castShadow = true
  ) {
    const middle = carGeometry(carLength, false)
    const nose = carGeometry(carLength, true)
    const bodyMaterials = {
      front: carriageMaterial(livery, carLength, NOSE, 'front'),
      rear: carriageMaterial(livery, carLength, NOSE, 'rear'),
      middle: carriageMaterial(livery, carLength, NOSE, 'middle')
    }
    const underframe = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, FLOOR - 0.25, carLength - 3),
      new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.8 })
    )
    underframe.position.set(0, -(FLOOR - 0.25) / 2, -carLength / 2)
    const contact = carriageShadow(BODY_WIDTH + 1.3, carLength + 1.4)
    contact.position.set(0, -FLOOR + 0.03, -carLength / 2)
    for (let i = 0; i < count; i++) {
      const isFront = i === count - 1
      const isRear = i === 0
      const car = new THREE.Group()
      const end = isFront ? 'front' : isRear ? 'rear' : 'middle'
      const body = new THREE.Mesh(
        isFront || isRear ? nose : middle,
        bodyMaterials[end]
      )
      body.castShadow = castShadow
      body.receiveShadow = true
      car.add(body, underframe.clone(), contact.clone())
      if (isRear) {
        car.scale.z = -1
        car.position.z = -carLength
      }
      const root = new THREE.Group()
      root.add(car)
      this.cars.push(root)
      this.group.add(root)
    }
  }

  get length(): number {
    return this.cars.length * (this.carLength + CAR_GAP)
  }

  place(route: Route, rear: number): void {
    this.cars.forEach((car, i) => {
      const from = rear + i * (this.carLength + CAR_GAP)
      const [x0, s0] = route.at(from)
      const [x1, s1] = route.at(from + this.carLength)
      car.position.copy(world(x0, s0, this.levelAt(s0) + FLOOR))
      car.rotation.y = Math.atan2(-(x1 - x0), s1 - s0)
    })
  }
}

export const arrivalCycle = (stop: number, from: number, to: number) => {
  const speed = 25
  const brakeDistance = 420
  const decel = speed ** 2 / (2 * brakeDistance)
  const brake = speed / decel
  const dwell = 22
  const pause = 8
  const runIn = (stop - brakeDistance - from) / speed
  const runOut = (to - stop - brakeDistance) / speed
  const period = runIn + 2 * brake + dwell + runOut + pause
  const offset = runIn + brake - 15
  return (t: number): number => {
    let u = (t + offset) % period
    if (u < runIn) return from + speed * u
    u -= runIn
    if (u < brake) return stop - brakeDistance + speed * u - (decel * u * u) / 2
    u -= brake
    if (u < dwell) return stop
    u -= dwell
    if (u < brake) return stop + (decel * u * u) / 2
    u -= brake
    if (u < runOut) return stop + brakeDistance + speed * u
    return to
  }
}
