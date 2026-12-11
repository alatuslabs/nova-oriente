// Converts the OpenStreetMap extracts in sources/osm/ and the LiDAR tiles in sources/lidar/
// into packages/context/context.json, the compact context file the viewer loads.
// Usage: bun run context
//
// sources/osm/buildings.json.gz is an Overpass API answer ("out geom") to:
//   [out:json];(way["building"](38.7610,-9.1075,38.7745,-9.0905);
//   relation["building"](38.7610,-9.1075,38.7745,-9.0905);
//   way["building:part"](38.7610,-9.1075,38.7745,-9.0905););out geom;
// The other files are OSM API map calls (api/0.6/map.json?bbox=...), read in this order:
//   shore.json.gz      -9.0930,38.7600,-9.0880,38.7760, the Tagus coastline and the Doca dos
//                      Olivais basin;
//   strips/s1.json.gz  -9.1050,38.7450,-9.0930,38.7565, and s2 to s4 the strips of the same
//                      width up to latitude 38.7910;
//   map.json.gz        -9.1005,38.7665,-9.0980,38.7690, around the station.
// A change of order changes the output.
//
// A building without a height tag in OSM takes its height from the DGT LiDAR tiles
// (lidar.ts). sources/README.md tells how to get them.
//
// Data © OpenStreetMap contributors, ODbL. LiDAR © Direção-Geral do Território, CC BY 4.0.

import { join } from 'node:path'
import {
  AXIS_00_NORTH,
  BUS_TERMINAL,
  EXISTING_DECK_EAST,
  ORIGIN_LAT,
  ORIGIN_LON,
  OSM_BUS_TERMINAL_ROOF,
  OSM_EAST_CANOPIES,
  OSM_ENTRANCE_ROOF,
  TRACK_BEARING_DEG,
  ZONE_B_END,
  ZONE_C_END
} from '@nova-oriente/model/dimensions'
import { DIORAMA, insideDiorama } from '@nova-oriente/model/diorama'
import { DECK_WEST } from '@nova-oriente/model/layout'
import { edges, inside, segments } from '@nova-oriente/model/polygon'
import {
  METRO_TRACKS_X,
  OSM_METRO_PLATFORMS,
  TUNNEL_START_NORTH,
  TUNNEL_START_SOUTH
} from '@nova-oriente/model/underground'
import { measuredLevels, readLidar, terrainLevel, toTm06 } from './lidar'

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

/** The inverse of project, so a footprint finds its LiDAR cells where OSM put it. */
const unproject = ([x, s]: Point): LatLon => {
  const north0 = s + AXIS_00_NORTH
  const east = x * Math.cos(theta) + north0 * Math.sin(theta)
  const north = -x * Math.sin(theta) + north0 * Math.cos(theta)
  return {
    lat: ORIGIN_LAT + north / metresPerDegLat,
    lon: ORIGIN_LON + east / metresPerDegLon
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null

const readElements = async <T>(path: string): Promise<T[]> => {
  const json: unknown = JSON.parse(
    new TextDecoder().decode(Bun.gunzipSync(await Bun.file(path).bytes()))
  )
  if (!isObject(json) || !Array.isArray(json.elements)) {
    throw new Error(`${path}: expected an object with an "elements" array`)
  }
  // Both OSM endpoints return this shape. The code checks each field where it reads it.
  return json.elements as T[]
}

const area = (ring: Point[]): number =>
  edges(ring).reduce(
    (sum, [[x1, y1], [x2, y2]]) => sum + x1 * y2 - x2 * y1,
    0
  ) / 2

const centroid = (ring: Point[]): Point => {
  const n = ring.length
  return [
    ring.reduce((a, p) => a + p[0], 0) / n,
    ring.reduce((a, p) => a + p[1], 0) / n
  ]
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

const DEFAULT_HEIGHT = 12

/** Metres past the deck edges within which a building's centre counts as part of the station. */
const STATION_MARGIN = 2

// The model draws the station itself.
const onStation = ([x, s]: Point) =>
  x > DECK_WEST - STATION_MARGIN &&
  x < EXISTING_DECK_EAST + STATION_MARGIN &&
  s > ZONE_C_END &&
  s < ZONE_B_END

// Bun runs workspace scripts from the package folder, so paths start from this file.
const SOURCES = join(import.meta.dir, '../../../sources')
const OUTPUT = join(import.meta.dir, '../context.json')

const buildingsPath = join(SOURCES, 'osm/buildings.json.gz')
const mapPaths = [
  'shore',
  'strips/s1',
  'strips/s2',
  'strips/s3',
  'strips/s4',
  'map'
].map((name) => join(SOURCES, `osm/${name}.json.gz`))

const buildingElements = await readElements<OverpassElement>(buildingsPath)
const lidar = await readLidar(join(SOURCES, 'lidar'))

const tm06 = (p: Point): Point => {
  const { lat, lon } = unproject(p)
  return toTm06(lat, lon)
}
const round = (n: number) => Math.round(n * 10) / 10

/**
 * Absolute levels of a building: the ground and the top measured in the LiDAR, or the top from
 * an OSM height tag where a mapper gave one, otherwise guessed. Null for a footprint where the
 * LiDAR finds no building standing.
 */
const levelsOf = (tags: Tags, footprint: Point[], centre: Point) => {
  const measured = measuredLevels(lidar, footprint.map(tm06))
  if (measured === 'absent') return null
  const ground = measured?.ground ?? terrainLevel(lidar, tm06(centre)) ?? 0
  const tagged = metres(tags.height)
  const minHeight = metres(tags.min_height)
  if (tagged === null && measured === null)
    return {
      base: round(ground + (minHeight ?? 0)),
      top: round(ground + DEFAULT_HEIGHT),
      heightSource: 'guess'
    }
  const top = tagged === null ? (measured?.top ?? ground) : ground + tagged
  // A raised part gives its base only in storeys, so the storeys take their height from its top.
  const levels = metres(tags['building:levels'])
  const minLevel = metres(tags['building:min_level'])
  const raised =
    minHeight ??
    (minLevel !== null && levels ? ((top - ground) * minLevel) / levels : 0)
  return {
    base: round(ground + raised),
    top: round(top),
    heightSource: tagged === null ? 'lidar' : 'osm'
  }
}

const raw = buildingElements.flatMap((el) => {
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
  return [
    {
      id: `${el.type} ${el.id}`,
      ring,
      tags,
      isPart: !tags.building && !!tags['building:part']
    }
  ]
})

/** Counter-clockwise rings extrude and triangulate with upward, outward faces. */
const counterClockwise = (ring: Point[]): Point[] =>
  area(ring) > 0 ? ring : [...ring].reverse()

const partCentres = raw.filter((b) => b.isPart).map((b) => centroid(b.ring))
const absent: string[] = []
const buildings = raw
  .filter((b) => !onStation(centroid(b.ring)))
  // The model cuts no building open at the edge of the diorama.
  .filter((b) => b.ring.every(([x, s]) => insideDiorama(x, s)))
  // The building:part pieces inside an outline replace it.
  .filter((b) => b.isPart || !partCentres.some((c) => inside(c, b.ring)))
  .flatMap(({ id, ring, tags }) => {
    const footprint = counterClockwise(ring)
    const levels = levelsOf(tags, footprint, centroid(ring))
    if (levels) return [{ footprint, ...levels }]
    absent.push(id)
    return []
  })

/** The part of a ring on one side of a vertical or horizontal line (Sutherland–Hodgman). */
const clipHalf = (
  ring: Point[],
  axis: 0 | 1,
  limit: number,
  keep: 'below' | 'above'
): Point[] => {
  const isIn = (p: Point) =>
    keep === 'below' ? p[axis] <= limit : p[axis] >= limit
  return edges(ring).flatMap(([a, b]): Point[] => {
    const aIn = isIn(a)
    if (aIn === isIn(b)) return aIn ? [a] : []
    const t = (limit - a[axis]) / (b[axis] - a[axis])
    const cut: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    return aIn ? [a, cut] : [cut]
  })
}

const clipToDiorama = (ring: Point[]): Point[] =>
  clipHalf(
    clipHalf(
      clipHalf(
        clipHalf(ring, 0, DIORAMA.west, 'above'),
        0,
        DIORAMA.east,
        'below'
      ),
      1,
      DIORAMA.south,
      'above'
    ),
    1,
    DIORAMA.north,
    'below'
  )

/** Pieces of a polyline inside the diorama, cut exactly at its edges (Liang–Barsky). */
const clipLineToDiorama = (line: Point[]): Point[][] => {
  const pieces: Point[][] = []
  let piece: Point[] = []
  for (const [[ax, as], [bx, bs]] of segments(line)) {
    let t0 = 0
    let t1 = 1
    const dx = bx - ax
    const ds = bs - as
    for (const [p, q] of [
      [-dx, ax - DIORAMA.west],
      [dx, DIORAMA.east - ax],
      [-ds, as - DIORAMA.south],
      [ds, DIORAMA.north - as]
    ] as const) {
      if (p === 0) {
        if (q < 0) t1 = -1
      } else if (p < 0) t0 = Math.max(t0, q / p)
      else t1 = Math.min(t1, q / p)
    }
    if (t0 > t1) {
      if (piece.length > 1) pieces.push(piece)
      piece = []
      continue
    }
    const from: Point = [ax + dx * t0, as + ds * t0]
    const to: Point = [ax + dx * t1, as + ds * t1]
    if (piece.length === 0 || t0 > 0) {
      if (piece.length > 1) pieces.push(piece)
      piece = [from]
    }
    piece.push(to)
    if (t1 < 1) {
      pieces.push(piece)
      piece = []
    }
  }
  if (piece.length > 1) pieces.push(piece)
  return pieces.map((p) => p.map(([x, s]) => [round(x), round(s)]))
}

/** Drops points that move a line by less than a tolerance (Douglas–Peucker). */
const simplify = (line: Point[], tolerance = 0.4): Point[] => {
  const first = line[0]
  const last = line.at(-1)
  if (line.length < 3 || !first || !last) return line
  const [ax, as] = first
  const [bx, bs] = last
  const length = Math.hypot(bx - ax, bs - as) || 1
  let worst = 0
  let index = 0
  line.slice(1, -1).forEach(([px, ps], k) => {
    const d = Math.abs((bx - ax) * (as - ps) - (ax - px) * (bs - as)) / length
    if (d > worst) {
      worst = d
      index = k + 1
    }
  })
  if (worst <= tolerance) return [first, last]
  return [
    ...simplify(line.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(line.slice(index), tolerance)
  ]
}

const wayRing = (id: number): Point[] => {
  const el = buildingElements.find((e) => e.type === 'way' && e.id === id)
  if (!el?.geometry)
    throw new Error(`OSM way ${id} is missing from ${buildingsPath}`)
  return counterClockwise(openRing(el.geometry.map(project)))
}

const stationRoofs = {
  westEntrance: clipHalf(
    wayRing(OSM_BUS_TERMINAL_ROOF),
    0,
    BUS_TERMINAL.westPortal,
    'below'
  ),
  entrance: wayRing(OSM_ENTRANCE_ROOF),
  eastCanopies: OSM_EAST_CANOPIES.map(wayRing)
}

// OSM API map extracts: nodes and ways merged across files, each way once.
const nodes = new Map<number, LatLon>()
const treeNodes = new Set<number>()
const ways = new Map<number, ApiElement>()
for (const path of mapPaths) {
  for (const el of await readElements<ApiElement>(path)) {
    if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
      nodes.set(el.id, { lat: el.lat, lon: el.lon })
      if (el.tags?.natural === 'tree') treeNodes.add(el.id)
    } else if (el.type === 'way') {
      ways.set(el.id, el)
    }
  }
}
const nodePoint = (id: number | undefined): Point | null => {
  const node = id === undefined ? undefined : nodes.get(id)
  return node ? project(node) : null
}
const wayPoints = (el: ApiElement): Point[] =>
  (el.nodes ?? []).flatMap((id) => {
    const p = nodePoint(id)
    return p ? [p] : []
  })

// Water: closed water areas, plus the river east of the coastline closed off far out.
const REACH = 2500
const water: Point[][] = []
for (const el of ways.values()) {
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
const dioramaWater = water
  .map((ring) =>
    clipToDiorama(ring).map(([x, s]): Point => [round(x), round(s)])
  )
  .filter((ring) => ring.length >= 3)

type RoadClass = 'major' | 'minor' | 'service' | 'path'
const ROAD_CLASSES: Record<string, RoadClass> = {
  motorway: 'major',
  motorway_link: 'major',
  trunk: 'major',
  trunk_link: 'major',
  primary: 'major',
  primary_link: 'major',
  secondary: 'major',
  secondary_link: 'major',
  tertiary: 'minor',
  tertiary_link: 'minor',
  residential: 'minor',
  unclassified: 'minor',
  living_street: 'minor',
  service: 'service',
  footway: 'path',
  cycleway: 'path',
  path: 'path',
  pedestrian: 'path',
  bridleway: 'path'
}
const GREEN_LANDUSE = ['grass', 'recreation_ground', 'meadow', 'village_green']
const GREEN_LEISURE = ['park', 'garden', 'playground', 'pitch']
const GREEN_NATURAL = ['scrub', 'wood', 'heath', 'grassland']
const TREE_ROW_SPACING = 7

const underground = (t: Tags) =>
  t.tunnel === 'yes' ||
  t.indoor === 'yes' ||
  Number(t.layer ?? 0) < 0 ||
  Number(t.level ?? 0) < 0
const isGreen = (t: Tags) =>
  GREEN_LANDUSE.includes(t.landuse ?? '') ||
  GREEN_LEISURE.includes(t.leisure ?? '') ||
  GREEN_NATURAL.includes(t.natural ?? '')
const isPaving = (t: Tags) =>
  ((t.highway === 'pedestrian' || t.highway === 'footway') &&
    t.area === 'yes') ||
  t['area:highway'] !== undefined ||
  t.place === 'square'

const roads: Record<RoadClass, Point[][]> = {
  major: [],
  minor: [],
  service: [],
  path: []
}
const greens: Point[][] = []
const paving: Point[][] = []
const trees: Point[] = []

for (const id of treeNodes) {
  const p = nodePoint(id)
  if (p && insideDiorama(p[0], p[1])) trees.push(p)
}

for (const el of ways.values()) {
  const tags = el.tags ?? {}
  if (underground(tags)) continue
  const points = wayPoints(el)
  const ids = el.nodes ?? []
  const closed = ids.length > 3 && ids[0] === ids[ids.length - 1]
  const target = closed
    ? (isGreen(tags) && greens) || (isPaving(tags) && paving) || null
    : null
  if (target) {
    const ring = clipToDiorama(openRing(points)).map(
      ([x, s]): Point => [round(x), round(s)]
    )
    if (ring.length >= 3) target.push(counterClockwise(ring))
    continue
  }
  const kind = tags.highway ? ROAD_CLASSES[tags.highway] : undefined
  if (kind && tags.area !== 'yes') {
    roads[kind].push(...clipLineToDiorama(simplify(points)))
  }
  if (tags.natural === 'tree_row') {
    for (const piece of clipLineToDiorama(points)) {
      piece.forEach((b, i) => {
        const a = piece[i - 1]
        if (!a) return
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (let d = 0; d < length; d += TREE_ROW_SPACING) {
          const t = d / length
          trees.push([
            round(a[0] + (b[0] - a[0]) * t),
            round(a[1] + (b[1] - a[1]) * t)
          ])
        }
      })
    }
  }
}

const metroPlatforms = OSM_METRO_PLATFORMS.map((id) => {
  const way = ways.get(id)
  if (!way) throw new Error(`OSM way ${id} (Metro platform) is missing`)
  return counterClockwise(
    openRing(wayPoints(way)).map(([x, s]): Point => [round(x), round(s)])
  )
})

/**
 * Across-track position where a polyline reaches s. When the line passes s more than once, the
 * crossing nearest to a reference x wins. Null if the line never reaches s.
 */
const xAtS = (line: Point[], s: number, near: number): number | null => {
  let best: number | null = null
  for (const [a, b] of segments(line)) {
    if ((a[1] - s) * (b[1] - s) <= 0 && a[1] !== b[1]) {
      const x = a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1])
      if (best === null || Math.abs(x - near) < Math.abs(best - near)) best = x
    }
  }
  return best
}

/**
 * The Red Line runs as two tracks in one bore. Each tunnel centre line is the mean of its two
 * OSM tracks, from the station box out past the edge of the diorama.
 */
const redLine = [...ways.values()]
  .filter(
    (w) => w.tags?.railway === 'subway' && w.tags.name === 'Linha Vermelha'
  )
  .map(wayPoints)
const tunnel = (from: number, to: number): Point[] => {
  const step = Math.sign(to - from) * 4
  // Start between the two platform tracks and follow each track from point to point.
  let x = (METRO_TRACKS_X[0] + METRO_TRACKS_X[1]) / 2
  const lines = redLine.filter(
    (l) => xAtS(l, from, x) !== null && xAtS(l, to, x) !== null
  )
  if (lines.length === 0)
    throw new Error(`no Metro track runs from s = ${from} to ${to}`)
  const points: Point[] = []
  for (let s = from; Math.sign(to - s) === Math.sign(step); s += step) {
    const xs = lines.flatMap((l) => {
      const at = xAtS(l, s, x)
      return at === null ? [] : [at]
    })
    x = xs.reduce((a, b) => a + b, 0) / xs.length
    points.push([round(x), round(s)])
  }
  return points
}
const metroTunnels = {
  south: tunnel(TUNNEL_START_SOUTH, DIORAMA.south - 20),
  north: tunnel(TUNNEL_START_NORTH, DIORAMA.north + 20)
}

/**
 * Terrain levels in decimetres every TERRAIN_STEP metres over the square, row by row from the
 * south-west corner, from the DGT terrain model. Null over the Tagus and its docks.
 */
const TERRAIN_STEP = 4
const terrainColumns =
  Math.round((DIORAMA.east - DIORAMA.west) / TERRAIN_STEP) + 1
const terrainRows =
  Math.round((DIORAMA.north - DIORAMA.south) / TERRAIN_STEP) + 1
const terrain = {
  step: TERRAIN_STEP,
  columns: terrainColumns,
  rows: terrainRows,
  decimetres: Array.from({ length: terrainRows }, (_, j) =>
    Array.from({ length: terrainColumns }, (_, i) => {
      const level = terrainLevel(
        lidar,
        tm06([
          DIORAMA.west + i * TERRAIN_STEP,
          DIORAMA.south + j * TERRAIN_STEP
        ])
      )
      return level === null ? null : Math.round(level * 10)
    })
  ).flat()
}

const out = {
  terrain,
  attribution: '© OpenStreetMap contributors (ODbL)',
  lidarAttribution: '© Direção-Geral do Território (CC BY 4.0)',
  buildings,
  water: dioramaWater,
  roads,
  greens,
  paving,
  trees,
  stationRoofs,
  metroPlatforms,
  metroTunnels
}
await Bun.write(OUTPUT, JSON.stringify(out))
console.log(
  `wrote packages/context/context.json: ${buildings.length} buildings ` +
    `(heights: ${['osm', 'lidar', 'guess'].map((s) => `${buildings.filter((b) => b.heightSource === s).length} ${s}`).join(', ')}), ` +
    `${dioramaWater.length} water areas, ` +
    `${Object.values(roads).flat().length} road lines, ${greens.length} green areas, ` +
    `${trees.length} trees`
)
if (absent.length > 0)
  console.log(
    `left out ${absent.length} OSM buildings that the LiDAR does not find standing: ` +
      absent.join(', ')
  )
