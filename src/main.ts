import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { fillDimensionTable } from './about'
import context from './data/context.json'
import { TRACK_BEARING_DEG, TRACK_OFFSET } from './model/dimensions'
import { DIORAMA } from './model/diorama'
import { rowX } from './model/layout'
import { Annotations } from './scene/annotations'
import { buildArch } from './scene/arch'
import { buildCanopies } from './scene/canopies'
import { buildCanopy } from './scene/canopy'
import { buildContext, OSM_ATTRIBUTION } from './scene/context'
import { buildDeck } from './scene/deck'
import { buildDiorama, dioramaPlanes } from './scene/diorama'
import { addEnvironment } from './scene/environment'
import { world } from './scene/frame'
import {
  arrivalCycle,
  buildPeople,
  Route,
  straightRoute,
  Train
} from './scene/life'
import { highlightNew } from './scene/materials'
import { buildRailway } from './scene/railway'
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
  alpha: true,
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
station.add(buildDeck(), buildCanopy(), buildArch(), buildCanopies())

const life = new THREE.Group()
const highSpeed = new Train(8, 25, {
  body: '#f4f4f2',
  band: '#22313b',
  stripe: '#2c6e8f'
})
highSpeed.place(straightRoute(rowX('O') + TRACK_OFFSET), 1000 - 104)
const alfa = new Train(6, 26, {
  body: '#eef0ee',
  band: '#2a2d33',
  stripe: '#c8102e'
})
alfa.place(straightRoute(rowX('S') - TRACK_OFFSET), 1000 - 78)
const SUBURBAN_CARS = 4
const SUBURBAN_CAR = 24
const suburban = new Train(SUBURBAN_CARS, SUBURBAN_CAR, {
  body: '#e8ebe7',
  band: '#20262c',
  stripe: '#3d8a5a'
})
// It runs in from the south edge of the diorama along the real alignment, stops with its rear
// 48 m south of axis 00 and carries on out over the north edge.
const suburbanRoute = new Route(
  [...[...context.trainRoute.south].reverse(), ...context.trainRoute.north].map(
    ([x = 0, s = 0]): [number, number] => [x, s]
  )
)
const suburbanLength = SUBURBAN_CARS * (SUBURBAN_CAR + 0.6)
const suburbanRun = arrivalCycle(
  suburbanRoute.distanceAtS(-48),
  suburbanRoute.distanceAtS(DIORAMA.south) - suburbanLength - 5,
  suburbanRoute.distanceAtS(DIORAMA.north) + 5
)
life.add(highSpeed.group, alfa.group, suburban.group, buildPeople(42))
station.add(life)

const { slab, ground } = buildDiorama()
const surroundings = buildContext()
const railway = buildRailway()
scene.add(slab, ground, surroundings, railway, station)

const annotations = new Annotations(byId('labels', HTMLDivElement))
scene.add(annotations.group)

// The shadow map covers the whole diorama.
const shadowBounds = new THREE.Box3().setFromPoints([
  world(DIORAMA.west, DIORAMA.south, DIORAMA.base),
  world(DIORAMA.east, DIORAMA.north, 80)
])
addEnvironment(renderer, scene, shadowBounds)

// Everything but the slab is cut at the edges of the square. A section cut also slices through
// the station, the railway and the surroundings, but leaves the street plan on the slab.
const materialsOf = (group: THREE.Object3D) => {
  const found = new Set<THREE.Material>()
  group.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        found.add(m)
    }
  })
  return found
}
const groundMaterials = materialsOf(ground)
const sectioned = new Set(
  [station, railway, surroundings].flatMap((g) => [...materialsOf(g)])
)
const setClip = (plane: THREE.Plane | null) => {
  for (const m of groundMaterials) {
    m.clippingPlanes = dioramaPlanes
    m.needsUpdate = true
  }
  for (const m of sectioned) {
    m.clippingPlanes = plane ? [...dioramaPlanes, plane] : dioramaPlanes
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
  surroundings.visible = contextInput.checked && !viewHidesContext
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

  suburban.place(suburbanRoute, suburbanRun(t))

  rig.camera.getWorldDirection(forward)
  const heading =
    THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) +
    TRACK_BEARING_DEG
  compass.style.rotate = `${-heading}deg`

  renderer.render(scene, rig.camera)
  annotations.update(rig.camera, canvas.clientWidth, canvas.clientHeight)
})

byId('loading', HTMLParagraphElement).hidden = true
