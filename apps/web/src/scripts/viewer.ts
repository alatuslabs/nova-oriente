import { trackRoute } from '@nova-oriente/model/approach-tracks'
import {
  GROUND,
  TRACK_BEARING_DEG,
  TRACK_OFFSET
} from '@nova-oriente/model/dimensions'
import { DIORAMA, insideDiorama } from '@nova-oriente/model/diorama'
import { metres } from '@nova-oriente/model/format'
import { rowX } from '@nova-oriente/model/layout'
import { LANGUAGE_TAG, LOCALES } from '@nova-oriente/model/locale'
import { Annotations } from '@nova-oriente/scene/annotations'
import { buildArch } from '@nova-oriente/scene/arch'
import { buildCanopies } from '@nova-oriente/scene/canopies'
import { buildCanopy } from '@nova-oriente/scene/canopy'
import { buildContext } from '@nova-oriente/scene/context'
import { buildDeck } from '@nova-oriente/scene/deck'
import {
  buildDiorama,
  dioramaPlanes,
  earthTop
} from '@nova-oriente/scene/diorama'
import { earthFace, earthMaterial } from '@nova-oriente/scene/earth'
import { Lighting, skyOpacity } from '@nova-oriente/scene/environment'
import { buildFootbridges } from '@nova-oriente/scene/footbridges'
import { world } from '@nova-oriente/scene/frame'
import {
  arrivalCycle,
  Route,
  straightRoute,
  Train
} from '@nova-oriente/scene/life'
import { highlightNew } from '@nova-oriente/scene/materials'
import { buildPassengers } from '@nova-oriente/scene/passengers'
import { buildRailway } from '@nova-oriente/scene/railway'
import { terrainAt } from '@nova-oriente/scene/terrain'
import { buildUnderground, openingsAt } from '@nova-oriente/scene/underground'
import {
  CameraRig,
  type Section,
  sectionPlane,
  VIEWS,
  type ViewName
} from '@nova-oriente/scene/views'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { UI } from '../i18n/ui'
import { isDark, onThemeChange } from './theme'

const byId = <T extends HTMLElement>(id: string, type: new () => T): T => {
  const el = document.getElementById(id)
  if (!(el instanceof type))
    throw new Error(`#${id} is missing or not a ${type.name}`)
  return el
}

// The layout writes the language tag of the page locale into `lang`.
const locale = LOCALES.find(
  (l) => LANGUAGE_TAG[l] === document.documentElement.lang
)
if (!locale)
  throw new Error(`No locale has the tag "${document.documentElement.lang}"`)
const ui = UI[locale].model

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

// The page scrolls past the model, so a plain wheel scrolls the page. Ctrl or ⌘ with the wheel
// zooms, and so does a trackpad pinch, which browsers send as a wheel event with ctrlKey. This
// listener comes before the one of OrbitControls, so it can stop the event first.
const zoomHint = byId('zoom-hint', HTMLParagraphElement)
const HINT_MS = 1500
let hideHint = 0
canvas.addEventListener(
  'wheel',
  (event) => {
    if (event.ctrlKey || event.metaKey) return
    event.stopImmediatePropagation()
    zoomHint.hidden = false
    clearTimeout(hideHint)
    hideHint = window.setTimeout(() => {
      zoomHint.hidden = true
    }, HINT_MS)
  },
  { capture: true }
)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.08
controls.minDistance = 2
controls.maxDistance = 3500
controls.zoomToCursor = true

// Each builder runs in its own task, so the page answers input while the model builds.
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve))

const station = new THREE.Group()
for (const build of [
  buildDeck,
  buildCanopy,
  buildArch,
  buildCanopies,
  buildFootbridges,
  buildPassengers
]) {
  station.add(build())
  await nextTask()
}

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
const suburbanRoute = new Route(trackRoute(rowX('R') + TRACK_OFFSET))
const suburbanRun = arrivalCycle(
  suburbanRoute.distanceAtS(-48),
  suburbanRoute.distanceAtS(DIORAMA.south) - suburban.length - 5,
  suburbanRoute.distanceAtS(DIORAMA.north) + 5
)
station.add(highSpeed.group, alfa.group, suburban.group)

const { slab, ground, underside } = buildDiorama()
await nextTask()
const { underground, floors } = buildUnderground()
await nextTask()
const surroundings = buildContext()
await nextTask()
const railway = buildRailway()
await nextTask()
scene.add(slab, ground, underside, underground, surroundings, railway, station)

const annotations = new Annotations(byId('labels', HTMLDivElement), locale)
scene.add(annotations.group)

const shadowBounds = new THREE.Box3().setFromPoints([
  world(DIORAMA.west, DIORAMA.south, DIORAMA.base),
  world(DIORAMA.east, DIORAMA.north, 80)
])
const lighting = new Lighting(renderer, scene, shadowBounds)
// The dark theme shows the station at night. A change of theme fades the light over this time.
const CHANGE_SECONDS = 0.9
let nightTarget = isDark() ? 1 : 0
let nightLevel = nightTarget
lighting.set(nightLevel)
onThemeChange(() => {
  nightTarget = isDark() ? 1 : 0
})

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
// Clipping planes are uniforms, so a move of the cut needs no material update. Only a change in
// the number of planes recompiles the shaders.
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
    (u) => (across ? earthTop(u, at) : earthTop(at, u)),
    cutMaterial
  )
  scene.add(earthCut)
}

// From below street level, the rooms and trains below ground must show through the earth and
// the floors. The street plan shows only from above.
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

canvas.addEventListener('keydown', (event) => {
  if (rig.flying) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  controls.rotateLeft(((event.key === 'ArrowLeft' ? 1 : -1) * Math.PI) / 12)
})

// A rebuild of the earth face is too slow for every input event of the slider.
let pendingCut: number | null = null
const applyCut = () => {
  if (!activeSection) return
  const at = Number(cutInput.value)
  cutPlane.copy(sectionPlane(activeSection, at))
  pendingCut = at
  cutValue.value =
    activeSection.axis === 'across'
      ? ui.cutAcross(metres(Math.abs(at), locale, 1), at >= 0)
      : ui.cutAlong(metres(at - rowX('O'), locale, 1))
}
cutInput.addEventListener('input', applyCut)

const viewButtons = [
  ...document.querySelectorAll<HTMLButtonElement>('.views button')
]
const isViewName = (v: string | undefined): v is ViewName =>
  v !== undefined && Object.hasOwn(VIEWS, v)

// The drawings show no sky.
let perspective = true
const showView = (name: ViewName, instant: boolean) => {
  const view = VIEWS[name]
  for (const b of viewButtons)
    b.setAttribute('aria-pressed', String(b.dataset.view === name))
  // The drawings leave out the buildings in front, as the published ones do.
  perspective = view.lens.kind !== 'orthographic'
  surroundings.visible = perspective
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

// The layout can resize the canvas without a window resize. A layout read in the
// frame loop, after style writes, forces a reflow.
let width = 0
let height = 0
const resize = () => {
  width = canvas.clientWidth
  height = canvas.clientHeight
  renderer.setSize(width, height, false)
  rig.resize(width / height)
}
new ResizeObserver(resize).observe(canvas)
resize()
// The cut planes change the shaders. Without this compile pass during loading, the first section
// view compiles them in one frame, and the browser can freeze for the length of the flight.
setClip(true)
await renderer.compileAsync(scene, rig.camera)
setClip(false)
const initialView = new URLSearchParams(location.search).get('view')
showView(initialView && isViewName(initialView) ? initialView : 'model', true)

const forward = new THREE.Vector3()
const timer = new THREE.Timer()
const frame = (now: number) => {
  timer.update(now)
  const t = timer.getElapsed()
  if (nightLevel !== nightTarget) {
    const step = reducedMotion.matches ? 1 : timer.getDelta() / CHANGE_SECONDS
    nightLevel =
      nightTarget > nightLevel
        ? Math.min(nightTarget, nightLevel + step)
        : Math.max(nightTarget, nightLevel - step)
    lighting.set(nightLevel)
  }
  rig.update(performance.now())
  if (!rig.flying) controls.update()

  suburban.place(suburbanRoute, suburbanRun(t))

  // World y is the level, and world z is -s. Off the square, the drawings look from the side at
  // the level of the street.
  const eye = rig.camera.position
  const [x, s] = [eye.x, -eye.z]
  const street = insideDiorama(x, s) ? terrainAt(x, s) : GROUND
  viewFromBelow(eye.y < street)
  lighting.frame(
    rig.camera,
    perspective && !fromBelow ? skyOpacity(eye.y - street) : 0
  )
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
}
// Off screen, the page does not draw the model.
new IntersectionObserver(([entry]) => {
  renderer.setAnimationLoop(entry?.isIntersecting ? frame : null)
}).observe(canvas)

byId('loading', HTMLParagraphElement).hidden = true
