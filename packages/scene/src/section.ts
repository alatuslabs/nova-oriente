import { DIORAMA } from '@nova-oriente/model/diorama'
import * as THREE from 'three'
import { type buildDiorama, earthTop } from './diorama'
import { earthFace, earthMaterial } from './earth'
import { world } from './frame'
import { openingsAt } from './underground'
import type { Section } from './views'

const materialsOf = (group: THREE.Object3D) => {
  const found = new Set<THREE.Material>()
  group.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
      const material = object.material
      for (const m of Array.isArray(material) ? material : [material])
        found.add(m)
    }
  })
  return found
}

const fading = (materials: THREE.Material[], opacity: number) =>
  materials.map((material) => ({
    material,
    transparent: material.transparent,
    opacity: material.opacity,
    depthWrite: material.depthWrite,
    faded: Math.min(material.opacity, opacity)
  }))

export class SectionDisplay {
  private readonly west = new THREE.Plane(
    new THREE.Vector3(1, 0, 0),
    -DIORAMA.west
  )
  private readonly north = new THREE.Plane(
    new THREE.Vector3(0, 0, 1),
    DIORAMA.north
  )
  private readonly cutMaterial = earthMaterial()
  private readonly slabMaterials: Set<THREE.Material>
  private readonly layers: ReturnType<typeof fading>
  private face: THREE.Mesh | null = null

  constructor(
    private readonly scene: THREE.Scene,
    private readonly terrain: ReturnType<typeof buildDiorama>,
    private readonly surroundings: THREE.Group,
    floors: THREE.Material[]
  ) {
    // Moving the north or west boundary keeps the same shader in all four views.
    const bounds = [
      this.west,
      this.north,
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), DIORAMA.east),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), -DIORAMA.south)
    ]
    this.slabMaterials = materialsOf(terrain.slab)
    for (const m of materialsOf(scene)) {
      if (this.slabMaterials.has(m)) continue
      m.clippingPlanes = bounds
      m.clipShadows = true
    }
    this.layers = [
      ...fading([...this.slabMaterials, this.cutMaterial], 0.14),
      ...fading(floors, 0.3)
    ]
    terrain.underside.visible = false
  }

  get below() {
    return !this.terrain.ground.visible
  }

  setBelow(below: boolean) {
    if (below === this.below) return
    this.terrain.ground.visible = !below
    this.terrain.underside.visible = below || this.face !== null
    for (const { material, transparent, opacity, depthWrite, faded } of this
      .layers) {
      material.transparent = below || transparent
      material.opacity = below ? faded : opacity
      material.depthWrite = !below && depthWrite
      material.needsUpdate = true
    }
  }

  setCut(section: Section | null, at: number) {
    const across = section?.axis === 'across'
    this.north.constant = across ? at : DIORAMA.north
    this.west.constant = section?.axis === 'along' ? -at : -DIORAMA.west
    this.surroundings.visible = !section
    this.terrain.underside.visible = this.below || !!section
    const planes = section ? [across ? this.north : this.west] : null
    for (const m of this.slabMaterials) {
      m.clippingPlanes = planes
    }
    if (this.face) {
      this.face.removeFromParent()
      this.face.geometry.dispose()
      this.face = null
    }
    if (!section) return
    this.face = earthFace(
      across ? DIORAMA.west : DIORAMA.south,
      across ? DIORAMA.east : DIORAMA.north,
      openingsAt({ axis: section.axis, at }),
      (u, z) => (across ? world(u, at, z) : world(at, u, z)),
      (u) => (across ? earthTop(u, at) : earthTop(at, u)),
      this.cutMaterial
    )
    this.scene.add(this.face)
  }
}
