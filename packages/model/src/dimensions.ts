// This file holds each measured dimension of the model with its source.
//
// The comments below cite these sources by short name:
//   cross-sections  2025 set, C220: sections on axes 08, 00 and 01, 1:250, read off a
//                   low-resolution copy of the sheet and an enlarged crop of section 00
//   long-section    2025 set, C060: long section on axis M, zone A, with the plan of level -4,
//                   1:500, read off a low-resolution copy
//   elevations      2025 set, A300: east and west elevations, 1:1000, read off a low-resolution
//                   copy
//   OSM             OpenStreetMap ways of the existing station (rails, platforms, roof outline)
//   2025 set        the full Calatrava drawing set of 2025 in the environmental impact study
//                   (consultation PF0103 on participa.pt, Anexo 9.1 C), cited by sheet where read
//                   off the sheet itself: plans of levels -5 to +2 and of the roof (A050 to
//                   A130), long sections on axes O, M and P (A200) and sections 00, 02 and 03
//                   (A210), 1:1000; long section on axis M with the plan of level +2 (C120) and
//                   roof plans (C130, D130 to D133), 1:500; sections 08, 00 and 01 (C220) and
//                   section 00 with the long section on axis M (C221), 1:250; and the study's
//                   main report (Relatório Síntese, part A, section 3.4.2.4.1.4)
//
// Levels are the absolute levels ("cotas", metres) written on the drawings. Lengths read off
// the low-resolution copies by pixel measurement carry roughly ±0.3 m of error at 1:250 and
// ±0.6 m at 1:500. The sheets themselves embed their sections as 600 dpi images and their plans
// as vectors, so readings from them carry about ±0.05 m at 1:250 and 1:500 and ±0.1 m at 1:1000.

/**
 * Plan grid of the roof columns, square and aligned with the tracks. Every axis spacing on
 * the drawings is a whole multiple of half this value (16.97, 25.46, 33.94, 42.43 m). The
 * existing islands in OSM are 17.0, 16.95 and 16.95 m apart.
 */
export const MODULE = 16.97
export const HALF_MODULE = MODULE / 2

/** Bearing of the tracks, degrees east of true north (OSM, Linha do Norte through the station). */
export const TRACK_BEARING_DEG = 4.05

/** Geographic origin of the plan frame: the point the OSM data was projected around. */
export const ORIGIN_LAT = 38.7678
export const ORIGIN_LON = -9.0992

/**
 * Across-track position (metres east of the origin) of island platform Q, the westernmost
 * existing island (OSM platforms 1 and 2 span -19.1 to -10.1).
 */
export const ISLAND_Q_X = -14.6

/**
 * Along-track position of axis 00 (metres north of the origin). It is the middle column of the
 * existing 15-module roof, whose OSM outline runs from -124.3 to 130.4.
 */
export const AXIS_00_NORTH = 3.05

/**
 * Rows of columns from west to east, named by their axes. O and P are new; Q, R, T and U are the
 * 1998 rows. Axis S runs halfway between R and T, on the centre line of the 1998 station, and
 * has no columns (2025 set, A120, A210).
 */
export const ROWS = ['O', 'P', 'Q', 'R', 'T', 'U'] as const
export type RowName = (typeof ROWS)[number]
export const NEW_ROWS: readonly [RowName, RowName] = ['O', 'P']

/**
 * Column index range along the tracks, as multiples of MODULE from axis 00. The roof plan draws 15
 * columns in each 1998 row and 23 in each new row, whose roof runs 5 modules past axes 08 and 01
 * into zones B and C (2025 set, A130).
 */
export const EXISTING_COLUMN_RANGE = 7
export const NEW_COLUMN_RANGE = 11

/**
 * Roof overhang past the last column. Across the tracks the roof ends 9.74 m past row O and
 * 9.74 m past row U. Along them it ends 8.21 m to 8.32 m past the end columns of both roofs (2025
 * set, A130). Between the columns the modules meet halfway.
 */
export const OVERHANG_ACROSS = 9.74
export const OVERHANG_ALONG = 8.25

/** Level 0, the bus bays, and level +2, the platforms (2025 set, A100 and A120 titles). */
export const GROUND = 9.2
export const PLATFORM = 20.25
/**
 * New platforms are 760 mm above rail (IP brief, 2024; 2025 set, main report). Along the
 * platforms the long profile of RAIL_PROFILE gives +19.480.
 */
export const RAIL = PLATFORM - 0.76
/**
 * Deck thickness read off the long-section (11 px at 1:500; 2025 set, C120: soffit +17.1 near
 * axis 08).
 */
export const DECK_SOFFIT = PLATFORM - 3.2
/** Existing model estimate for the thinner slab beyond the central span. */
export const APPROACH_SOFFIT = DECK_SOFFIT + 0.6

/**
 * Each roof module is four planar glass facets that meet in valleys along the two axes through
 * the column. The roof is lowest at the column, higher at the middle of each module edge and highest
 * at the four corners. Read off the cut and the outline beyond it in section 00 and checked against the
 * long-section, whose cut 3.28 m off the column row lands at +38.2 as this shape predicts.
 *
 * The drawings give the roof level as +43.50: the level mark on every section (2025 set, A200,
 * C120, C221) and the title of the roof plans (C130, D130 to D133). The drawn corners lie on
 * either side of it: +43.24 at the glass edge in section 00 (C220), +43.83 at the tops of the
 * corner posts in the long sections (C120, C221). Over the columns the drawn roof outline dips to
 * +40.3 (C220) and +40.45 (C120), against +40.2 at the middle of a module edge in the model. The
 * roof plan draws each module as concentric squares around the column (A130), which suggests an
 * inverted pyramid. The model keeps the four facets because they match these drawn levels.
 */
export const ROOF_LOW = 36.9
export const ROOF_TOP = 43.5
/** Rise per metre of the roof facets in each axis direction. */
export const ROOF_SLOPE = (ROOF_TOP - ROOF_LOW) / MODULE
/** Spacing of the nested glazing bars in plan (C130), also the uprights in section 00 (C220). */
export const GLAZING_PITCH = 0.75

/**
 * The four branches of each column are circular arcs that leave the shaft vertically and meet the
 * neighbouring column's branch under the middle of the module edge. Together they make a pointed
 * arch.
 * Section 00: they arrive at +39.8 at about 42° from horizontal.
 */
export const BRANCH_APEX = 39.8
export const BRANCH_APEX_ANGLE_DEG = 42
/** Height where the four branches visibly part from the shaft (section 00). */
export const SHAFT_FORK = 28

/**
 * Twin arch over the new rows O and P. The ribs stand in vertical planes over the two rows and
 * spring from the deck at axes 08 and 01, which are 220.61 m apart (2025 set, A200). The rib's
 * centre line meets the deck within 0.3 m of each axis (C120). The crown reaches +73.80 on both
 * long sections (C120, C221), 53.55 m above the platforms. The main report says "cerca de 50
 * metros acima do tabuleiro" (about 50 m above the deck). A parabola through the springings fits
 * the top of the traced rib within 0.3 m (C120).
 */
export const ARCH_HALF_SPAN = 110.305
export const ARCH_SPRING = PLATFORM
export const ARCH_CROWN_TOP = 73.8
/**
 * Rib depth in the arch plane: +73.80 to +72.00 at the crown, 1.8 m along the rib (2025 set,
 * C120, C221).
 */
export const ARCH_RIB_DEPTH = 1.8
/**
 * Rib width across the tracks. Section 00 shows it end-on above the roof, and its width
 * decreases linearly with height: 5.04 m at +73, 3.95 m at +60, 2.86 m at +47.5 (2025 set,
 * C220). At the deck the plan of level +2 cuts the rib's base 1.12 m wide (C120). The model
 * decreases the width linearly from crown to base, which keeps it within 0.3 m of section 00.
 */
export const ARCH_RIB_WIDTH_CROWN = 5
export const ARCH_RIB_WIDTH_SPRING = 1.1
/** Section 00 at the crown (C220): flat central strip and depth of the vertical edges. */
export const ARCH_RIB_FLAT = 0.7
export const ARCH_RIB_EDGE_DEPTH = 0.6
/**
 * The base under each end of a rib: a triangle in the arch plane that fills the space between
 * the rib, the deck and the shaft of the last column. It runs 8.9 m in from the springing axis
 * and rises to +27.0 against the shaft (2025 set, C120, long section and plan of level +2).
 */
export const ARCH_BASE_LENGTH = 8.9
export const ARCH_BASE_TOP = 27
/**
 * Hangers from the ribs to the column heads, one at every column from axis 07 to axis 02, so at
 * columns k = -4 … 4 (2025 set, C120). Each column hangs from four cables (2025 set, Anexo 9.3,
 * phase C).
 */
export const ARCH_HANGER_RANGE = 4
/** Cable centres and outside diameter, read across on C220 and along on C120. */
export const HANGER_SPACING = 0.7
export const HANGER_DIAMETER = 0.08
/**
 * X bracing between the ribs runs from +51.2 to +43.8 on the rib (section 00; 2025 set, C220:
 * +51.3 and +43.9).
 */
export const ARCH_BRACE_TOP = 51.2
export const ARCH_BRACE_BOTTOM = 43.8

/**
 * Island platforms: 9.0 m wide with track centres 6.29 m either side (OSM; 2025 set, A120:
 * 8.93 m).
 */
export const PLATFORM_WIDTH = 9
export const TRACK_OFFSET = 6.29
/**
 * Platform lengths from tip to tip, centred on axis 00, and the length of the pointed nose at
 * each end. The plan of level +2 draws each nose as two arcs that meet on the platform's centre
 * line. It draws the 1998 platforms 292.3 m long between the noses and 308.7 m from tip to tip
 * (OSM, Wikipedia: 309 m), and the new ones 421.4 m and 439.3 m (2025 set, A120). The main
 * report gives the new platforms as 420 m long.
 */
export const EXISTING_PLATFORM_LENGTH = 308.7
export const EXISTING_PLATFORM_NOSE = (308.7 - 292.3) / 2
export const NEW_PLATFORM_LENGTH = 439.3
export const NEW_PLATFORM_NOSE = (439.3 - 421.4) / 2
export const TRACK_GAUGE = 1.668

/**
 * Distance either side of axis 00 within which all eleven tracks lie on the station grid. There
 * the project tracks of Anexo 9.1 A, sheets 019 and 020, lie within 0.25 m of the grid. Beyond
 * it the model follows those tracks (approach-tracks.ts).
 */
export const TRACK_JOIN = 150

/**
 * Design rail level of the fast up track (VAR) as [s, level] points, level beyond either end
 * (Anexo 9.1 A, sheets 019 and 020, long profile). The profile chainage is s + 13 027.4 m, from
 * the hectometre posts H1, H5 and H6 to within 1 m. The sheets profile VAR only, and crossovers
 * join every track to it.
 */
export const RAIL_PROFILE: readonly (readonly [s: number, level: number])[] = [
  // km 12+873.487 and 12+974.522: -2.000 ‰ from the level of the 1998 tracks.
  [-153.9, 19.682],
  [-52.9, 19.48],
  // km 13+193.344 and 13+355.697: +2.000 ‰.
  [165.9, 19.48],
  [328.3, 19.804],
  // km 13+389.932 in the profile table, level beyond.
  [362.5, 19.834]
]

/**
 * Existing canopies outside the columns, by OpenStreetMap way id, with levels from the drawings.
 * The west side of the station changes where the new deck strip goes.
 */
export const OSM_BUS_TERMINAL_ROOF = 884552859
export const OSM_ENTRANCE_ROOF = 1318924211
export const OSM_EAST_CANOPIES = [1015870545, 1015870546] as const
/** A100–A120, island axes registered to OSM 884552859. Distances from axis 00 in metres. */
const retained = { tip: 52.9, island: 46.2, outerFork: null }
const extended = { tip: 71, outerFork: 46.7 }
export const BUS_BAYS = [
  { x: -161, ...retained },
  { x: -137.85, ...retained },
  { x: -114.65, ...retained },
  { x: -91.45, ...extended, island: 69 },
  { x: -68.3, ...extended, island: 70.5 }
] as const
/** A110, A120 and OSM 884552859. */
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
/** Entrance ridge from the station to the tip (A210, axis 00, and DGT MDS-50cm). */
export const ENTRANCE_CROWN = 17.65
export const ENTRANCE_TIP = 18.35
/** Circular fit to the DGT surface across the vault at x = 65 m, and rib pitch on A120. */
export const ENTRANCE_RADIUS = 24.5
export const ENTRANCE_RIB_PITCH = 1.22

/** East bays on axes 03 and 06. Levels and widths from A300, setbacks from A100–A120 and A210. */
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

/** Floor +1, the ticket hall (2025 set, A110: "Planta do nível +1, cota +14.00"). */
export const CONCOURSE = 14

/**
 * The 1998 footbridges from the east façade over Avenida Dom João II to the Vasco da Gama
 * centre, on axes 04 and 05 at floor +1 (2025 set, A110). Steel, 87 m long (Betar, who
 * designed their repair). The walkway is 2.4 m wide between 1.1 m glass parapets, over a deck
 * that is 0.9 m deep at mid-span (A110, A210 section 00).
 */
export const FOOTBRIDGE_LENGTH = 87
export const FOOTBRIDGE_WIDTH = 2.4
export const FOOTBRIDGE_PARAPET = 1.1
export const FOOTBRIDGE_DEPTH = 0.9
/**
 * An arch beside each deck leans out towards axis 00. In plan it springs 25.5 m and 84.3 m
 * east of the façade and stands 6.8 m off the deck centre line at mid-span (A110). In section
 * 00 its crown is 2.9 m above the walkway, and hangers 2.4 m apart carry the deck (A210).
 */
export const FOOTBRIDGE_ARCH_FROM = 25.5
export const FOOTBRIDGE_ARCH_TO = 84.3
export const FOOTBRIDGE_ARCH_OFFSET = 6.8
export const FOOTBRIDGE_ARCH_RISE = 2.9
export const FOOTBRIDGE_HANGER_SPACING = 2.4
/**
 * A mast in the plaza steadies the west end of each deck. Its foot stands 11.8 m east of the
 * façade and 3.1 m outside the deck centre line (2025 set, A100, level 0). Its head leans out to
 * 5.6 m, and two stays run from it down to the deck edge at the façade and 22.7 m east (A110).
 */
export const FOOTBRIDGE_MAST_AT = 11.8
export const FOOTBRIDGE_MAST_FOOT = 3.1
export const FOOTBRIDGE_MAST_HEAD = 5.6
export const FOOTBRIDGE_STAY_TO = 22.7

/**
 * Deck edges. The 1998 deck is about 80 m wide (OSM outline -29.1 to 50.8) and 260 m long
 * (calatrava.com, on the 1998 station: 853 ft). The new deck reaches 4.5 m past row O
 * (section 00; 2025 set, C220: 4.59 m). Zones B and C end at axes R0n and R0s, 127.26 m and
 * 155.11 m beyond axes 08 and 01 (elevations; 2025 set, A200).
 */
export const EXISTING_DECK_WEST = -29.1
export const EXISTING_DECK_EAST = 50.8
export const EXISTING_DECK_HALF_LENGTH = 130
export const NEW_DECK_EDGE_PAST_O = 4.5
export const ZONE_B_END = ARCH_HALF_SPAN + 127.26
export const ZONE_C_END = -(ARCH_HALF_SPAN + 155.11)

/**
 * Inclined wind screens along both deck edges, 5.6 m tall, that lean out (section 00; 2025 set,
 * C220: 5.65 m at 14.8°).
 */
export const WIND_SCREEN_HEIGHT = 5.6
export const WIND_SCREEN_LEAN_DEG = 15
/** Existing east screen, A300 elevation and A120 edge detail. */
export const EAST_SCREEN_PANELS = 6
export const EAST_SCREEN_PITCH = MODULE / 8

/**
 * Concrete substructure of the 1998 station: five rows of twin arches under the track pairs,
 * between pier nodes at axes 01, 02, 04, 05, 07 and 08 (east elevation; axis spacings from
 * 2025 set, A200).
 */
export const PIER_AXES = [
  -110.31, -67.88, -16.97, 16.97, 67.89, 110.31
] as const

/** Viaduct pier axes in zones B and C, metres from axis 00 (elevations; 2025 set, A200). */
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
