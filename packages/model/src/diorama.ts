export const DIORAMA = {
  west: -380,
  east: 560,
  south: -480,
  north: 460,
  base: -60
} as const

export const insideDiorama = (x: number, s: number): boolean =>
  x >= DIORAMA.west &&
  x <= DIORAMA.east &&
  s >= DIORAMA.south &&
  s <= DIORAMA.north
