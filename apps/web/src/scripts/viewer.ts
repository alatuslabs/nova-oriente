import { GROUND, TRACK_BEARING_DEG } from '@nova-oriente/model/dimensions'
import { insideDiorama } from '@nova-oriente/model/diorama'
import { metres } from '@nova-oriente/model/format'
import { rowX } from '@nova-oriente/model/layout'
import { LANGUAGE_TAG, LOCALES } from '@nova-oriente/model/locale'
import { Annotations } from '@nova-oriente/scene/annotations'
import { Lighting, skyOpacity } from '@nova-oriente/scene/environment'
import { highlightNew } from '@nova-oriente/scene/materials'
import { buildStation } from '@nova-oriente/scene/station'
import { terrainAt } from '@nova-oriente/scene/terrain'
import {
  CameraRig,
  type Section,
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

const { scene, section, service } = await buildStation()
const annotations = new Annotations(byId('labels', HTMLDivElement), locale)
scene.add(annotations.group)

let dirty = true
const invalidate = () => {
  dirty = true
}
controls.addEventListener('change', invalidate)
const lighting = new Lighting(renderer, scene, invalidate)
canvas.addEventListener('webglcontextrestored', () => {
  lighting.restore()
  invalidate()
})
// The dark theme shows the station at night. A change of theme fades the light over this time.
const CHANGE_SECONDS = 0.9
let nightTarget = isDark() ? 1 : 0
let nightLevel = nightTarget
lighting.set(nightLevel)
onThemeChange(() => {
  nightTarget = isDark() ? 1 : 0
})

let activeSection: Section | null = null
const dimensionsInput = byId('show-dimensions', HTMLInputElement)
dimensionsInput.addEventListener('change', invalidate)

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
let cutChanged = false
const applyCut = () => {
  if (!activeSection) return
  const at = Number(cutInput.value)
  cutChanged = true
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

const showView = (name: ViewName, instant: boolean) => {
  const view = VIEWS[name]
  for (const b of viewButtons)
    b.setAttribute('aria-pressed', String(b.dataset.view === name))
  if ('section' in view) {
    activeSection = view.section
    cutInput.min = String(view.section.min)
    cutInput.max = String(view.section.max)
    cutInput.value = String(view.section.initial)
    sectionControls.hidden = false
    applyCut()
  } else {
    if (activeSection) cutChanged = true
    activeSection = null
    sectionControls.hidden = true
  }
  invalidate()
  rig.go(view, instant || reducedMotion.matches)
}
for (const b of viewButtons) {
  b.addEventListener('click', () => {
    if (isViewName(b.dataset.view)) showView(b.dataset.view, false)
  })
}

const newInput = byId('show-new', HTMLInputElement)
newInput.addEventListener('change', () => {
  highlightNew(newInput.checked)
  invalidate()
})

// The layout can resize the canvas without a window resize. A layout read in the
// frame loop, after style writes, forces a reflow.
let width = 0
let height = 0
const resize = () => {
  width = canvas.clientWidth
  height = canvas.clientHeight
  if (width === 0 || height === 0) return
  renderer.setSize(width, height, false)
  rig.resize(width / height)
  invalidate()
}
new ResizeObserver(resize).observe(canvas)
resize()
const initialView = new URLSearchParams(location.search).get('view')
showView(initialView && isViewName(initialView) ? initialView : 'model', true)

await renderer.compileAsync(scene, rig.camera)

const forward = new THREE.Vector3()
const updateView = () => {
  const eye = rig.camera.position
  const street = insideDiorama(eye.x, -eye.z)
    ? terrainAt(eye.x, -eye.z)
    : GROUND
  section.setBelow(eye.y < street)
  lighting.frame(
    rig.camera,
    activeSection || section.below ? 0 : skyOpacity(eye.y - street),
    eye.distanceTo(controls.target)
  )

  rig.camera.getWorldDirection(forward)
  const heading =
    THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) +
    TRACK_BEARING_DEG
  const rotate = `${(-heading).toFixed(1)}deg`
  if (compass.style.rotate !== rotate) compass.style.rotate = rotate

  annotations.setVisible(dimensionsInput.checked && !section.below)
  annotations.setFloorsVisible(section.below || activeSection !== null)
  annotations.update(rig.camera, width, height)
}

const timer = new THREE.Timer()
const frame = (now: number) => {
  timer.update(now)
  const moving = service.update(timer.getElapsed())
  if (cutChanged) {
    section.setCut(activeSection, Number(cutInput.value))
    cutChanged = false
    invalidate()
    lighting.updateShadows()
  }

  if (nightLevel !== nightTarget) {
    const step = reducedMotion.matches
      ? 1
      : Math.min(timer.getDelta(), 0.05) / CHANGE_SECONDS
    nightLevel =
      nightTarget > nightLevel
        ? Math.min(nightTarget, nightLevel + step)
        : Math.max(nightTarget, nightLevel - step)
    lighting.set(nightLevel)
    invalidate()
  }
  if (rig.flying) {
    rig.update(now)
    invalidate()
  } else controls.update()

  if (!dirty && !moving) return
  if (dirty) {
    rig.camera.updateMatrixWorld()
    updateView()
    dirty = false
  }
  renderer.render(scene, rig.camera)
}
// Off screen, the page does not draw the model.
new IntersectionObserver(([entry]) => {
  invalidate()
  renderer.setAnimationLoop(entry?.isIntersecting ? frame : null)
}).observe(canvas)

byId('loading', HTMLParagraphElement).hidden = true
