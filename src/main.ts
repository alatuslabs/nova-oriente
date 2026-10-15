import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { fillDimensionTable } from './about'
import {
  EXISTING_DECK_EAST,
  TRACK_BEARING_DEG,
  TRACK_OFFSET,
  ZONE_B_END,
  ZONE_C_END
} from './model/dimensions'
import { rowX } from './model/layout'
import { Annotations } from './scene/annotations'
import { buildArch } from './scene/arch'
import { buildCanopy } from './scene/canopy'
import { buildContext, buildGround, OSM_ATTRIBUTION } from './scene/context'
import { buildDeck } from './scene/deck'
import { addEnvironment } from './scene/environment'
import { world } from './scene/frame'
import { arrivalCycle, buildPeople, buildTrain, placeTrain } from './scene/life'
import { highlightNew } from './scene/materials'
import {
  CameraRig,
  type Section,
  sectionPlane,
  VIEWS,
  type ViewName
} from './views'

const byId = <T extends HTMLElement>(id: string, type: new () => T): T => {
  const el = document.getElementById(id)
  if (!(el instanceof type))
    throw new Error(`#${id} is missing or not a ${type.name}`)
  return el
}

const canvas = byId('scene', HTMLCanvasElement)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.localClippingEnabled = true

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 40_000)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.08
controls.maxPolarAngle = Math.PI * 0.495
controls.minDistance = 2
controls.maxDistance = 3500
controls.zoomToCursor = true

// Station: everything a section cut slices through.
const station = new THREE.Group()
station.add(buildDeck(), buildCanopy(), buildArch())

const life = new THREE.Group()
const highSpeed = buildTrain(8, 25, {
  body: '#f4f4f2',
  band: '#22313b',
  stripe: '#2c6e8f'
})
placeTrain(highSpeed, rowX('O') + TRACK_OFFSET, -104)
const alfa = buildTrain(6, 26, {
  body: '#eef0ee',
  band: '#2a2d33',
  stripe: '#c8102e'
})
placeTrain(alfa, rowX('S') - TRACK_OFFSET, -78)
const suburban = buildTrain(4, 24, {
  body: '#e8ebe7',
  band: '#20262c',
  stripe: '#3d8a5a'
})
const suburbanTrack = rowX('R') + TRACK_OFFSET
const suburbanRun = arrivalCycle(-48)
life.add(highSpeed, alfa, suburban, buildPeople(42))
station.add(life)

const context = buildContext()
scene.add(buildGround(), context, station)

const annotations = new Annotations(byId('labels', HTMLDivElement))
scene.add(annotations.group)

// The shadow map covers the station and its trains, not the whole city.
const shadowBounds = new THREE.Box3().setFromPoints([
  world(rowX('O') - 25, ZONE_C_END, 9),
  world(EXISTING_DECK_EAST + 15, ZONE_B_END, 76)
])
addEnvironment(renderer, scene, shadowBounds)

// Every material in the station takes the section plane.
const clippable = new Set<THREE.Material>()
station.traverse((o) => {
  if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      clippable.add(m)
  }
})
const setClip = (plane: THREE.Plane | null) => {
  for (const m of clippable) {
    m.clippingPlanes = plane ? [plane] : null
    m.clipShadows = true
    m.needsUpdate = true
  }
}

const rig = new CameraRig(camera, controls)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

// Settings panel
const sectionControls = byId('section-controls', HTMLFieldSetElement)
const cutInput = byId('cut', HTMLInputElement)
const cutValue = byId('cut-value', HTMLOutputElement)
const compass = byId('compass', HTMLDivElement)

let activeSection: Section | null = null
const contextInput = byId('show-context', HTMLInputElement)
let viewHidesContext = false
const updateContext = () => {
  context.visible = contextInput.checked && !viewHidesContext
}
contextInput.addEventListener('change', updateContext)

const applyCut = () => {
  if (!activeSection) return
  const at = Number(cutInput.value)
  setClip(sectionPlane(activeSection, at))
  cutValue.value =
    activeSection.axis === 'across'
      ? `${Math.abs(at).toFixed(1)} m ${at >= 0 ? 'north' : 'south'} of axis 00`
      : `${(at - rowX('O')).toFixed(1)} m east of row O`
}
cutInput.addEventListener('input', applyCut)

const viewButtons = [
  ...document.querySelectorAll<HTMLButtonElement>('.views button')
]
const isViewName = (v: string | undefined): v is ViewName =>
  v !== undefined && v in VIEWS

const showView = (name: ViewName, instant: boolean) => {
  const view = VIEWS[name]
  for (const b of viewButtons)
    b.setAttribute('aria-pressed', String(b.dataset.view === name))
  viewHidesContext = 'hideContext' in view && view.hideContext
  updateContext()
  if ('section' in view) {
    activeSection = view.section
    cutInput.min = String(view.section.min)
    cutInput.max = String(view.section.max)
    cutInput.value = String(view.section.initial)
    sectionControls.hidden = false
    applyCut()
  } else {
    activeSection = null
    sectionControls.hidden = true
    setClip(null)
  }
  rig.go(view, instant || reducedMotion.matches)
}
for (const b of viewButtons) {
  b.addEventListener('click', () => {
    if (isViewName(b.dataset.view)) showView(b.dataset.view, false)
  })
}

const toggle = (id: string, apply: (on: boolean) => void) => {
  const input = byId(id, HTMLInputElement)
  input.addEventListener('change', () => apply(input.checked))
  apply(input.checked)
}
toggle('show-dimensions', (on) => annotations.setVisible(on))
toggle('show-new', highlightNew)
toggle('show-life', (on) => {
  life.visible = on
})

const about = byId('about', HTMLDialogElement)
byId('about-open', HTMLButtonElement).addEventListener('click', () =>
  about.showModal()
)
byId('about-close', HTMLButtonElement).addEventListener('click', () =>
  about.close()
)
fillDimensionTable(byId('dimension-rows', HTMLTableSectionElement))
byId('attribution', HTMLParagraphElement).textContent =
  `Map data ${OSM_ATTRIBUTION}.`

void document.fonts.ready.then(() => annotations.forgetSizes())

const panel = byId('panel', HTMLDetailsElement)
if (window.matchMedia('(width < 40rem)').matches) panel.open = false

const resize = () => {
  const { clientWidth: w, clientHeight: h } = canvas
  renderer.setSize(w, h, false)
  rig.resize(w / h)
}
window.addEventListener('resize', resize)
resize()
showView('aerial', true)

const forward = new THREE.Vector3()
const timer = new THREE.Timer()
renderer.setAnimationLoop((now) => {
  timer.update(now)
  const t = timer.getElapsed()
  rig.update(performance.now())
  if (!rig.flying) controls.update()

  placeTrain(suburban, suburbanTrack, suburbanRun(t))

  rig.camera.getWorldDirection(forward)
  const heading =
    THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) +
    TRACK_BEARING_DEG
  compass.style.rotate = `${-heading}deg`

  renderer.render(scene, rig.camera)
  annotations.update(rig.camera, canvas.clientWidth, canvas.clientHeight)
})

byId('loading', HTMLParagraphElement).hidden = true
