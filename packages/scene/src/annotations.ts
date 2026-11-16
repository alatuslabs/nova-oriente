import {
  ARCH_CROWN_TOP,
  ARCH_HALF_SPAN,
  MODULE,
  OVERHANG_ACROSS,
  PLATFORM,
  ROOF_LOW,
  ROOF_TOP
} from '@nova-oriente/model/dimensions'
import { level, metres } from '@nova-oriente/model/format'
import { roofEnd, rowX } from '@nova-oriente/model/layout'
import type { Locale } from '@nova-oriente/model/locale'
import { FLOORS } from '@nova-oriente/model/underground'
import * as THREE from 'three'
import { world } from './frame'
import { ACCENT } from './materials'

type Label = { anchor: THREE.Vector3; el: HTMLElement; centred: boolean }
/** Seen too end-on, a dimension is not legible. */
type Span = {
  a: THREE.Vector3
  b: THREE.Vector3
  line: THREE.LineSegments
  label: Label
}

const NEW_END = roofEnd('O')
const OLD_END = roofEnd('Q')

// Off the south-west corner of the canopy the level ruler stands clear of the station in the
// cross-section and the long section.
const RULER_X = rowX('O') - OVERHANG_ACROSS - 12
const RULER_S = -(NEW_END + 15)

/** Dimension chains run above the crown, so in the drawings they cross nothing. */
const CHAINS = [
  ARCH_CROWN_TOP + 8,
  ARCH_CROWN_TOP + 17,
  ARCH_CROWN_TOP + 26
] as const
export const CHAINS_TOP = CHAINS[2]

/** Each length arrives formatted in metres, without the unit. */
const TEXT: Record<
  Locale,
  {
    archSpan: (m: string) => string
    newCanopy: (m: string) => string
    oldRoof: (m: string) => string
    columnGrid: (m: string) => string
    acrossRows: (m: string) => string
    crown: string
    roofCorners: string
    roofLow: string
    floor: (floor: string, use: string) => string
  }
> = {
  en: {
    archSpan: (m) => `${m} m arch span, axes 01 to 08`,
    newCanopy: (m) => `${m} m of canopy over the new platforms`,
    oldRoof: (m) => `${m} m, the 1998 roof`,
    columnGrid: (m) => `${m} m column grid`,
    acrossRows: (m) => `${m} m across six rows`,
    crown: 'crown',
    roofCorners: 'roof corners',
    roofLow: 'roof at the columns',
    floor: (floor, use) => `floor ${floor}, ${use}`
  },
  pt: {
    archSpan: (m) => `arco com ${m} m de vão, eixos 01 a 08`,
    newCanopy: (m) => `${m} m de cobertura sobre os novos cais`,
    oldRoof: (m) => `${m} m, a cobertura de 1998`,
    columnGrid: (m) => `malha de pilares de ${m} m`,
    acrossRows: (m) => `${m} m de largura nas seis filas`,
    crown: 'fecho do arco',
    roofCorners: 'cantos da cobertura',
    roofLow: 'cobertura junto aos pilares',
    floor: (floor, use) => `piso ${floor}, ${use}`
  }
}

/** Level labels point away from here, out from the station. */
const STATION_CENTRE = world((rowX('O') + rowX('U')) / 2, 0, PLATFORM)

const lineMaterial = new THREE.LineBasicMaterial({
  color: ACCENT,
  depthTest: false,
  transparent: true
})

const linesFrom = (points: number[]): THREE.LineSegments => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  const lines = new THREE.LineSegments(geometry, lineMaterial)
  lines.renderOrder = 10
  return lines
}

const segment = (out: number[], a: THREE.Vector3, b: THREE.Vector3) => {
  out.push(a.x, a.y, a.z, b.x, b.y, b.z)
}

export class Annotations {
  readonly group = new THREE.Group()
  private readonly spanGroup = new THREE.Group()
  private readonly levelLines: THREE.LineSegments
  private readonly floorLines: THREE.LineSegments
  private readonly spans: Span[] = []
  private readonly levelLabels: Label[] = []
  private readonly floorLabels: Label[] = []
  private readonly projected = new THREE.Vector3()
  private readonly projectedEnd = new THREE.Vector3()

  constructor(
    private readonly layer: HTMLElement,
    private readonly locale: Locale
  ) {
    this.group.name = 'annotations'
    const xO = rowX('O')
    const xU = rowX('U')
    const [low, mid, high] = CHAINS
    const text = TEXT[locale]
    const m = (n: number) => metres(n, locale)

    this.span(
      world(xO, -ARCH_HALF_SPAN, low),
      world(xO, ARCH_HALF_SPAN, low),
      text.archSpan(m(2 * ARCH_HALF_SPAN))
    )
    this.span(
      world(xO, -NEW_END, mid),
      world(xO, NEW_END, mid),
      text.newCanopy(m(2 * NEW_END)),
      0.22
    )
    this.span(
      world(xU, -OLD_END, high),
      world(xU, OLD_END, high),
      text.oldRoof(m(2 * OLD_END)),
      0.78
    )
    const across = -OLD_END - 6
    this.span(
      world(xO, across, low),
      world(rowX('P'), across, low),
      text.columnGrid(m(MODULE))
    )
    this.span(
      world(xO - OVERHANG_ACROSS, across, mid),
      world(xU + OVERHANG_ACROSS, across, mid),
      text.acrossRows(m(5 * MODULE + 2 * OVERHANG_ACROSS)),
      0.25
    )

    this.levelLines = this.ruler(
      [
        [ARCH_CROWN_TOP, text.crown],
        [ROOF_TOP, text.roofCorners],
        [ROOF_LOW, text.roofLow]
      ],
      this.levelLabels
    )
    this.floorLines = this.ruler(
      FLOORS.map(({ floor, level: z, use }) => [
        z,
        text.floor(floor, use[locale])
      ]),
      this.floorLabels
    )
    this.floorLines.visible = false
    this.group.add(this.spanGroup, this.levelLines, this.floorLines)
  }

  private label(
    anchor: THREE.Vector3,
    text: string,
    kind: 'dimension' | 'level'
  ): Label {
    const el = document.createElement('div')
    el.className = `annotation annotation-${kind}`
    el.textContent = text
    el.hidden = true
    this.layer.append(el)
    return { anchor, el, centred: kind === 'dimension' }
  }

  /**
   * `at` is where along the line its label sits. The chains over the crown all centre on axis 00,
   * so labels kept at their middles would stack on one another.
   */
  private span(a: THREE.Vector3, b: THREE.Vector3, text: string, at = 0.5) {
    const points: number[] = []
    segment(points, a, b)
    const tick = new THREE.Vector3(0, 1.6, 0)
    for (const p of [a, b])
      segment(points, p.clone().sub(tick), p.clone().add(tick))
    const line = linesFrom(points)
    this.spanGroup.add(line)
    this.spans.push({
      a,
      b,
      line,
      label: this.label(a.clone().lerp(b, at), text, 'dimension')
    })
  }

  /** Level marks up the ruler, ticked both ways so they read in every view. */
  private ruler(
    marks: readonly (readonly [number, string])[],
    into: Label[]
  ): THREE.LineSegments {
    const points: number[] = []
    const levels = marks.map(([z]) => z)
    segment(
      points,
      world(RULER_X, RULER_S, Math.min(...levels)),
      world(RULER_X, RULER_S, Math.max(...levels))
    )
    for (const [z, text] of marks) {
      const p = world(RULER_X, RULER_S, z)
      for (const d of [
        new THREE.Vector3(2.5, 0, 0),
        new THREE.Vector3(0, 0, 2.5)
      ])
        segment(points, p.clone().sub(d), p.clone().add(d))
      into.push(this.label(p, `${level(z, this.locale)} ${text}`, 'level'))
    }
    return linesFrom(points)
  }

  setVisible(visible: boolean): void {
    this.spanGroup.visible = visible
    this.levelLines.visible = visible
  }

  setFloorsVisible(visible: boolean): void {
    this.floorLines.visible = visible
  }

  /** Cached, because a read of a label's size forces a layout. */
  private readonly sizes = new Map<HTMLElement, { w: number; h: number }>()

  private sizeOf(el: HTMLElement) {
    const known = this.sizes.get(el)
    if (known) return known
    // A hidden label measures zero.
    el.hidden = false
    const size = { w: el.offsetWidth, h: el.offsetHeight }
    if (size.w > 0) this.sizes.set(el, size)
    return size
  }

  private toScreen(
    p: THREE.Vector3,
    out: THREE.Vector3,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    out.copy(p).project(camera)
    return {
      onScreen: out.z < 1 && Math.abs(out.x) < 1 && Math.abs(out.y) < 1,
      x: ((out.x + 1) / 2) * width,
      y: ((1 - out.y) / 2) * height
    }
  }

  /**
   * Labels defined earlier win: one that would overlap a label already placed stays hidden.
   */
  update(camera: THREE.Camera, width: number, height: number): void {
    const centreX = this.toScreen(
      STATION_CENTRE,
      this.projected,
      camera,
      width,
      height
    ).x
    const candidates: Label[] = [
      ...(this.floorLines.visible ? this.floorLabels : []),
      ...(this.levelLines.visible ? this.levelLabels : [])
    ]
    if (this.spanGroup.visible) {
      for (const { a, b, line, label } of this.spans) {
        const pa = this.toScreen(a, this.projected, camera, width, height)
        const pb = this.toScreen(b, this.projectedEnd, camera, width, height)
        // Seen end-on, or from too far, a dimension shrinks under its own label.
        line.visible =
          Math.hypot(pb.x - pa.x, pb.y - pa.y) > this.sizeOf(label.el).w / 2
        if (line.visible) candidates.push(label)
      }
    }

    const placed: { x0: number; y0: number; x1: number; y1: number }[] = []
    const shown = new Set<HTMLElement>()
    for (const { anchor, el, centred } of candidates) {
      const { onScreen, x, y } = this.toScreen(
        anchor,
        this.projected,
        camera,
        width,
        height
      )
      if (!onScreen) continue
      const { w, h } = this.sizeOf(el)
      const side = x < centreX ? 'left' : 'right'
      const x0 = centred ? x - w / 2 : side === 'right' ? x + 11 : x - 11 - w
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
      if (!centred && el.dataset.side !== side) el.dataset.side = side
    }
    // A write of hidden to every label in every frame would restyle the full label layer.
    for (const { el } of [
      ...this.levelLabels,
      ...this.floorLabels,
      ...this.spans.map((s) => s.label)
    ]) {
      const hidden = !shown.has(el)
      if (el.hidden !== hidden) el.hidden = hidden
    }
  }
}
