// Camera viewpoints, the section cuts that go with two of them, and the camera flights.

import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GROUND, PLATFORM } from './model/dimensions'
import { rowX } from './model/layout'
import { world } from './scene/frame'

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
  /** Drawings leave out the buildings in front, and so do these views. */
  hideContext?: boolean
}

/**
 * The sections look level from a metre above the street, so a flight into or out of them never
 * dips under the street plan, where the earth would turn to glass.
 */
const DRAWING_LEVEL = GROUND + 1

export const VIEWS = {
  aerial: {
    // The whole diorama from its south-west corner.
    position: [-1060, -1290, 990],
    target: [90, -10, -15],
    lens: { kind: 'perspective', fov: 28 }
  },
  platform: {
    position: [rowX('P') + 3.3, -76.4, PLATFORM + 1.65],
    target: [rowX('P') + 1.2, 10, PLATFORM + 9],
    lens: { kind: 'perspective', fov: 62 }
  },
  underground: {
    // From under the slab, looking up at the Metro station, its tunnels and the gallery out
    // to the bus bays.
    position: [-195, -150, -105],
    target: [-62, -5, -2],
    lens: { kind: 'perspective', fov: 45 }
  },
  tracks: {
    position: [rowX('O') + 8.5, -258, PLATFORM + 3.2],
    target: [rowX('O') + 16, -40, 38],
    lens: { kind: 'perspective', fov: 42 }
  },
  elevation: {
    position: [1200, -14, 42],
    target: [0, -14, 42],
    lens: { kind: 'orthographic', width: 540, height: 80 },
    hideContext: true
  },
  cross: {
    // Framed from the plinth to the crown, with the Metro box below.
    position: [-30, 700, DRAWING_LEVEL],
    target: [-30, 0, DRAWING_LEVEL],
    lens: { kind: 'orthographic', width: 190, height: 145 },
    hideContext: true,
    section: { axis: 'across', min: -210, max: 210, initial: 0 }
  },
  long: {
    position: [-1200, -14, DRAWING_LEVEL],
    target: [0, -14, DRAWING_LEVEL],
    lens: { kind: 'orthographic', width: 540, height: 145 },
    hideContext: true,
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

type Pose = { position: THREE.Vector3; target: THREE.Vector3; fov: number }

// Views are framed for a landscape screen. On narrower screens the lens widens so the sides
// stay in view, up to a limit where distortion would take over.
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
 * Flies between viewpoints. Orthographic views are approached with a long, narrow perspective
 * lens that frames the same area, then swapped for the orthographic camera on arrival.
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
    start: number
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
      start: performance.now(),
      frame
    }
  }

  update(now: number): void {
    if (!this.flight) return
    const { from, to, start, frame } = this.flight
    const t = Math.min(1, (now - start) / 1700)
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

  /** Hands back to the perspective camera with a lens that frames what was on screen. */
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
