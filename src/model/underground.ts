// What lies under the station, with where each piece comes from.
//
// Sources, referred to below by short name:
//   guide         TML / APD wayfinding guide for blind and low-vision passengers, November 2025:
//                 seven floors, from +2 (train platforms) down to -4 (Metro platforms).
//   plan -4       "Planta do nível -4, cota -3.70 m, zona A" 1:500 (assets/HUrMnAdWoAAHk86.jpeg)
//   section 00    the 1:250 cross-section, whose level marks give every floor below.
//   OSM           OpenStreetMap: Metro platforms, tracks and tunnels, and the stairs from the -2
//                 gallery to the bus bays.
//
// Rooms are boxes in the plan frame (x across, s along, metres) between two levels.

import { GROUND } from './dimensions'

/** Floor levels, by the station's own floor numbers (guide) and level marks (section 00). */
export const FLOORS = [
  { floor: '+2', level: 20.25, use: 'train platforms' },
  { floor: '+1', level: 14, use: 'ticket hall, walkway to the bus bays' },
  { floor: '0', level: GROUND, use: 'bus bays and taxis' },
  {
    floor: '-2',
    level: 3.6,
    use: 'gallery between the Metro and the bus bays'
  },
  { floor: '-3', level: -0.1, use: 'Metro ticket hall' },
  { floor: '-4', level: -3.7, use: 'Metro platforms' }
] as const

/** Floor -1 is a car park, which the model leaves out; its floor caps the -2 gallery. */
export const LEVEL_MINUS_1 = 6.25
export const LEVEL_MINUS_2 = 3.6
export const LEVEL_MINUS_3 = -0.1
export const LEVEL_MINUS_4 = -3.7
/** Underside of the Metro structure (section 00, lowest level mark). */
export const METRO_BASE = -6.2
/** Top of the Metro rails: platforms stand about a metre above them (Lisbon Metro). */
export const METRO_RAIL = LEVEL_MINUS_4 - 0.95

export type RoomUse = 'metro' | 'concourse' | 'gallery' | 'technical' | 'stairs'

export type Room = {
  name: string
  use: RoomUse
  x: [number, number]
  s: [number, number]
  z: [number, number]
}

export const ROOMS: Room[] = [
  // Metro station (plan -4, matching OSM's station outline x -61..-29, s -71..105).
  {
    name: 'Metro platform hall',
    use: 'metro',
    x: [-62.2, -28.4],
    s: [-71.6, 72.5],
    z: [METRO_BASE, LEVEL_MINUS_3]
  },
  {
    name: 'Metro ticket hall',
    use: 'concourse',
    x: [-62.2, -28.4],
    s: [-71.6, 72.5],
    z: [LEVEL_MINUS_3, LEVEL_MINUS_2]
  },
  {
    name: 'Metro tracks to axis 08',
    use: 'metro',
    x: [-49, -41],
    s: [72.5, 107],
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
  // Stair and escalator shafts in the middle of the box, east and west (plan -4).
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
  // Floor -2 (guide): the gallery under the bus terminal with stairs to every bus bay, and the
  // gallery along the west side of the Metro box (OSM footway, layer -1).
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

/** Stairs from the bus gallery up to the five bus bays, A to E (OSM steps, level -1 to 0). */
export const BUS_BAY_STAIRS_X = [-68, -91, -115, -138, -161] as const

/** Metro track centres at the platforms (OSM stop positions). */
export const METRO_TRACKS_X = [-46.6, -43.6] as const
/** Standard gauge (OSM gauge=1435 on the Red Line). */
export const METRO_GAUGE = 1.435

/**
 * Double-track Metro tunnel, as section 08 draws it where it leaves the station northward:
 * 10.9 m wide, 8.5 m high, from -9.0 to -0.5.
 */
export const TUNNEL_WIDTH = 10.9
export const TUNNEL_HEIGHT = 8.5
export const TUNNEL_CENTRE = -4.75

/** The two Metro platforms, which the model reads from OpenStreetMap. */
export const OSM_METRO_PLATFORMS = [1495700628, 1495700629] as const
/** Where the tunnels leave the station box: its south end and the end of the track box at 08. */
export const TUNNEL_START_SOUTH = -71.6
export const TUNNEL_START_NORTH = 107
