import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { fillDimensionTable } from './about'
import context from './data/context.json'
import { GROUND, TRACK_BEARING_DEG, TRACK_OFFSET } from './model/dimensions'
import { DIORAMA } from './model/diorama'
import { rowX } from './model/layout'
import { Annotations } from './scene/annotations'
import { buildArch } from './scene/arch'
import { buildCanopies } from './scene/canopies'
import { buildCanopy } from './scene/canopy'
import {
  buildContext,
  LIDAR_ATTRIBUTION,
  OSM_ATTRIBUTION
} from './scene/context'
import { buildDeck } from './scene/deck'
import { buildDiorama, dioramaPlanes } from './scene/diorama'
import { earthFace, earthMaterial } from './scene/earth'
import { addEnvironment } from './scene/environment'
import { buildFootbridges } from './scene/footbridges'
import { toPoints, world } from './scene/frame'
import { arrivalCycle, Route, straightRoute, Train } from './scene/life'
import { highlightNew } from './scene/materials'
import { buildRailway } from './scene/railway'
import { buildUnderground, openingsAt } from './scene/underground'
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
controls.minDistance = 2
controls.maxDistance = 3500
controls.zoomToCursor = true

const station = new THREE.Group()
station.add(
  buildDeck(),
  buildCanopy(),
  buildArch(),
  buildCanopies(),
  buildFootbridges()
)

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
alfa.place(straightRoute(rowX('T') - TRACK_OFFSET), 1000 - 78)
const suburban = new Train(4, 24, {
  body: '#e8ebe7',
  band: '#20262c',
  stripe: '#3d8a5a'
})
const suburbanRoute = new Route(
  toPoints([
    ...[...context.trainRoute.south].reverse(),
    ...context.trainRoute.north
  ])
)
const suburbanRun = arrivalCycle(
  suburbanRoute.distanceAtS(-48),
  suburbanRoute.distanceAtS(DIORAMA.south) - suburban.length - 5,
  suburbanRoute.distanceAtS(DIORAMA.north) + 5
)
station.add(highSpeed.group, alfa.group, suburban.group)

const { slab, ground, underside } = buildDiorama()
const { underground, floors } = buildUnderground()
const surroundings = buildContext()
const railway = buildRailway()
scene.add(slab, ground, underside, underground, surroundings, railway, station)

const annotations = new Annotations(byId('labels', HTMLDivElement))
scene.add(annotations.group)

const shadowBounds = new THREE.Box3().setFromPoints([
  world(DIORAMA.west, DIORAMA.south, DIORAMA.base),
  world(DIORAMA.east, DIORAMA.north, 80)
])
addEnvironment(renderer, scene, shadowBounds)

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
let activeSection: Section | null = null

// The slab's cut sides lie on the edges of the square, so only a section cut clips them.
// Everything else is cut at the edges of the square, and by a section cut when there is one.
const slabMaterials = materialsOf(slab)
const clipped = new Set(
  [ground, underside, underground, station, railway, surroundings].flatMap(
    (g) => [...materialsOf(g)]
  )
)
// The slider moves one plane. Clipping planes are uniforms, so moving it needs no material
// update; only turning the cut on or off changes the shaders.
const cutPlane = new THREE.Plane()
const slabCut = [cutPlane]
const squareCut = [...dioramaPlanes, cutPlane]
const setClip = (on: boolean) => {
  for (const m of slabMaterials) {
    m.clippingPlanes = on ? slabCut : null
    m.needsUpdate = true
  }
  for (const m of clipped) {
    m.clippingPlanes = on ? squareCut : dioramaPlanes
    m.clipShadows = true
    m.needsUpdate = true
  }
}

// Clipping leaves the earth hollow, so a section draws its cut face, open where it passes rooms
// and tunnels. The face lies on the cut plane, so it keeps out of the clipped materials.
const cutMaterial = earthMaterial()
let earthCut: THREE.Mesh | null = null
const showEarthCut = (cut: Section | null, at: number) => {
  if (earthCut) {
    scene.remove(earthCut)
    earthCut.geometry.dispose()
  }
  earthCut = null
  if (!cut) return
  const across = cut.axis === 'across'
  earthCut = earthFace(
    across ? DIORAMA.west : DIORAMA.south,
    across ? DIORAMA.east : DIORAMA.north,
    openingsAt({ axis: cut.axis, at }),
    (u, z) => (across ? world(u, at, z) : world(at, u, z)),
    cutMaterial
  )
  scene.add(earthCut)
}

// The slab floats. Once the camera drops below street level the earth turns to glass and the
// floors below ground turn translucent, so the underground shows from the sides and from
// beneath, rooms and trains included. The street plan, which only shows from above, makes way
// for its underside.
const fading = (materials: Iterable<THREE.Material>, faded: number) =>
  [...materials].map((m) => ({
    m,
    transparent: m.transparent,
    opacity: m.opacity,
    depthWrite: m.depthWrite,
    faded: Math.min(m.opacity, faded)
  }))
const glass = [
  ...fading([...slabMaterials, cutMaterial], 0.14),
  ...fading(floors, 0.3)
]
let fromBelow = false
const viewFromBelow = (below: boolean) => {
  if (below === fromBelow) return
  fromBelow = below
  for (const { m, transparent, opacity, depthWrite, faded } of glass) {
    m.transparent = below || transparent
    m.opacity = below ? faded : opacity
    m.depthWrite = !below && depthWrite
    m.needsUpdate = true
  }
  ground.visible = !below
  updateAnnotations()
}

const dimensionsInput = byId('show-dimensions', HTMLInputElement)
// From below, the station's dimensions would label what the underside hides.
const updateAnnotations = () => {
  annotations.setVisible(dimensionsInput.checked && !fromBelow)
  annotations.setFloorsVisible(fromBelow || activeSection !== null)
}
dimensionsInput.addEventListener('change', updateAnnotations)

const rig = new CameraRig(camera, controls)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const sectionControls = byId('section-controls', HTMLDivElement)
const cutInput = byId('cut', HTMLInputElement)
const cutValue = byId('cut-value', HTMLOutputElement)
const compass = byId('compass', HTMLDivElement)

// Rebuilding the earth face is heavy, so the slider only marks it and the frame loop rebuilds it
// once per frame.
let pendingCut: number | null = null
const applyCut = () => {
  if (!activeSection) return
  const at = Number(cutInput.value)
  cutPlane.copy(sectionPlane(activeSection, at))
  pendingCut = at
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
  // The drawings leave out the buildings in front, as the published ones do.
  surroundings.visible = view.lens.kind !== 'orthographic'
  if ('section' in view) {
    activeSection = view.section
    cutInput.min = String(view.section.min)
    cutInput.max = String(view.section.max)
    cutInput.value = String(view.section.initial)
    sectionControls.hidden = false
    setClip(true)
    applyCut()
  } else {
    activeSection = null
    pendingCut = null
    sectionControls.hidden = true
    setClip(false)
    showEarthCut(null, 0)
  }
  updateAnnotations()
  rig.go(view, instant || reducedMotion.matches)
}
for (const b of viewButtons) {
  b.addEventListener('click', () => {
    if (isViewName(b.dataset.view)) showView(b.dataset.view, false)
  })
}

const newInput = byId('show-new', HTMLInputElement)
newInput.addEventListener('change', () => highlightNew(newInput.checked))

// The stylesheet folds the panel from these buttons' states.
const minimize = byId('minimize', HTMLButtonElement)
const aboutToggle = byId('about-toggle', HTMLButtonElement)
const expanded = (button: HTMLButtonElement) =>
  button.getAttribute('aria-expanded') === 'true'
for (const button of [minimize, aboutToggle]) {
  button.addEventListener('click', () =>
    button.setAttribute('aria-expanded', String(!expanded(button)))
  )
}
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !expanded(aboutToggle)) return
  aboutToggle.setAttribute('aria-expanded', 'false')
  aboutToggle.focus()
})

fillDimensionTable(byId('dimension-rows', HTMLTableSectionElement))
byId('attribution', HTMLParagraphElement).textContent =
  `Map data ${OSM_ATTRIBUTION}. Building heights from LiDAR ${LIDAR_ATTRIBUTION}.`

// Read here rather than every frame, where reading layout after style writes forces a reflow.
let width = 0
let height = 0
const resize = () => {
  width = canvas.clientWidth
  height = canvas.clientHeight
  renderer.setSize(width, height, false)
  rig.resize(width / height)
}
window.addEventListener('resize', resize)
resize()
showView('model', true)

const forward = new THREE.Vector3()
const timer = new THREE.Timer()
renderer.setAnimationLoop((now) => {
  timer.update(now)
  const t = timer.getElapsed()
  rig.update(performance.now())
  if (!rig.flying) controls.update()

  suburban.place(suburbanRoute, suburbanRun(t))

  // World y is the level.
  viewFromBelow(rig.camera.position.y < GROUND)
  if (pendingCut !== null && activeSection) {
    showEarthCut(activeSection, pendingCut)
    pendingCut = null
  }

  rig.camera.getWorldDirection(forward)
  const heading =
    THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) +
    TRACK_BEARING_DEG
  const rotate = `${(-heading).toFixed(1)}deg`
  if (compass.style.rotate !== rotate) compass.style.rotate = rotate

  renderer.render(scene, rig.camera)
  annotations.update(rig.camera, width, height)
})

byId('loading', HTMLParagraphElement).hidden = true
