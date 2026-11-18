import * as THREE from 'three'
import { inject, night } from './shading'

export type Livery = { body: string; band: string; stripe: string }

const PANELS = /* glsl */ `
  float panel(vec2 p, vec2 halfSize, float radius) {
    vec2 d = abs(p) - halfSize + radius;
    float edge = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
    float aa = max(fwidth(edge), 0.005);
    return 1.0 - smoothstep(-aa, aa, edge);
  }
`

const EXTERIOR = /* glsl */ `
  float along = -carPosition.z;
  float y = carPosition.y;
  float span = lastPane - 0.7;
  float pitch = span / max(2.0, floor(span / 1.9 + 0.5));
  float bay = clamp(floor((along - 0.7) / pitch), 0.0, floor(span / pitch + 0.5) - 1.0);
  float centre = 0.7 + (bay + 0.5) * pitch;
  float u = along - centre;
  float side = smoothstep(0.75, 0.97, abs(carNormal.x));
  bool doorBay = bay == 0.0 || centre + pitch > lastPane;
  float windowWidth = doorBay ? 0.38 : 0.43 * pitch;
  float pane = side * panel(vec2(u, y - 1.97), vec2(windowWidth, 0.46), 0.095);
  float door = side * float(doorBay) * panel(vec2(u, y - 1.35), vec2(0.57, 1.18), 0.07);
  float seam = side * float(doorBay) * panel(vec2(u, y - 1.35), vec2(0.019, 1.16), 0.01);
  float stripe = side * panel(vec2(along - carLength * 0.5, y - 0.88), vec2(carLength * 0.5 - 0.32, 0.085), 0.04);
  float cab = abs(cabEnd) * smoothstep(0.05, 0.45, -carNormal.z) * smoothstep(0.5, 0.9, y);
  float nose = carLength - along;
  float windscreen = cab * panel(vec2(carPosition.x, nose - 3.15), vec2(1.11, 1.42), 0.26);
  float marker = cab * panel(vec2(abs(carPosition.x) - 0.84, nose - 0.58), vec2(0.24, 0.22), 0.14);
  vec3 lamp = cabEnd > 0.0 ? vec3(1.0, 0.91, 0.72) : vec3(0.7, 0.035, 0.018);
  diffuseColor.rgb = mix(diffuseColor.rgb, stripeColor, stripe);
  diffuseColor.rgb = mix(diffuseColor.rgb, bodyColor * 0.72, door);
  diffuseColor.rgb = mix(diffuseColor.rgb, paneColor, max(pane, windscreen));
  diffuseColor.rgb = mix(diffuseColor.rgb, paneColor * 0.65, seam);
  diffuseColor.rgb = mix(diffuseColor.rgb, lamp, marker);
`

export const carriageMaterial = (
  livery: Livery,
  length: number,
  nose: number,
  end: 'front' | 'rear' | 'middle'
): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({
    color: livery.body,
    roughness: 0.42,
    metalness: 0.12
  })
  material.customProgramCacheKey = () => 'carriage-exterior'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      night,
      carLength: { value: length },
      lastPane: { value: length - (end === 'middle' ? 0.7 : nose + 0.2) },
      cabEnd: { value: end === 'middle' ? 0 : end === 'front' ? 1 : -1 },
      bodyColor: { value: material.color },
      paneColor: { value: new THREE.Color(livery.band) },
      stripeColor: { value: new THREE.Color(livery.stripe) }
    })
    const varyings = 'varying vec3 carPosition; varying vec3 carNormal;'
    shader.vertexShader = inject(shader.vertexShader, 'common', varyings)
    shader.vertexShader = inject(
      shader.vertexShader,
      'begin_vertex',
      'carPosition = position; carNormal = normal;'
    )
    let fragment = inject(
      shader.fragmentShader,
      'common',
      `${varyings}
      uniform float night, carLength, lastPane, cabEnd;
      uniform vec3 bodyColor, paneColor, stripeColor;
      ${PANELS}`
    )
    fragment = inject(fragment, 'color_fragment', EXTERIOR)
    fragment = inject(
      fragment,
      'roughnessmap_fragment',
      'roughnessFactor = mix(roughnessFactor, 0.16, max(pane, windscreen));'
    )
    shader.fragmentShader = inject(
      fragment,
      'emissivemap_fragment',
      `
      float cabinLight = 0.77 + 0.23 * cos(bay * 2.1);
      totalEmissiveRadiance += night * pane * (1.0 - seam) * cabinLight * vec3(0.62, 0.39, 0.18);
      totalEmissiveRadiance += marker * lamp * (1.1 + night * 4.0);`
    )
  }
  return material
}
