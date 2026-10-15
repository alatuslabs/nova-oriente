// Sky, sunlight and shadows for one fixed afternoon sun.

import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { TRACK_BEARING_DEG } from '../model/dimensions'

/** The sun over Lisbon at 16:45 on a mid-October afternoon, degrees from true north. */
const SUN_AZIMUTH = 236
const SUN_ELEVATION = 23

const SKY_SIZE = 20_000
const LIGHT_DISTANCE = 1500

/** Unit vector toward the sun in world space (the station frame is turned by the track bearing). */
const sunDirection = (): THREE.Vector3 => {
  const az = THREE.MathUtils.degToRad(SUN_AZIMUTH - TRACK_BEARING_DEG)
  const el = THREE.MathUtils.degToRad(SUN_ELEVATION)
  return new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    -Math.cos(az) * Math.cos(el)
  )
}

/** Fits the orthographic shadow camera tightly around a box as seen from the sun. */
const fitShadowCamera = (sun: THREE.DirectionalLight, bounds: THREE.Box3) => {
  const view = new THREE.Matrix4()
    .lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0))
    .setPosition(sun.position)
    .invert()
  const box = new THREE.Box3()
  const { min, max } = bounds
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view))
      }
    }
  }
  const cam = sun.shadow.camera
  cam.left = box.min.x
  cam.right = box.max.x
  cam.bottom = box.min.y
  cam.top = box.max.y
  cam.near = Math.max(0.1, -box.max.z - 10)
  cam.far = -box.min.z + 10
  cam.updateProjectionMatrix()
}

/**
 * Adds sky, sun and fill light to the scene. `shadowBounds` is the world-space box the
 * shadow map covers.
 */
export const addEnvironment = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  shadowBounds: THREE.Box3
): void => {
  const dir = sunDirection()

  const sky = new Sky()
  sky.scale.setScalar(SKY_SIZE)
  const u = sky.material.uniforms
  if (u.turbidity) u.turbidity.value = 3.2
  if (u.rayleigh) u.rayleigh.value = 2
  if (u.mieCoefficient) u.mieCoefficient.value = 0.004
  if (u.mieDirectionalG) u.mieDirectionalG.value = 0.82
  u.sunPosition?.value.copy(dir)

  // Reflections in the glass come from the same sky.
  const envScene = new THREE.Scene()
  envScene.add(sky)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
    envScene
  ).texture
  scene.environmentIntensity = 0.22

  const sun = new THREE.DirectionalLight('#fff0dc', 3.4)
  const centre = shadowBounds.getCenter(new THREE.Vector3())
  sun.target.position.copy(centre)
  sun.position.copy(centre).addScaledVector(dir, LIGHT_DISTANCE)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.35
  fitShadowCamera(sun, shadowBounds)

  const fill = new THREE.HemisphereLight('#d2dfea', '#b9ad98', 0.3)

  scene.add(sky, sun, sun.target, fill)
  scene.fog = new THREE.FogExp2('#e0e5e8', 0.00021)
  renderer.toneMappingExposure = 0.68
}
