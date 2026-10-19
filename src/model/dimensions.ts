// Every measured dimension of the model lives here, with where it came from.
//
// Sources, referred to below by short name:
//   cross-sections  the 1:250 sheet "Corte eixo 08 / 00 / 01" (sources/images/HUrMnWcXQAAQQNS.jpeg,
//                   enlarged crop of section 00 in sources/images/HUsuawuXwAA-8Qy.png)
//   long-section    "Corte longitudinal eixo M zona A" 1:500 with the level -4 plan
//                   (sources/images/HUrMnAdWoAAHk86.jpeg)
//   elevations      "Alçado este / Alçado oeste" 1:1000 (sources/images/HUrMmpsWAAA8jHQ.jpeg)
//   OSM             OpenStreetMap ways of the existing station (rails, platforms, roof outline)
//   2025 set        the full Calatrava drawing set of 2025 in the environmental impact study
//                   (consultation PF0103 on participa.pt, Anexo 9.1 C): sheet A110, plan of
//                   levels 0 and +1 (sheets A100, A110) and sections 00, 02 and 03 (A210), 1:1000
//
// Levels are the absolute levels ("cotas", metres) written on the drawings. Lengths read off
// the drawings by pixel measurement carry roughly ±0.3 m of error at 1:250 and ±0.6 m at 1:500.

/**
 * Plan grid of the canopy trees, square and aligned with the tracks. Every axis spacing on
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
 * Along-track position of axis 00 (metres north of the origin). It is the middle tree of the
 * existing 15-module roof, whose OSM outline runs from -124.3 to 130.4.
 */
export const AXIS_00_NORTH = 3.05

/** Rows of trees from west to east. O and P are new; Q to T are the 1998 rows. */
export const ROWS = ['O', 'P', 'Q', 'R', 'S', 'T'] as const
export type RowName = (typeof ROWS)[number]
export const NEW_ROWS: readonly RowName[] = ['O', 'P']

/**
 * Tree index range along the tracks, as multiples of MODULE from axis 00. The 1998 roof is 15
 * modules long (OSM outline 254.7 m, "about 60 trees" in 4 rows). The new rows run 13 modules
 * between axes 08 and 01 plus 5 modules into zones B and C each (elevations: the canopy ends
 * 84.8 m beyond axis 01 and 85.1 m beyond axis 08).
 */
export const EXISTING_TREE_RANGE = 7
export const NEW_TREE_RANGE = 11

/** Canopy overhang past the last trunk across the tracks: OSM roof 69.9 m = 3 × 16.97 + 2 × 9.5. */
export const OVERHANG_ACROSS = 9.5
/** Overhang past the last trunk along the tracks: OSM roof ends 8.56 m beyond it. */
export const OVERHANG_ALONG = HALF_MODULE

export const GROUND = 9.2
export const PLATFORM = 20.25
/** New platforms are 760 mm above rail (IP brief, 2024). */
export const RAIL = PLATFORM - 0.76
/** Deck thickness read off the long-section (11 px at 1:500). */
export const DECK_SOFFIT = PLATFORM - 3.2

/**
 * Each roof module is four planar glass facets meeting in valleys along the two axes through
 * the trunk: lowest at the trunk, higher at the middle of each module edge, highest at the four
 * corners. Read off the cut and the outline beyond it in section 00 and checked against the
 * long-section, whose cut 3.28 m off the tree row lands at +38.2 as this shape predicts.
 */
export const ROOF_LOW = 36.9
export const ROOF_TOP = 43.8
/** Rise per metre of the roof facets in each axis direction. */
export const ROOF_SLOPE = (ROOF_TOP - ROOF_LOW) / MODULE

/**
 * The four branches of each tree are circular arcs that leave the trunk vertically and meet the
 * neighbouring tree's branch under the middle of the module edge, forming a pointed arch.
 * Section 00: they arrive at +39.8 at about 42° from horizontal.
 */
export const BRANCH_APEX = 39.8
export const BRANCH_APEX_ANGLE_DEG = 42
/** Height where the four branches visibly part from the trunk (section 00). */
export const TRUNK_FORK = 28

/**
 * Twin arch over the new rows O and P. The ribs stand in vertical planes over the two rows and
 * spring from the deck at axes 08 and 01, which are 220.61 m apart. The crown reaches +74.0
 * (long-section 74.0 to 74.3, east elevation 73.8, west elevation 74.0). A parabola through
 * the springings fits the traced rib within about 1 m; a circle misses by 2 m at the quarter
 * points.
 */
export const ARCH_HALF_SPAN = 110.305
export const ARCH_SPRING = PLATFORM
export const ARCH_CROWN_TOP = 74
/** Rib depth in the arch plane (long-section and elevations, 2.0 to 2.3 m). */
export const ARCH_RIB_DEPTH = 2.3
/** Rib width seen end-on in section 00: 4.9 m at the crown, about 3.2 m at canopy level. */
export const ARCH_RIB_WIDTH_CROWN = 4.9
export const ARCH_RIB_WIDTH_SPRING = 3
/** Hangers from the ribs to the tree heads, at trunks k = -3 … 3 (long-section). */
export const ARCH_HANGER_RANGE = 3
/** X bracing between the ribs runs from +51.2 to +43.8 on the rib (section 00). */
export const ARCH_BRACE_TOP = 51.2
export const ARCH_BRACE_BOTTOM = 43.8

/** Island platforms: 9.0 m wide with track centres 6.29 m either side (OSM). */
export const PLATFORM_WIDTH = 9
export const TRACK_OFFSET = 6.29
/** Existing platforms are 309 m long (OSM, Wikipedia); the new ones 420 m (IP brief). */
export const EXISTING_PLATFORM_LENGTH = 309
export const NEW_PLATFORM_LENGTH = 420
export const TRACK_GAUGE = 1.668

/**
 * Distance either side of axis 00 within which the eight existing OSM tracks still lie on the
 * station grid (within 0.05 m). Beyond it the model follows the OSM alignment, which fans in
 * to the four tracks of the Linha do Norte about 500 m out.
 */
export const TRACK_JOIN = 150

/**
 * No published drawing shows how the three new tracks join the line. The model gathers them,
 * from 10 m past each end of the new platforms, with a ladder of standard 60E1-300-1:9 turnouts
 * (300 m curve, crossing angle 1:9) onto the westernmost track of the existing line.
 */
export const TURNOUT_RADIUS = 300
export const TURNOUT_ANGLE = Math.atan(1 / 9)
export const LADDER_START = NEW_PLATFORM_LENGTH / 2 + 10
/** How far along the line the OSM extract reaches either side of the station. */
export const RAILWAY_REACH = 2500

/**
 * Existing canopies outside the trees, by OpenStreetMap way id, with levels from the drawings.
 * The bus terminal and the façade lenses on the west side partly stand where the new deck strip
 * goes, so the model keeps the bus terminal only west of the new deck edge and the lenses only on
 * the east façade.
 */
export const OSM_BUS_TERMINAL_ROOF = 884552859
export const OSM_ENTRANCE_ROOF = 1318924211
export const OSM_EAST_LENS_ROOFS = [1015870545, 1015870546] as const
/** Bus terminal leaves: +17.3 at their edges, +19.9 along their middles (section 00). */
export const BUS_ROOF_EDGE = 17.3
export const BUS_ROOF_CROWN = 19.9
/** East entrance vault: springs at +12.8, crown +17.65 (east elevation, axes 04 to 05). */
export const ENTRANCE_SPRING = 12.8
export const ENTRANCE_CROWN = 17.65
/** Glass lenses on the east façade, seen in the east elevation between +11.7 and +16.9. */
export const LENS_BOTTOM = 11.7
export const LENS_TOP = 16.9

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
 * (section 00). Zones B and C end at axes R0n and R0s, 127.26 m and 155.11 m beyond axes 08 and 01 (elevations).
 */
export const EXISTING_DECK_WEST = -29.1
export const EXISTING_DECK_EAST = 50.8
export const EXISTING_DECK_HALF_LENGTH = 130
export const NEW_DECK_EDGE_PAST_O = 4.5
export const ZONE_B_END = ARCH_HALF_SPAN + 127.26
export const ZONE_C_END = -(ARCH_HALF_SPAN + 155.11)

/** Inclined wind screens along both deck edges: 5.6 m tall, leaning out (section 00). */
export const WIND_SCREEN_HEIGHT = 5.6
export const WIND_SCREEN_LEAN_DEG = 15

/**
 * Concrete substructure of the 1998 station: five rows of twin arches under the track pairs,
 * between pier nodes at axes 01, 02, 04, 05, 07 and 08 (east elevation).
 */
export const PIER_AXES = [
  -110.31, -67.88, -16.97, 16.97, 67.89, 110.31
] as const

/** Viaduct pier axes in zones B and C, metres from axis 00 (elevations). */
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
