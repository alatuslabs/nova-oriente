// Converts OpenStreetMap extracts into the compact context file the viewer loads.
//
// Usage: bun scripts/build-context.ts <buildings.json> <shore.json>
//
// buildings.json is an Overpass API answer ("out geom") to:
//   [out:json];(way["building"](38.7610,-9.1075,38.7745,-9.0905);
//   relation["building"](38.7610,-9.1075,38.7745,-9.0905);
//   way["building:part"](38.7610,-9.1075,38.7745,-9.0905););out geom;
// shore.json is the OSM API map call for bbox -9.0930,38.7600,-9.0880,38.7760 (map.json),
// which contains the Tagus coastline and the Doca dos Olivais basin.
//
// Data © OpenStreetMap contributors, ODbL.

import {
  AXIS_00_NORTH,
  ORIGIN_LAT,
  ORIGIN_LON,
  TRACK_BEARING_DEG,
  ZONE_B_END,
  ZONE_C_END
} from '../src/model/dimensions'

type LatLon = { lat: number; lon: number }
type Tags = Record<string, string>
type Member = { type: string; role: string; geometry?: LatLon[] }
type OverpassElement = {
  type: string
  id: number
  tags?: Tags
  geometry?: LatLon[]
  members?: Member[]
}
type ApiElement = {
  type: string
  id: number
  lat?: number
  lon?: number
  nodes?: number[]
  tags?: Tags
}
type Point = [number, number]

const EARTH_RADIUS = 6_371_000
const theta = (TRACK_BEARING_DEG * Math.PI) / 180
const metresPerDegLat = (Math.PI / 180) * EARTH_RADIUS
const metresPerDegLon = metresPerDegLat * Math.cos((ORIGIN_LAT * Math.PI) / 180)

/** Projects to the plan frame: x east across the tracks, s north along them from axis 00. */
const project = ({ lat, lon }: LatLon): Point => {
  const east = (lon - ORIGIN_LON) * metresPerDegLon
  const north = (lat - ORIGIN_LAT) * metresPerDegLat
  const x = east * Math.cos(theta) - north * Math.sin(theta)
  const s = east * Math.sin(theta) + north * Math.cos(theta) - AXIS_00_NORTH
  return [Math.round(x * 10) / 10, Math.round(s * 10) / 10]
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null

const readElements = async <T>(path: string): Promise<T[]> => {
  const json: unknown = await Bun.file(path).json()
  if (!isObject(json) || !Array.isArray(json.elements)) {
    throw new Error(`${path}: expected an object with an "elements" array`)
  }
  // Both OSM endpoints return this shape; individual fields are checked where they are read.
  return json.elements as T[]
}

const area = (ring: Point[]): number => {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i] as Point
    const [x2, y2] = ring[(i + 1) % ring.length] as Point
    sum += x1 * y2 - x2 * y1
  }
  return sum / 2
}

const centroid = (ring: Point[]): Point => {
  const n = ring.length
  return [
    ring.reduce((a, p) => a + p[0], 0) / n,
    ring.reduce((a, p) => a + p[1], 0) / n
  ]
}

const contains = (ring: Point[], [px, py]: Point): boolean => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as Point
    const [xj, yj] = ring[j] as Point
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
      inside = !inside
  }
  return inside
}

/** Open ring: drops the closing point that repeats the first. */
const openRing = (points: Point[]): Point[] => {
  const first = points[0]
  const last = points[points.length - 1]
  return first && last && first[0] === last[0] && first[1] === last[1]
    ? points.slice(0, -1)
    : points
}

/** Joins the outer member ways of a multipolygon into one ring, or null if they do not close. */
const stitchOuter = (members: Member[]): Point[] | null => {
  const parts = members
    .filter((m) => m.role === 'outer' && m.geometry)
    .map((m) => (m.geometry ?? []).map(project))
  const ring = parts.shift()
  if (!ring) return null
  const same = (a: Point | undefined, b: Point | undefined) =>
    !!a && !!b && a[0] === b[0] && a[1] === b[1]
  while (parts.length > 0) {
    const end = ring[ring.length - 1]
    const i = parts.findIndex(
      (p) => same(p[0], end) || same(p[p.length - 1], end)
    )
    if (i < 0) return null
    const [next] = parts.splice(i, 1)
    if (!next) return null
    ring.push(...(same(next[0], end) ? next : next.reverse()).slice(1))
  }
  return same(ring[0], ring[ring.length - 1]) ? openRing(ring) : null
}

const metres = (value: string | undefined): number | null => {
  if (!value) return null
  const n = Number.parseFloat(value.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const LEVEL_HEIGHT = 3.2
const DEFAULT_HEIGHT = 12

const heightOf = (tags: Tags) => {
  const height = metres(tags.height)
  const levels = metres(tags['building:levels'])
  const minHeight = metres(tags.min_height)
  const minLevel = metres(tags['building:min_level'])
  return {
    top: height ?? (levels !== null ? levels * LEVEL_HEIGHT : DEFAULT_HEIGHT),
    base: minHeight ?? (minLevel !== null ? minLevel * LEVEL_HEIGHT : 0),
    known: height !== null || levels !== null
  }
}

// The station itself is modelled; skip anything whose centre falls on the deck.
const onStation = ([x, s]: Point) =>
  x > -55 && x < 53 && s > ZONE_C_END && s < ZONE_B_END

const [buildingsPath, shorePath] = Bun.argv.slice(2)
if (!buildingsPath || !shorePath) {
  throw new Error(
    'usage: bun scripts/build-context.ts <buildings.json> <shore.json>'
  )
}

const raw = (await readElements<OverpassElement>(buildingsPath)).flatMap(
  (el) => {
    const tags = el.tags ?? {}
    const kind = tags.building ?? tags['building:part']
    if (!kind || kind === 'roof' || kind === 'train_station') return []
    const ring =
      el.type === 'way' && el.geometry
        ? openRing(el.geometry.map(project))
        : el.type === 'relation' && el.members
          ? stitchOuter(el.members)
          : null
    if (!ring || ring.length < 3 || Math.abs(area(ring)) < 4) return []
    return [{ ring, tags, isPart: !tags.building && !!tags['building:part'] }]
  }
)

const partCentres = raw.filter((b) => b.isPart).map((b) => centroid(b.ring))
const buildings = raw
  .filter((b) => !onStation(centroid(b.ring)))
  // An outline that has building:part pieces inside it is drawn by those pieces.
  .filter((b) => b.isPart || !partCentres.some((c) => contains(b.ring, c)))
  .map(({ ring, tags }) => {
    const { top, base, known } = heightOf(tags)
    // Counter-clockwise rings extrude with outward faces.
    const ccw = area(ring) > 0 ? ring : [...ring].reverse()
    return { footprint: ccw, base, top, known }
  })

// Water: closed water areas, plus the river east of the coastline closed off far out.
const shore = await readElements<ApiElement>(shorePath)
const nodes = new Map<number, LatLon>()
for (const el of shore) {
  if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
    nodes.set(el.id, { lat: el.lat, lon: el.lon })
  }
}
const wayPoints = (el: ApiElement): Point[] =>
  (el.nodes ?? []).flatMap((id) => {
    const node = nodes.get(id)
    return node ? [project(node)] : []
  })

const REACH = 2500
const water: Point[][] = []
for (const el of shore) {
  if (el.type !== 'way') continue
  const tags = el.tags ?? {}
  const points = wayPoints(el)
  if (tags.natural === 'coastline') {
    // Land lies left of the way's direction, so the river is to the east of a northbound line.
    const inReach = points.filter(
      ([x, s]) => Math.abs(x) < REACH && Math.abs(s) < REACH
    )
    const first = inReach[0]
    const last = inReach[inReach.length - 1]
    if (first && last)
      water.push([...inReach, [REACH, last[1]], [REACH, first[1]]])
  } else if (tags.natural === 'water' && points.length > 3) {
    const ring = openRing(points)
    if (Math.abs(area(ring)) > 5000) water.push(ring)
  }
}

const out = {
  attribution: '© OpenStreetMap contributors (ODbL)',
  buildings,
  water
}
await Bun.write('src/data/context.json', JSON.stringify(out))
console.log(
  `wrote src/data/context.json: ${buildings.length} buildings ` +
    `(${buildings.filter((b) => b.known).length} with a height tag), ${water.length} water areas`
)
