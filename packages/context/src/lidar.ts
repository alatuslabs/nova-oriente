// DGT 2024 LiDAR (MDS-50cm / MDT-50cm, EPSG:3763). © Direção-Geral do Território, CC BY 4.0.

import { distanceToRing, inside } from '@nova-oriente/model/polygon'
import { fromArrayBuffer } from 'geotiff'

type Point = [number, number]

// GRS80 / PT-TM06 (EPSG:3763)
const A = 6_378_137
const F = 1 / 298.257222101
const E2 = F * (2 - F)
const EP2 = E2 / (1 - E2)
const LAT0 = 39 + 40 / 60 + 5.73 / 3600
const LON0 = -(8 + 7 / 60 + 59.19 / 3600)
const PT_TM06 = 3763

const radians = (deg: number) => (deg * Math.PI) / 180

// Snyder 1987, eq. 3-21
const meridianArc = (phi: number) =>
  A *
  ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi -
    ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) *
      Math.sin(2 * phi) +
    ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi) -
    ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi))

const ARC0 = meridianArc(radians(LAT0))

// Snyder 1987, eqs. 8-9, 8-10
export const toTm06 = (lat: number, lon: number): Point => {
  const phi = radians(lat)
  const sin = Math.sin(phi)
  const cos = Math.cos(phi)
  const n = A / Math.sqrt(1 - E2 * sin * sin)
  const t = (sin / cos) ** 2
  const c = EP2 * cos * cos
  const a = radians(lon - LON0) * cos
  const m =
    n *
    (a +
      ((1 - t + c) * a ** 3) / 6 +
      ((5 - 18 * t + t * t + 72 * c - 58 * EP2) * a ** 5) / 120)
  const p =
    meridianArc(phi) -
    ARC0 +
    n *
      (sin / cos) *
      (a ** 2 / 2 +
        ((5 - t + 9 * c + 4 * c * c) * a ** 4) / 24 +
        ((61 - 58 * t + t * t + 600 * c - 330 * EP2) * a ** 6) / 720)
  return [m, p]
}

type Raster = {
  west: number
  north: number
  cell: number
  width: number
  height: number
  values: ArrayLike<number>
  noData: number | null
}

const readRaster = async (path: string): Promise<Raster> => {
  const tiff = await fromArrayBuffer(await Bun.file(path).arrayBuffer())
  const image = await tiff.getImage()
  const crs = image.getGeoKeys()?.ProjectedCSTypeGeoKey
  if (crs !== PT_TM06)
    throw new Error(`${path}: expected EPSG:${PT_TM06}, found ${crs}`)
  const [west, north] = image.getOrigin()
  const [cell, negativeCell] = image.getResolution()
  if (
    west === undefined ||
    north === undefined ||
    cell === undefined ||
    negativeCell !== -cell
  )
    throw new Error(`${path}: expected square cells in rows from the north`)
  if (west % cell !== 0 || north % cell !== 0)
    throw new Error(
      `${path}: origin ${west}, ${north} is off the ${cell} m grid`
    )
  const [values] = await image.readRasters({ samples: [0] })
  if (!values) throw new Error(`${path}: no raster band`)
  return {
    west,
    north,
    cell,
    width: image.getWidth(),
    height: image.getHeight(),
    values,
    noData: image.getGDALNoData()
  }
}

export type Lidar = { cell: number; surface: Raster[]; terrain: Raster[] }

const readModel = async (dir: string, model: 'MDS' | 'MDT') => {
  const paths = await Array.fromAsync(
    new Bun.Glob(`${model}-50cm-*.{tif,tiff}`).scan({
      cwd: dir,
      absolute: true
    })
  )
  if (paths.length === 0) throw new Error(`${dir}: no ${model}-50cm tiles`)
  return Promise.all(paths.sort().map(readRaster))
}

export const readLidar = async (dir: string): Promise<Lidar> => {
  const surface = await readModel(dir, 'MDS')
  const terrain = await readModel(dir, 'MDT')
  const cell = surface[0]?.cell
  if (
    cell === undefined ||
    [...surface, ...terrain].some((t) => t.cell !== cell)
  )
    throw new Error(`${dir}: expected tiles of one cell size`)
  return { cell, surface, terrain }
}

const valueAt = (tiles: Raster[], [m, p]: Point): number | null => {
  for (const r of tiles) {
    const col = Math.floor((m - r.west) / r.cell)
    const row = Math.floor((r.north - p) / r.cell)
    if (col < 0 || row < 0 || col >= r.width || row >= r.height) continue
    const v = r.values[row * r.width + col]
    return v === undefined || v === r.noData ? null : v
  }
  throw new Error(`no LiDAR tile covers PT-TM06 ${m}, ${p}`)
}

const INSET = 0.5
const MIN_CELLS = 4
const STANDING = 2
// 3D BAG LoD1.2
const ROOF_PERCENTILE = 0.7

const percentile = (sorted: number[], q: number): number =>
  sorted[Math.floor(q * (sorted.length - 1))] ?? Number.NaN

export const terrainLevel = (lidar: Lidar, point: Point): number | null => {
  const v = valueAt(lidar.terrain, point)
  return v === 0 ? null : v
}

export const measuredLevels = (
  lidar: Lidar,
  ring: Point[]
): { ground: number; top: number } | 'absent' | null => {
  const { cell } = lidar
  const ms = ring.map((p) => p[0])
  const ps = ring.map((p) => p[1])
  const heights: number[] = []
  const tops: number[] = []
  let ground = Number.POSITIVE_INFINITY
  for (
    let i = Math.floor(Math.min(...ms) / cell);
    i * cell < Math.max(...ms);
    i++
  ) {
    for (
      let j = Math.floor(Math.min(...ps) / cell);
      j * cell < Math.max(...ps);
      j++
    ) {
      const centre: Point = [(i + 0.5) * cell, (j + 0.5) * cell]
      if (!inside(centre, ring) || distanceToRing(centre, ring) < INSET)
        continue
      const top = valueAt(lidar.surface, centre)
      const terrain = valueAt(lidar.terrain, centre)
      // DGT tiles encode water as 0 in both MDS and MDT.
      if (top === null || terrain === null || (top === 0 && terrain === 0))
        continue
      heights.push(top - terrain)
      tops.push(top)
      ground = Math.min(ground, terrain)
    }
  }
  if (heights.length < MIN_CELLS) return null
  heights.sort((a, b) => a - b)
  if (percentile(heights, 0.5) < STANDING) return 'absent'
  tops.sort((a, b) => a - b)
  return { ground, top: percentile(tops, ROOF_PERCENTILE) }
}
