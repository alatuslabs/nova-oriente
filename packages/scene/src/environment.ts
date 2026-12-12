import { TRACK_BEARING_DEG } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import * as THREE from 'three'
import { world } from './frame'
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
  light: { azimuth: 247.5, elevation: 12.8, color: '#ffdaae', intensity: 4.3 },
  fill: { sky: '#9abef7', ground: '#dfb991', intensity: 0.67 },
  sky: {
    zenith: '#3f72b5',
    horizon: '#d6e5f1',
    ground: '#9399a1',
    halo: '#ffae62',
    disc: '#fff4e0'
  },
  environment: 0.26,
  exposure: 1.03
}

/** A moon high in the south-east. Its place follows no date. */
const NIGHT: Look = {
  light: { azimuth: 140, elevation: 38, color: '#a8bdf0', intensity: 0.45 },
  fill: { sky: '#536fa0', ground: '#463933', intensity: 0.65 },
  sky: {
    zenith: '#050a17',
    horizon: '#344563',
    ground: '#20293e',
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
  const box = bounds.clone().applyMatrix4(view)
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

export class Lighting {
  private readonly sun = new THREE.DirectionalLight()
  private readonly fill = new THREE.HemisphereLight()
  private readonly haze = new THREE.Fog(0)
  private readonly sky: SkyDome
  private readonly shadowBounds = new THREE.Box3().setFromPoints([
    world(DIORAMA.west, DIORAMA.south, DIORAMA.base),
    world(DIORAMA.east, DIORAMA.north, 80)
  ])
  private readonly centre = this.shadowBounds.getCenter(new THREE.Vector3())
  private level = -1
  private reflectedLevel = -1

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    invalidate: () => void
  ) {
    renderer.setClearColor(0x000000, 0)
    this.sky = new SkyDome(renderer, SKY_RADIUS, invalidate)
    this.sun.target.position.copy(this.centre)
    this.sun.castShadow = true
    this.sun.shadow.autoUpdate = false
    this.sun.shadow.mapSize.set(4096, 4096)
    this.sun.shadow.bias = -0.00009
    this.sun.shadow.normalBias = 0.1
    scene.fog = this.haze
    scene.add(this.sun, this.sun.target, this.fill, this.sky.mesh)
  }

  updateShadows() {
    this.sun.shadow.needsUpdate = true
  }

  restore() {
    this.scene.environment = this.sky.reflect()
    this.updateShadows()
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
    this.updateShadows()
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
    this.haze.color.copy(this.sky.colors.horizon)
    // The blurred reflection map needs fewer samples than the visible sky during a fade.
    if (
      level === 0 ||
      level === 1 ||
      Math.abs(level - this.reflectedLevel) >= 0.25
    ) {
      this.scene.environment = this.sky.reflect()
      this.reflectedLevel = level
    }
    this.scene.environmentIntensity = mix(DAY.environment, NIGHT.environment)
    this.renderer.toneMappingExposure = mix(DAY.exposure, NIGHT.exposure)
    // The lamps come on in the second half of the change.
    night.value = THREE.MathUtils.smoothstep(level, 0.4, 1)
  }

  /** Call once per frame, with the sky dome's opacity for the camera. */
  frame(camera: THREE.Camera, opacity: number, focusDistance: number): void {
    this.sky.follow(camera, opacity)
    // Keep the focus plane clear when zooming out, and omit haze in the drawings.
    this.haze.near = Math.max(12, focusDistance - 95)
    this.haze.far = this.haze.near + 670 / Math.max(0.001, opacity)
  }
}
