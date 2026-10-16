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

type Label = { anchor: THREE.Vector3; el: HTMLElement; centred: boolean }

/** Where the floor marks stand: just off the south-east corner of the Metro box. */
const FLOOR_MARKS_X = -24
const FLOOR_MARKS_S = -76

export class Annotations {
  readonly group = new THREE.Group()
  private readonly dimensionLines: THREE.LineSegments
  private readonly floorLines: THREE.LineSegments
  private readonly labels: Label[] = []
  private readonly floorLabels: Label[] = []
  private readonly points: number[] = []
  private readonly projected = new THREE.Vector3()

  constructor(private readonly layer: HTMLElement) {
    this.group.name = 'annotations'
    const xO = rowX('O')
    const xP = rowX('P')
    const xT = rowX('T')
    const newEnd = NEW_TREE_RANGE * MODULE + OVERHANG_ALONG
    const oldEnd = EXISTING_TREE_RANGE * MODULE + OVERHANG_ALONG

    this.dimension(
      world(xO - 12, -ARCH_HALF_SPAN, PLATFORM),
      world(xO - 12, ARCH_HALF_SPAN, PLATFORM),
      `${metres(2 * ARCH_HALF_SPAN)} m arch span, axes 01 to 08`
    )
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

    this.dimension(
      world(xO, -2 * MODULE, PLATFORM + 7),
      world(xP, -2 * MODULE, PLATFORM + 7),
      `${metres(MODULE)} m tree grid`
    )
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
    this.dimension(
      world(xP - HALF_MODULE, -3 * MODULE - HALF_MODULE, ROOF_TOP + 0.4),
      world(xP + HALF_MODULE, -3 * MODULE - HALF_MODULE, ROOF_TOP + 0.4),
      `${metres(MODULE)} m roof module`
    )

    this.dimensionLines = this.lines(this.points.splice(0))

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
    into.push({ anchor, el, centred: kind === 'dimension' })
  }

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
    this.dimensionLines.visible = visible
  }

  setFloorsVisible(visible: boolean): void {
    this.floorLines.visible = visible
  }

  /** Cached, because reading a label's size forces a layout. */
  private readonly sizes = new Map<HTMLElement, { w: number; h: number }>()

  private sizeOf(el: HTMLElement) {
    const known = this.sizes.get(el)
    if (known) return known
    // A hidden label measures zero, so it has to show once to be measured.
    el.hidden = false
    const size = { w: el.offsetWidth, h: el.offsetHeight }
    if (size.w > 0) this.sizes.set(el, size)
    return size
  }

  /**
   * Labels defined earlier win: one that would overlap a label already placed stays hidden.
   */
  update(camera: THREE.Camera, width: number, height: number): void {
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = []
    const shown = new Set<HTMLElement>()
    const candidates = [
      ...(this.floorLines.visible ? this.floorLabels : []),
      ...(this.dimensionLines.visible ? this.labels : [])
    ]
    for (const { anchor, el, centred } of candidates) {
      this.projected.copy(anchor).project(camera)
      const onScreen =
        this.projected.z < 1 &&
        Math.abs(this.projected.x) < 1 &&
        Math.abs(this.projected.y) < 1
      if (!onScreen) continue
      const x = ((this.projected.x + 1) / 2) * width
      const y = ((1 - this.projected.y) / 2) * height
      const { w, h } = this.sizeOf(el)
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
      if (clipped || overlaps) continue
      placed.push(rect)
      shown.add(el)
      const transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      if (el.style.transform !== transform) el.style.transform = transform
    }
    // Setting hidden on every label every frame would restyle the whole label layer each frame.
    for (const { el } of [...this.labels, ...this.floorLabels]) {
      const hidden = !shown.has(el)
      if (el.hidden !== hidden) el.hidden = hidden
    }
  }
}
