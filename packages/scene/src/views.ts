import { PLATFORM } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { rowX } from '@nova-oriente/model/layout'
import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CHAINS_TOP } from './annotations'
import { world } from './frame'

export type Section = {
  axis: 'across' | 'along'
  min: number
  max: number
  initial: number
}

type Perspective = { kind: 'perspective'; fov: number }
/** Orthographic views, like the drawings: the frame in metres that must fit on screen. */
type Orthographic = { kind: 'orthographic'; width: number; height: number }

type View = {
  /** Camera and target positions in the plan frame: [x, s, level]. */
  position: [number, number, number]
  target: [number, number, number]
  lens: Perspective | Orthographic
  section?: Section
}

/**
 * The drawings frame the model from its plinth up to the dimension chains over the crown. The
 * middle of that frame, where the camera looks level from, lies above the street, so a flight
 * into or out of a drawing never dips under the street plan, where the earth would turn to glass.
 */
const DRAWING_BOTTOM = DIORAMA.base - 6
const DRAWING_TOP = CHAINS_TOP + 6
const DRAWING_LEVEL = (DRAWING_BOTTOM + DRAWING_TOP) / 2
const DRAWING_HEIGHT = DRAWING_TOP - DRAWING_BOTTOM

export const VIEWS = {
  model: {
    position: [-260, -139, 114],
    target: [-48, 0, 29],
    lens: { kind: 'perspective', fov: 44 }
  },
  platform: {
    position: [rowX('O') + 2.4, 128, PLATFORM + 1.65],
    target: [rowX('O') + 3.9, 63, PLATFORM + 13],
    lens: { kind: 'perspective', fov: 57 }
  },
  cross: {
    // Off-centre to the west, where the level ruler and its labels stand beside the section.
    position: [-55, 700, DRAWING_LEVEL],
    target: [-55, 0, DRAWING_LEVEL],
    lens: { kind: 'orthographic', width: 230, height: DRAWING_HEIGHT },
    section: { axis: 'across', min: -210, max: 210, initial: 0 }
  },
  // Off-centre to the south, where the level ruler and its labels stand beside the station.
  // The cut can pass west of the new deck, so this view also gives the west elevation.
  long: {
    position: [-1200, -60, DRAWING_LEVEL],
    target: [0, -60, DRAWING_LEVEL],
    lens: { kind: 'orthographic', width: 600, height: DRAWING_HEIGHT },
    section: { axis: 'along', min: -58, max: 55, initial: rowX('O') + 3.28 }
  }
} satisfies Record<string, View>

export type ViewName = keyof typeof VIEWS

/** Clipping plane for a section: keeps the part south of (or east of) the cut. */
export const sectionPlane = (section: Section, at: number): THREE.Plane =>
  section.axis === 'across'
    ? new THREE.Plane(new THREE.Vector3(0, 0, 1), at)
    : new THREE.Plane(new THREE.Vector3(1, 0, 0), -at)

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2

const FLIGHT_MS = 1700
// A frame that takes longer, such as one that compiles shaders, advances the flight by this
// much only. Otherwise the camera jumps to the end of the flight.
const MAX_FRAME_MS = 50

type Pose = { position: THREE.Vector3; target: THREE.Vector3; fov: number }

// Each view frames a landscape screen. On a narrower screen the lens widens to keep the sides in
// view, up to a limit where the distortion becomes too large.
const REFERENCE_ASPECT = 1.3
const MAX_FOV = 70
const widen = (fov: number, aspect: number) =>
  aspect >= REFERENCE_ASPECT
    ? fov
    : Math.min(
        MAX_FOV,
        THREE.MathUtils.radToDeg(
          2 *
            Math.atan(
              (Math.tan(THREE.MathUtils.degToRad(fov) / 2) * REFERENCE_ASPECT) /
                aspect
            )
        )
      )

/**
 * A perspective camera cannot fly into an orthographic view. A long, narrow perspective lens that
 * frames the same area comes close to it.
 */
export class CameraRig {
  readonly orthographic = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 40_000)
  private active: THREE.PerspectiveCamera | THREE.OrthographicCamera
  private frame: Orthographic | null = null
  /** Field of view the current perspective view asks for, before widening. */
  private lensFov: number | null = null
  private flight: {
    from: Pose
    to: Pose
    elapsed: number
    last: number
    frame: Orthographic | null
  } | null = null

  constructor(
    readonly perspective: THREE.PerspectiveCamera,
    private readonly controls: OrbitControls
  ) {
    this.active = perspective
  }

  get camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    return this.active
  }

  get flying(): boolean {
    return this.flight !== null
  }

  resize(aspect: number): void {
    this.perspective.aspect = aspect
    this.perspective.updateProjectionMatrix()
    if (this.frame) this.fitOrthographic(this.frame, aspect)
    if (
      this.lensFov !== null &&
      !this.flight &&
      this.active === this.perspective
    ) {
      this.perspective.fov = widen(this.lensFov, aspect)
      this.perspective.updateProjectionMatrix()
    }
  }

  go(view: View, instant: boolean): void {
    // Spend the drag inertia now, or the next controls update moves the camera off the view.
    const damping = this.controls.enableDamping
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = damping
    if (this.active === this.orthographic) this.leaveOrthographic()
    const position = world(...view.position)
    const target = world(...view.target)
    const lens = view.lens
    const frame = lens.kind === 'orthographic' ? lens : null
    const fov =
      lens.kind === 'orthographic'
        ? THREE.MathUtils.radToDeg(
            2 * Math.atan(this.halfHeight(lens) / position.distanceTo(target))
          )
        : widen(lens.fov, this.perspective.aspect)
    this.lensFov = lens.kind === 'perspective' ? lens.fov : null
    const to = { position, target, fov }
    this.flight = null
    if (instant) {
      this.apply(to)
      if (frame) this.enterOrthographic(frame)
      return
    }
    this.flight = {
      from: {
        position: this.perspective.position.clone(),
        target: this.controls.target.clone(),
        fov: this.perspective.fov
      },
      to,
      elapsed: 0,
      last: performance.now(),
      frame
    }
  }

  update(now: number): void {
    if (!this.flight) return
    const { from, to, frame } = this.flight
    this.flight.elapsed += Math.min(now - this.flight.last, MAX_FRAME_MS)
    this.flight.last = now
    const t = Math.min(1, this.flight.elapsed / FLIGHT_MS)
    const e = easeInOut(t)
    // Arc upwards on long flights so the camera does not skim through the canopy.
    const lift =
      Math.sin(Math.PI * e) *
      Math.min(140, from.position.distanceTo(to.position) * 0.15)
    // Interpolate the field of view through its tangent, so framing changes evenly.
    const tan = (fov: number) => Math.tan(THREE.MathUtils.degToRad(fov) / 2)
    const fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(THREE.MathUtils.lerp(tan(from.fov), tan(to.fov), e))
    )
    this.apply({
      position: from.position
        .clone()
        .lerp(to.position, e)
        .add(new THREE.Vector3(0, lift, 0)),
      target: from.target.clone().lerp(to.target, e),
      fov
    })
    if (t >= 1) {
      this.flight = null
      if (frame) this.enterOrthographic(frame)
    }
  }

  private halfHeight(frame: Orthographic, aspect = this.perspective.aspect) {
    return Math.max(frame.height / 2, frame.width / 2 / aspect)
  }

  private fitOrthographic(frame: Orthographic, aspect: number) {
    const h = this.halfHeight(frame, aspect)
    Object.assign(this.orthographic, {
      top: h,
      bottom: -h,
      left: -h * aspect,
      right: h * aspect
    })
    this.orthographic.updateProjectionMatrix()
  }

  private enterOrthographic(frame: Orthographic) {
    this.frame = frame
    this.orthographic.position.copy(this.perspective.position)
    this.orthographic.zoom = 1
    this.fitOrthographic(frame, this.perspective.aspect)
    this.orthographic.lookAt(this.controls.target)
    this.use(this.orthographic)
  }

  private leaveOrthographic() {
    const distance = this.orthographic.position.distanceTo(this.controls.target)
    const halfHeight = this.orthographic.top / this.orthographic.zoom
    this.perspective.position.copy(this.orthographic.position)
    this.perspective.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(halfHeight / distance)
    )
    this.perspective.updateProjectionMatrix()
    this.perspective.lookAt(this.controls.target)
    this.frame = null
    this.use(this.perspective)
  }

  private use(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera) {
    this.active = camera
    this.controls.object = camera
    this.controls.update()
  }

  private apply({ position, target, fov }: Pose) {
    this.perspective.position.copy(position)
    this.controls.target.copy(target)
    this.perspective.fov = fov
    this.perspective.updateProjectionMatrix()
    this.perspective.lookAt(target)
  }
}
