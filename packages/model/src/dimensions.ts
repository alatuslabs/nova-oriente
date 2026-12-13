// Dimensions in metres; levels are absolute ("cotas"). Sheet refs: 2025 set (Anexo 9.1 C) unless noted.

// 2025 set; OSM
export const MODULE = 16.97
export const HALF_MODULE = MODULE / 2

// OSM
export const TRACK_BEARING_DEG = 4.05
export const ORIGIN_LAT = 38.7678
export const ORIGIN_LON = -9.0992
export const ISLAND_Q_X = -14.6
export const AXIS_00_NORTH = 3.05

// 2025 set, A120, A210 (axis S has no columns)
export const ROWS = ['O', 'P', 'Q', 'R', 'T', 'U'] as const
export type RowName = (typeof ROWS)[number]
export const NEW_ROWS: readonly [RowName, RowName] = ['O', 'P']

// 2025 set, A130
export const EXISTING_COLUMN_RANGE = 7
export const NEW_COLUMN_RANGE = 11
export const OVERHANG_ACROSS = 9.74
export const OVERHANG_ALONG = 8.25

// 2025 set, A100, A120
export const GROUND = 9.2
export const PLATFORM = 20.25
// IP brief 2024; 2025 set
export const RAIL = PLATFORM - 0.76
// 2025 set, C120
export const DECK_SOFFIT = PLATFORM - 3.2
// Estimate
export const APPROACH_SOFFIT = DECK_SOFFIT + 0.6

// 2025 set, A200, C120, C130, C220
export const ROOF_LOW = 36.9
export const ROOF_TOP = 43.5
export const ROOF_SLOPE = (ROOF_TOP - ROOF_LOW) / MODULE
export const GLAZING_PITCH = 0.75

// 2025 set, C220
export const BRANCH_APEX = 39.8
export const BRANCH_APEX_ANGLE_DEG = 42
export const SHAFT_FORK = 28

// 2025 set, A200, C120, C220, C221
export const ARCH_HALF_SPAN = 110.305
export const ARCH_SPRING = PLATFORM
export const ARCH_CROWN_TOP = 73.8
export const ARCH_RIB_DEPTH = 1.8
export const ARCH_RIB_WIDTH_CROWN = 5
export const ARCH_RIB_WIDTH_SPRING = 1.1
export const ARCH_RIB_FLAT = 0.7
export const ARCH_RIB_EDGE_DEPTH = 0.6
export const ARCH_BASE_LENGTH = 8.9
export const ARCH_BASE_TOP = 27
// 2025 set, C120, C220, Anexo 9.3
export const ARCH_HANGER_RANGE = 4
export const HANGER_SPACING = 0.7
export const HANGER_DIAMETER = 0.08
// 2025 set, C220
export const ARCH_BRACE_TOP = 51.2
export const ARCH_BRACE_BOTTOM = 43.8

// OSM; 2025 set, A120
export const PLATFORM_WIDTH = 9
export const TRACK_OFFSET = 6.29
export const EXISTING_PLATFORM_LENGTH = 308.7
export const EXISTING_PLATFORM_NOSE = (308.7 - 292.3) / 2
export const NEW_PLATFORM_LENGTH = 439.3
export const NEW_PLATFORM_NOSE = (439.3 - 421.4) / 2
export const TRACK_GAUGE = 1.668

// Anexo 9.1 A, sheets 019–020
export const TRACK_JOIN = 150

// Anexo 9.1 A, sheets 019–020 (VAR long profile; chainage = s + 13027.4 m)
export const RAIL_PROFILE: readonly (readonly [s: number, level: number])[] = [
  [-153.9, 19.682],
  [-52.9, 19.48],
  [165.9, 19.48],
  [328.3, 19.804],
  [362.5, 19.834]
]

// OSM way IDs
export const OSM_BUS_TERMINAL_ROOF = 884552859
export const OSM_ENTRANCE_ROOF = 1318924211
export const OSM_EAST_CANOPIES = [1015870545, 1015870546] as const

// 2025 set, A100–A120; OSM 884552859
const retained = { tip: 52.9, island: 46.2, outerFork: null }
const extended = { tip: 71, outerFork: 46.7 }
export const BUS_BAYS = [
  { x: -161, ...retained },
  { x: -137.85, ...retained },
  { x: -114.65, ...retained },
  { x: -91.45, ...extended, island: 69 },
  { x: -68.3, ...extended, island: 70.5 }
] as const

export const BUS_TERMINAL = {
  westPortal: -195.5,
  eastPortal: -181.2,
  eastEnd: -60.7,
  spineHalfWidth: 7.4,
  wingHalfWidth: 4.65,
  taper: 15.8,
  ribPitch: 1.5,
  fork: 24.5
} as const

// 2025 set, A120, A210; DGT MDS-50cm
export const ENTRANCE_CROWN = 17.65
export const ENTRANCE_TIP = 18.35
export const ENTRANCE_RADIUS = 24.5
export const ENTRANCE_RIB_PITCH = 1.22

// 2025 set, A100–A120, A210, A300
export const EAST_BAY = {
  roofCrown: 17.55,
  roofSpring: 14.2,
  roofSetback: 1.5,
  edgeSoffit: 18.1,
  ribPitch: 0.9,
  balconyHalfSpan: 15.3,
  balconyProjection: 0.55,
  balconySoffit: 11.7,
  balconyEnd: 13.65,
  parapet: 1.1,
  gallerySetback: 2,
  shopHalfSpan: 14.6,
  shopSetback: 0.3,
  shopDepth: 8.5,
  stairWidth: 1.8,
  stairRun: 8.5,
  pierJoint: 12.2
} as const

// 2025 set, A110
export const CONCOURSE = 14

// 2025 set, A100, A110, A210; Betar
export const FOOTBRIDGE_LENGTH = 87
export const FOOTBRIDGE_WIDTH = 2.4
export const FOOTBRIDGE_PARAPET = 1.1
export const FOOTBRIDGE_DEPTH = 0.9
export const FOOTBRIDGE_ARCH_FROM = 25.5
export const FOOTBRIDGE_ARCH_TO = 84.3
export const FOOTBRIDGE_ARCH_OFFSET = 6.8
export const FOOTBRIDGE_ARCH_RISE = 2.9
export const FOOTBRIDGE_HANGER_SPACING = 2.4
export const FOOTBRIDGE_MAST_AT = 11.8
export const FOOTBRIDGE_MAST_FOOT = 3.1
export const FOOTBRIDGE_MAST_HEAD = 5.6
export const FOOTBRIDGE_STAY_TO = 22.7

// OSM; calatrava.com; 2025 set, A200, C220
export const EXISTING_DECK_WEST = -29.1
export const EXISTING_DECK_EAST = 50.8
export const EXISTING_DECK_HALF_LENGTH = 130
export const NEW_DECK_EDGE_PAST_O = 4.5
export const ZONE_B_END = ARCH_HALF_SPAN + 127.26
export const ZONE_C_END = -(ARCH_HALF_SPAN + 155.11)

// 2025 set, A120, A300, C220
export const WIND_SCREEN_HEIGHT = 5.6
export const WIND_SCREEN_LEAN_DEG = 15
export const EAST_SCREEN_PANELS = 6
export const EAST_SCREEN_PITCH = MODULE / 8

// 2025 set, A200
export const PIER_AXES = [
  -110.31, -67.88, -16.97, 16.97, 67.89, 110.31
] as const

export const VIADUCT_AXES = [
  ZONE_C_END,
  ZONE_C_END + 38.78,
  ZONE_C_END + 77.56,
  ZONE_C_END + 116.34,
  ARCH_HALF_SPAN + 25.44,
  ARCH_HALF_SPAN + 59.38,
  ARCH_HALF_SPAN + 93.32,
  ZONE_B_END
] as const
