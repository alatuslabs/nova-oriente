// Dimension lines drawn in 3D with HTML labels, like the annotations on the drawings.

import * as THREE from 'three'
import { level, metres } from '../format'
import {
  ARCH_CROWN_TOP,
  ARCH_HALF_SPAN,
  EXISTING_TREE_RANGE,
  GROUND,
  HALF_MODULE,
  MODULE,
  NEW_TREE_RANGE,
  OVERHANG_ACROSS,
  OVERHANG_ALONG,
  PLATFORM,
  ROOF_LOW,
  ROOF_TOP
} from '../model/dimensions'
import { rowX } from '../model/layout'
import { FLOORS } from '../model/underground'
import { world } from './frame'
import { ACCENT } from './materials'

type Label = { anchor: THREE.Vector3; el: HTMLElement }

/** Where the floor marks stand: just off the south-east corner of the Metro box. */
const FLOOR_MARKS_X = -24
const FLOOR_MARKS_S = -76

export class Annotations {
  readonly group = new THREE.Group()
  private readonly dimensionLines: THREE.LineSegments
  private readonly floorLines: THREE.LineSegments
  private readonly labels: Label[] = []
  private readonly floorLabels: Label[] = []
  private dimensionsOn = true
  private floorsOn = false
  private readonly points: number[] = []
  private readonly projected = new THREE.Vector3()

  constructor(private readonly layer: HTMLElement) {
    this.group.name = 'annotations'
    const xO = rowX('O')
    const xP = rowX('P')
    const xT = rowX('T')
    const newEnd = NEW_TREE_RANGE * MODULE + OVERHANG_ALONG
    const oldEnd = EXISTING_TREE_RANGE * MODULE + OVERHANG_ALONG

    // Along the west side, at platform level: the arch span between its springings.
    this.dimension(
      world(xO - 12, -ARCH_HALF_SPAN, PLATFORM),
      world(xO - 12, ARCH_HALF_SPAN, PLATFORM),
      `${metres(2 * ARCH_HALF_SPAN)} m arch span, axes 01 to 08`
    )
    // Crown and canopy heights, measured up from the platform.
    this.dimension(
      world(xO - 6, 0, PLATFORM),
      world(xO - 6, 0, ARCH_CROWN_TOP),
      `${metres(ARCH_CROWN_TOP - PLATFORM)} m to the crown`,
      `${level(ARCH_CROWN_TOP)} crown`
    )
    this.dimension(
      world(xO - OVERHANG_ACROSS - 3, -150, PLATFORM),
      world(xO - OVERHANG_ACROSS - 3, -150, ROOF_TOP),
      `${metres(ROOF_TOP - PLATFORM)} m to the roof corners`,
      `${level(ROOF_TOP)} roof corners`
    )
    this.levelMark(
      world(xO, -150, ROOF_LOW),
      `${level(ROOF_LOW)} roof low point at each trunk`
    )
    this.levelMark(
      world(xO - 4.5, -175, PLATFORM),
      `${level(PLATFORM)} platforms`
    )
    this.levelMark(world(xO - 20, -175, GROUND), `${level(GROUND)} street`)

    // The tree grid, between the two new rows.
    this.dimension(
      world(xO, -2 * MODULE, PLATFORM + 7),
      world(xP, -2 * MODULE, PLATFORM + 7),
      `${metres(MODULE)} m tree grid`
    )
    // Canopy lengths: the new rows and the 1998 roof.
    this.dimension(
      world(xO - OVERHANG_ACROSS - 3, -newEnd, ROOF_TOP + 1),
      world(xO - OVERHANG_ACROSS - 3, newEnd, ROOF_TOP + 1),
      `${metres(2 * newEnd)} m of canopy over the new platforms`
    )
    this.dimension(
      world(xT + OVERHANG_ACROSS + 3, -oldEnd, ROOF_TOP + 1),
      world(xT + OVERHANG_ACROSS + 3, oldEnd, ROOF_TOP + 1),
      `${metres(2 * oldEnd)} m, the 1998 roof`
    )
    this.dimension(
      world(xO - OVERHANG_ACROSS, -oldEnd - 6, ROOF_TOP + 1),
      world(xT + OVERHANG_ACROSS, -oldEnd - 6, ROOF_TOP + 1),
      `${metres(5 * MODULE + 2 * OVERHANG_ACROSS)} m across six rows`
    )
    // The roof module itself.
    this.dimension(
      world(xP - HALF_MODULE, -3 * MODULE - HALF_MODULE, ROOF_TOP + 0.4),
      world(xP + HALF_MODULE, -3 * MODULE - HALF_MODULE, ROOF_TOP + 0.4),
      `${metres(MODULE)} m roof module`
    )

    this.dimensionLines = this.lines(this.points.splice(0))

    // The seven floors of the station, from the train platforms down to the Metro (guide).
    for (const { floor, level: z, use } of FLOORS) {
      const p = world(FLOOR_MARKS_X, FLOOR_MARKS_S, z)
      this.segment(p.clone().add(new THREE.Vector3(-4, 0, 0)), p)
      this.label(
        p.clone(),
        `${level(z)} floor ${floor}, ${use}`,
        'level',
        this.floorLabels
      )
    }
    this.floorLines = this.lines(this.points.splice(0))
    this.floorLines.visible = false
    this.group.add(this.dimensionLines, this.floorLines)
  }

  private lines(points: number[]): THREE.LineSegments {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(points, 3)
    )
    const lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: ACCENT,
        depthTest: false,
        transparent: true
      })
    )
    lines.renderOrder = 10
    return lines
  }

  private segment(a: THREE.Vector3, b: THREE.Vector3) {
    this.points.push(a.x, a.y, a.z, b.x, b.y, b.z)
  }

  private label(
    anchor: THREE.Vector3,
    text: string,
    kind: 'dimension' | 'level',
    into: Label[] = this.labels
  ) {
    const el = document.createElement('div')
    el.className = `annotation annotation-${kind}`
    el.textContent = text
    el.hidden = true
    this.layer.append(el)
    into.push({ anchor, el })
  }

  /** A dimension line with end ticks, labelled at its middle (and optionally at its end). */
  private dimension(
    a: THREE.Vector3,
    b: THREE.Vector3,
    text: string,
    endText?: string
  ) {
    this.segment(a, b)
    const along = new THREE.Vector3().subVectors(b, a).normalize()
    const tick =
      Math.abs(along.y) > 0.9
        ? new THREE.Vector3(1.6, 0, 0)
        : new THREE.Vector3(0, 1.6, 0)
    for (const p of [a, b]) {
      this.segment(p.clone().sub(tick), p.clone().add(tick))
    }
    this.label(
      new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
      text,
      'dimension'
    )
    if (endText) this.label(b.clone(), endText, 'level')
  }

  private levelMark(p: THREE.Vector3, text: string) {
    this.segment(
      p.clone().add(new THREE.Vector3(-3, 0, 0)),
      p.clone().add(new THREE.Vector3(3, 0, 0))
    )
    this.label(p.clone(), text, 'level')
  }

  setVisible(visible: boolean): void {
    this.dimensionsOn = visible
    this.dimensionLines.visible = visible
  }

  /** Floor marks show while the underground is on view. */
  setFloorsVisible(visible: boolean): void {
    this.floorsOn = visible
    this.floorLines.visible = visible
  }

  /** Label sizes in pixels, measured once the web font has loaded. */
  private readonly sizes = new Map<HTMLElement, { w: number; h: number }>()

  forgetSizes(): void {
    this.sizes.clear()
  }

  private sizeOf(el: HTMLElement) {
    const known = this.sizes.get(el)
    if (known) return known
    const size = { w: el.offsetWidth, h: el.offsetHeight }
    if (size.w > 0) this.sizes.set(el, size)
    return size
  }

  /**
   * Moves the HTML labels to where their anchors land on screen. Labels are placed in the
   * order they were defined; one that would overlap a label already placed stays hidden.
   */
  update(camera: THREE.Camera, width: number, height: number): void {
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = []
    for (const { el } of [...this.labels, ...this.floorLabels]) el.hidden = true
    const shown = [
      ...(this.floorsOn ? this.floorLabels : []),
      ...(this.dimensionsOn ? this.labels : [])
    ]
    for (const { anchor, el } of shown) {
      this.projected.copy(anchor).project(camera)
      const onScreen =
        this.projected.z < 1 &&
        Math.abs(this.projected.x) < 1 &&
        Math.abs(this.projected.y) < 1
      if (!onScreen) {
        el.hidden = true
        continue
      }
      const x = ((this.projected.x + 1) / 2) * width
      const y = ((1 - this.projected.y) / 2) * height
      el.hidden = false
      const { w, h } = this.sizeOf(el)
      const centred = el.classList.contains('annotation-dimension')
      const x0 = centred ? x - w / 2 : x + 11
      const rect = {
        x0: x0 - 4,
        y0: y - h / 2 - 3,
        x1: x0 + w + 4,
        y1: y + h / 2 + 3
      }
      const clipped =
        rect.x0 < 0 || rect.x1 > width || rect.y0 < 0 || rect.y1 > height
      const overlaps = placed.some(
        (r) =>
          rect.x0 < r.x1 && rect.x1 > r.x0 && rect.y0 < r.y1 && rect.y1 > r.y0
      )
      el.hidden = clipped || overlaps
      if (el.hidden) continue
      placed.push(rect)
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    }
  }
}
