import { TRACK_BEARING_DEG } from '@nova-oriente/model/dimensions'
import * as THREE from 'three'
import { night } from './shading'
import { SKY_COLORS, type SkyColor, SkyDome } from './sky'

type Look = {
  /** The sun or the moon, in degrees from true north and above the horizon. */
  light: {
    azimuth: number
    elevation: number
    color: string
    intensity: number
  }
  fill: { sky: string; ground: string; intensity: number }
  sky: Record<SkyColor, string>
  environment: number
  exposure: number
}

/**
 * The sun over Lisbon at 17:45 on 15 October, from the NOAA solar position equations. It stands
 * low in the west-south-west, so its light reaches under the roof and across the tracks.
 */
const DAY: Look = {
  light: { azimuth: 247.5, elevation: 12.8, color: '#ffd3a6', intensity: 3.4 },
  fill: { sky: '#9fb8d8', ground: '#a89a88', intensity: 0.4 },
  sky: {
    zenith: '#3f72b5',
    horizon: '#c9d7e3',
    ground: '#7a7568',
    halo: '#ffae62',
    disc: '#fff4e0'
  },
  environment: 0.32,
  exposure: 1.1
}

/** A moon high in the south-east. Its place follows no date. */
const NIGHT: Look = {
  light: { azimuth: 140, elevation: 38, color: '#a8bdf0', intensity: 0.45 },
  fill: { sky: '#33456b', ground: '#1b1712', intensity: 0.4 },
  sky: {
    zenith: '#050a17',
    horizon: '#1e2536',
    ground: '#0f0e0d',
    halo: '#2a3550',
    disc: '#c9d4ea'
  },
  environment: 0.6,
  exposure: 1.15
}

const LIGHT_DISTANCE = 2500
/** Less than the far plane of the camera. */
const SKY_RADIUS = 20_000

/** Unit vector toward a light in world space (the station frame is turned by the track bearing). */
const direction = ({ azimuth, elevation }: Look['light']): THREE.Vector3 => {
  const az = THREE.MathUtils.degToRad(azimuth - TRACK_BEARING_DEG)
  const el = THREE.MathUtils.degToRad(elevation)
  return new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    -Math.cos(az) * Math.cos(el)
  )
}

/** A tight shadow camera keeps the shadow map's texels small over the diorama. */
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

/** The sky dome is full at this camera height above the ground, in metres. */
const SKY_FULL = 80
/** The sky dome is gone at this height. Above it, the page background shows. */
const SKY_NONE = 260

/** Opacity of the sky dome for a camera this many metres above the ground. */
export const skyOpacity = (height: number): number =>
  1 - THREE.MathUtils.smoothstep(height, SKY_FULL, SKY_NONE)

/**
 * The sun or the moon, the fill light, the sky and the night lamps. `shadowBounds` is the
 * world-space box the shadow map covers.
 */
export class Lighting {
  private readonly sun = new THREE.DirectionalLight()
  private readonly fill = new THREE.HemisphereLight()
  private readonly sky: SkyDome
  private readonly centre: THREE.Vector3
  private level = -1

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly shadowBounds: THREE.Box3
  ) {
    renderer.setClearColor(0x000000, 0)
    this.sky = new SkyDome(renderer, SKY_RADIUS)
    this.centre = shadowBounds.getCenter(new THREE.Vector3())
    this.sun.target.position.copy(this.centre)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(4096, 4096)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.4
    scene.add(this.sun, this.sun.target, this.fill, this.sky.mesh)
  }

  /** Sets the light between day (0) and night (1). */
  set(level: number): void {
    if (level === this.level) return
    this.level = level
    const color = (day: string, dark: string, out: THREE.Color) =>
      out.set(day).lerp(new THREE.Color(dark), level)
    const mix = (day: number, dark: number) => day + (dark - day) * level

    const toward = direction(DAY.light)
      .lerp(direction(NIGHT.light), level)
      .normalize()
    this.sun.position.copy(this.centre).addScaledVector(toward, LIGHT_DISTANCE)
    fitShadowCamera(this.sun, this.shadowBounds)
    color(DAY.light.color, NIGHT.light.color, this.sun.color)
    this.sun.intensity = mix(DAY.light.intensity, NIGHT.light.intensity)
    color(DAY.fill.sky, NIGHT.fill.sky, this.fill.color)
    color(DAY.fill.ground, NIGHT.fill.ground, this.fill.groundColor)
    this.fill.intensity = mix(DAY.fill.intensity, NIGHT.fill.intensity)

    for (const name of SKY_COLORS) {
      color(DAY.sky[name], NIGHT.sky[name], this.sky.colors[name])
    }
    this.sky.toward.copy(toward)
    this.sky.nightfall.value = level
    this.scene.environment = this.sky.reflect()
    this.scene.environmentIntensity = mix(DAY.environment, NIGHT.environment)
    this.renderer.toneMappingExposure = mix(DAY.exposure, NIGHT.exposure)
    // The lamps come on in the second half of the change.
    night.value = THREE.MathUtils.smoothstep(level, 0.4, 1)
  }

  /** Call once per frame, with the sky dome's opacity for the camera. */
  frame(camera: THREE.Camera, skyOpacity: number): void {
    this.sky.follow(camera, skyOpacity)
  }
}
