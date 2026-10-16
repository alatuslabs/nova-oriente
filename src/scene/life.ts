// Trains, for scale.

import * as THREE from 'three'
import { RAIL } from '../model/dimensions'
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

type Plan = [number, number]

/** A polyline in plan that a train runs along, measured in metres from its first point. */
export class Route {
  private readonly lengths: number[] = [0]

  constructor(private readonly points: Plan[]) {
    for (let i = 1; i < points.length; i++) {
      const [ax, as] = points[i - 1] as Plan
      const [bx, bs] = points[i] as Plan
      this.lengths.push(
        (this.lengths[i - 1] ?? 0) + Math.hypot(bx - ax, bs - as)
      )
    }
  }

  get length(): number {
    return this.lengths[this.lengths.length - 1] ?? 0
  }

  /** Plan position at a distance along the route, carried on straight past either end. */
  at(distance: number): Plan {
    let i = 1
    while (i < this.points.length - 1 && (this.lengths[i] ?? 0) < distance) i++
    const [ax, as] = this.points[i - 1] as Plan
    const [bx, bs] = this.points[i] as Plan
    const start = this.lengths[i - 1] ?? 0
    const span = (this.lengths[i] ?? 0) - start || 1
    const t = (distance - start) / span
    return [ax + (bx - ax) * t, as + (bs - as) * t]
  }

  /** Distance along the route where it first reaches a given s, heading north. */
  distanceAtS(s: number): number {
    for (let i = 1; i < this.points.length; i++) {
      const [, as] = this.points[i - 1] as Plan
      const [, bs] = this.points[i] as Plan
      if ((as - s) * (bs - s) <= 0 && as !== bs) {
        const start = this.lengths[i - 1] ?? 0
        return start + (((this.lengths[i] ?? 0) - start) * (s - as)) / (bs - as)
      }
    }
    throw new Error(`route never reaches s = ${s}`)
  }
}

export const straightRoute = (x: number): Route =>
  new Route([
    [x, -1000],
    [x, 1000]
  ])

/** A train whose cars each follow the route they stand on. */
export class Train {
  readonly group = new THREE.Group()
  private readonly cars: THREE.Group[] = []

  constructor(
    count: number,
    private readonly carLength: number,
    livery: Livery,
    /** Top of rail the train stands on: the main line unless given. */
    private readonly railLevel = RAIL
  ) {
    const m = liveryMaterials(livery)
    const middle = carGeometry(carLength, false)
    const nose = carGeometry(carLength, true)
    for (let i = 0; i < count; i++) {
      const isFront = i === count - 1
      const isRear = i === 0
      // Each car runs from its rear end at the origin forward along -z.
      const car = new THREE.Group()
      const body = new THREE.Mesh(isFront || isRear ? nose : middle, m.body)
      body.castShadow = true
      body.receiveShadow = true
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
        // Mirror the rear car so its nose faces backwards.
        car.scale.z = -1
        car.position.z = -carLength
      }
      const root = new THREE.Group()
      root.add(car)
      this.cars.push(root)
      this.group.add(root)
    }
  }

  /** Puts the rear of the train at a distance along a route. */
  place(route: Route, rear: number): void {
    this.cars.forEach((car, i) => {
      const from = rear + i * (this.carLength + 0.6)
      const [x0, s0] = route.at(from)
      const [x1, s1] = route.at(from + this.carLength)
      car.position.copy(world(x0, s0, this.railLevel + FLOOR))
      car.rotation.y = Math.atan2(-(x1 - x0), s1 - s0)
    })
  }
}

/**
 * A train that runs in along a route, brakes to a stop, waits and leaves again, on a loop.
 * Returns the distance of its rear along the route for a time in seconds.
 */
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
  // Start the loop 15 s before the stop, so the page opens with the train pulling in.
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
