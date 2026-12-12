import { trackRoute } from '@nova-oriente/model/approach-tracks'
import { TRACK_OFFSET } from '@nova-oriente/model/dimensions'
import { DIORAMA } from '@nova-oriente/model/diorama'
import { rowX } from '@nova-oriente/model/layout'
import * as THREE from 'three'
import { buildArch } from './arch'
import { buildCanopies } from './canopies'
import { buildCanopy } from './canopy'
import { buildContext } from './context'
import { buildDeck } from './deck'
import { buildDiorama } from './diorama'
import { buildFootbridges } from './footbridges'
import { arrivalCycle, Route, straightRoute, Train } from './life'
import { buildPassengers } from './passengers'
import { buildRailway } from './railway'
import { SectionDisplay } from './section'
import { buildUnderground } from './underground'

class SuburbanService {
  readonly train = new Train(
    4,
    24,
    {
      body: '#e8ebe7',
      band: '#20262c',
      stripe: '#3d8a5a'
    },
    undefined,
    false
  )
  private readonly route = new Route(trackRoute(rowX('R') + TRACK_OFFSET))
  private readonly run = arrivalCycle(
    this.route.distanceAtS(-48),
    this.route.distanceAtS(DIORAMA.south) - this.train.length - 5,
    this.route.distanceAtS(DIORAMA.north) + 5
  )
  private rear: number | null = null

  update(seconds: number): boolean {
    const rear = this.run(seconds)
    if (rear === this.rear) return false
    this.train.place(this.route, rear)
    this.rear = rear
    return true
  }
}

// Yield between builders so the page can handle input during loading.
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve))

export const buildStation = async () => {
  const scene = new THREE.Scene()
  for (const build of [
    buildDeck,
    buildCanopy,
    buildArch,
    buildCanopies,
    buildFootbridges,
    buildPassengers,
    buildRailway
  ]) {
    scene.add(build())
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
  const service = new SuburbanService()
  scene.add(highSpeed.group, alfa.group, service.train.group)
  const terrain = buildDiorama()
  await nextTask()
  const { underground, floors } = buildUnderground()
  await nextTask()
  const surroundings = buildContext()
  scene.add(
    terrain.slab,
    terrain.ground,
    terrain.underside,
    underground,
    surroundings
  )
  const section = new SectionDisplay(scene, terrain, surroundings, floors)
  return { scene, section, service }
}
