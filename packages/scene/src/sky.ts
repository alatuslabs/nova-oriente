import * as THREE from 'three'

/**
 * The colours of the sky. `ground` lies below the horizon, beyond the edge of the square.
 * `halo` is the light around the sun or the moon, and `disc` is its disc.
 */
export const SKY_COLORS = [
  'zenith',
  'horizon',
  'ground',
  'halo',
  'disc'
] as const
export type SkyColor = (typeof SKY_COLORS)[number]

const VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`

const FRAGMENT = /* glsl */ `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 ground;
  uniform vec3 halo;
  uniform vec3 disc;
  uniform vec3 toward;
  uniform float opacity;
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize( vDirection );
    vec3 sky = mix( horizon, zenith, pow( max( d.y, 0.0 ), 0.45 ) );
    vec3 color = mix( sky, ground, smoothstep( 0.0, 0.12, - d.y ) );
    float near = max( dot( d, toward ), 0.0 );
    color += halo * ( 0.5 * pow( near, 5.0 ) + 0.4 * pow( near, 60.0 ) ) + disc * smoothstep( 0.99955, 0.9997, near );
    gl_FragColor = vec4( color, opacity );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** A dome of sky around the camera, and the reflection map that the materials take from it. */
export class SkyDome {
  readonly colors: Record<SkyColor, THREE.Color> = {
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    ground: new THREE.Color(),
    halo: new THREE.Color(),
    disc: new THREE.Color()
  }
  /** Unit vector toward the sun or the moon. */
  readonly toward = new THREE.Vector3(0, 1, 0)
  readonly mesh: THREE.Mesh
  private readonly opacity = { value: 1 }
  private readonly envScene = new THREE.Scene()
  private readonly cube = new THREE.WebGLCubeRenderTarget(128, {
    type: THREE.HalfFloatType
  })
  private readonly cubeCamera = new THREE.CubeCamera(0.1, 10, this.cube)
  private readonly pmrem: THREE.PMREMGenerator
  private environment: THREE.WebGLRenderTarget | null = null

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    radius: number
  ) {
    const material = (opacity: { value: number }) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          zenith: { value: this.colors.zenith },
          horizon: { value: this.colors.horizon },
          ground: { value: this.colors.ground },
          halo: { value: this.colors.halo },
          disc: { value: this.colors.disc },
          toward: { value: this.toward },
          opacity
        },
        side: THREE.BackSide,
        depthWrite: false,
        transparent: true
      })
    const sphere = new THREE.SphereGeometry(1, 48, 24)
    this.mesh = new THREE.Mesh(sphere, material(this.opacity))
    this.mesh.scale.setScalar(radius)
    this.mesh.frustumCulled = false
    // First among the transparent objects, so the glass blends over it.
    this.mesh.renderOrder = -1
    this.envScene.add(new THREE.Mesh(sphere, material({ value: 1 })))
    this.pmrem = new THREE.PMREMGenerator(renderer)
  }

  /** Renders the dome again into the reflection map, after a change of its colours. */
  reflect(): THREE.Texture {
    this.cubeCamera.update(this.renderer, this.envScene)
    this.environment = this.pmrem.fromCubemap(
      this.cube.texture,
      this.environment
    )
    return this.environment.texture
  }

  /** Keeps the dome centred on the camera, so it looks infinitely far away. */
  follow(camera: THREE.Camera, opacity: number): void {
    this.opacity.value = opacity
    this.mesh.visible = opacity > 0
    this.mesh.position.copy(camera.position)
  }
}
