import { CONCOURSE, GROUND, PLATFORM } from './dimensions'
import type { Locale } from './locale'

// TML guide; 2025 set, C220
const LEVEL_MINUS_1 = 6.25
export const LEVEL_MINUS_2 = 3.6
export const LEVEL_MINUS_3 = -0.1
export const LEVEL_MINUS_4 = -3.7

export const FLOORS = [
  {
    floor: '+2',
    level: PLATFORM,
    use: { en: 'train platforms', pt: 'cais dos comboios' }
  },
  {
    floor: '+1',
    level: CONCOURSE,
    use: { en: 'ticket hall', pt: 'átrio das bilheteiras' }
  },
  {
    floor: '0',
    level: GROUND,
    use: { en: 'bus bays and taxis', pt: 'autocarros e táxis' }
  },
  {
    floor: '-2',
    level: LEVEL_MINUS_2,
    use: {
      en: 'gallery to the bus bays',
      pt: 'galeria de acesso aos autocarros'
    }
  },
  {
    floor: '-3',
    level: LEVEL_MINUS_3,
    use: { en: 'Metro ticket hall', pt: 'átrio do Metro' }
  },
  {
    floor: '-4',
    level: LEVEL_MINUS_4,
    use: { en: 'Metro platforms', pt: 'cais do Metro' }
  }
] as const satisfies readonly {
  floor: string
  level: number
  use: Record<Locale, string>
}[]

// 2025 set, A050
export const METRO_BASE = -6.2
// Lisbon Metro
export const METRO_RAIL = LEVEL_MINUS_4 - 0.95

export type RoomUse = 'metro' | 'concourse' | 'gallery' | 'technical' | 'stairs'

type Room = {
  name: string
  use: RoomUse
  x: [number, number]
  s: [number, number]
  z: [number, number]
}

export const ROOMS: Room[] = [
  // 2025 set, A060, C060; OSM
  {
    name: 'Metro platform hall',
    use: 'metro',
    x: [-62.2, -28.4],
    s: [-71.6, 71.6],
    z: [METRO_BASE, LEVEL_MINUS_3]
  },
  {
    name: 'Metro ticket hall',
    use: 'concourse',
    x: [-62.2, -28.4],
    s: [-71.6, 71.6],
    z: [LEVEL_MINUS_3, LEVEL_MINUS_2]
  },
  {
    name: 'Metro tracks to axis 08',
    use: 'metro',
    x: [-49, -41],
    s: [71.6, 107],
    z: [METRO_BASE, LEVEL_MINUS_3]
  },
  {
    name: 'Metro technical wing',
    use: 'technical',
    x: [-79, -49],
    s: [75, 107],
    z: [METRO_BASE, LEVEL_MINUS_2]
  },
  {
    name: 'Technical rooms, north',
    use: 'technical',
    x: [-73, -62.2],
    s: [19.5, 62],
    z: [METRO_BASE, LEVEL_MINUS_2]
  },
  {
    name: 'Technical rooms, south',
    use: 'technical',
    x: [-73, -62.2],
    s: [-63.6, -18.6],
    z: [METRO_BASE, LEVEL_MINUS_2]
  },
  // 2025 set, C060
  {
    name: 'East shaft',
    use: 'stairs',
    x: [-28.4, -11.5],
    s: [-12.9, 12.9],
    z: [LEVEL_MINUS_3, GROUND]
  },
  {
    name: 'East shaft, upper end',
    use: 'stairs',
    x: [-11.5, 0],
    s: [-7, 7],
    z: [LEVEL_MINUS_3, GROUND]
  },
  {
    name: 'West shaft',
    use: 'stairs',
    x: [-78, -62.2],
    s: [-11.5, 11.5],
    z: [LEVEL_MINUS_3, GROUND]
  },
  {
    name: 'West shaft, outer end',
    use: 'stairs',
    x: [-89, -78],
    s: [-6, 6],
    z: [LEVEL_MINUS_3, GROUND]
  },
  // TML guide; OSM
  {
    name: 'Bus gallery',
    use: 'gallery',
    x: [-189, -62.2],
    s: [-7, 7],
    z: [LEVEL_MINUS_2, LEVEL_MINUS_1]
  },
  {
    name: 'West gallery',
    use: 'gallery',
    x: [-61, -52],
    s: [-72, 72],
    z: [LEVEL_MINUS_2, LEVEL_MINUS_1]
  }
]

// OSM
export const METRO_TRACKS_X = [-46.6, -43.6] as const
export const METRO_GAUGE = 1.435

// 2025 set, C220
export const TUNNEL_WIDTH = 10.5
export const TUNNEL_HEIGHT = 8.55
export const TUNNEL_CENTRE = -4.22

// OSM way IDs
export const OSM_METRO_PLATFORMS = [1495700628, 1495700629] as const
export const TUNNEL_START_SOUTH = -71.6
export const TUNNEL_START_NORTH = 107
