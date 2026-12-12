import * as THREE from 'three'
import { InstanceBatch } from './frame'

const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2)

const contactMap = () => {
  const size = 64
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      const alpha = Math.exp(-6 * r * r)
      pixels[4 * (y * size + x) + 3] = Math.round(255 * alpha)
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size)
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

const shadow = new THREE.MeshBasicMaterial({
  map: contactMap(),
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
  fog: false
})

export const platformContacts = () => new InstanceBatch(plane, shadow)

export const carriageShadow = (width: number, length: number): THREE.Mesh => {
  const mesh = new THREE.Mesh(plane, shadow)
  mesh.scale.set(width, 1, length)
  mesh.renderOrder = 1
  return mesh
}
