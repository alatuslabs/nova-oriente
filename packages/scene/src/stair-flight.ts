import * as THREE from 'three'
import { memberMatrix, world } from './frame'

export const stairFlight = (
  a: [number, number, number],
  b: [number, number, number],
  width: number
) => {
  const treads: THREE.Matrix4[] = []
  const rails: THREE.Matrix4[] = []
  const start = world(...a)
  const end = world(...b)
  const steps = Math.ceil((end.y - start.y) / 0.175)
  const rise = (end.y - start.y) / steps
  for (let i = 0; i < steps; i++) {
    const p = start.clone().lerp(end, i / steps)
    const q = start.clone().lerp(end, (i + 1) / steps)
    p.y = q.y = q.y - rise / 2
    treads.push(memberMatrix(p, q, width, rise + 0.04))
  }
  const lateral = new THREE.Vector3(
    end.z - start.z,
    0,
    start.x - end.x
  ).normalize()
  for (const side of [-1, 1]) {
    const offset = lateral.clone().multiplyScalar(side * (width / 2 - 0.08))
    const low = start.clone().add(offset)
    const high = end.clone().add(offset)
    for (let i = 0; i <= steps; i += 4) {
      const foot = low.clone().lerp(high, i / steps)
      rails.push(
        memberMatrix(foot, foot.clone().setY(foot.y + 0.95), 0.05, 0.05)
      )
    }
    low.y += 0.95
    high.y += 0.95
    rails.push(memberMatrix(low, high, 0.08, 0.08))
  }

  return { treads, rails }
}
