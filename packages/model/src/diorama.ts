/**
 * The square of Lisbon the model shows, in the plan frame (metres from the OSM origin across
 * the tracks, metres from axis 00 along them). It holds the station with its approaches, the
 * bus terminal and a strip of the Tagus. Everything outside is cut away.
 */
export const DIORAMA = {
  west: -380,
  east: 560,
  south: -480,
  north: 460,
  /** Level of the underside of the slab, below the earth layers shown on its sides. */
  base: -60
} as const

export const insideDiorama = (x: number, s: number): boolean =>
  x >= DIORAMA.west &&
  x <= DIORAMA.east &&
  s >= DIORAMA.south &&
  s <= DIORAMA.north
