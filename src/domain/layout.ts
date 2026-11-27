import type { Rect, Vec2 } from './geometry'

/**
 * Declarative warehouse layout. All geometry rendered in the 3D scene and all
 * locations used by the simulation are derived from this configuration.
 */
export interface WarehouseLayoutConfig {
  name: string
  building: BuildingConfig
  zones: ZoneConfig[]
  rackSpec: RackSpec
  rackBlocks: RackBlockConfig[]
  bulkStorage: BulkStorageConfig[]
  /** Z coordinate of the main cross aisle connecting storage with the dock area. */
  mainAisleZ: number
  docks: DockConfig
  forkliftParking: RowOfSpots
  packStations: PackStationConfig
  yard: YardConfig
}

export interface BuildingConfig {
  /** Extent along X, metres. The building is centred on the origin. */
  length: number
  /** Extent along Z, metres. The dock wall is at +width/2. */
  width: number
  wallHeight: number
  columnSpacing: number
}

export type ZoneKind = 'storage' | 'bulk' | 'shipping' | 'receiving' | 'pack' | 'yard'

export interface ZoneConfig {
  id: string
  name: string
  kind: ZoneKind
  area: Rect
}

/** Dimensions shared by every selective pallet rack in the building. */
export interface RackSpec {
  bayWidth: number
  rackDepth: number
  /** Gap between back-to-back rows. */
  flueGap: number
  aisleWidth: number
  /** Storage levels including the floor level. */
  levels: number
  levelHeight: number
  uprightHeight: number
  palletsPerBay: number
}

/**
 * A rectangular block of back-to-back rack rows. Rows run along Z;
 * aisles run along Z between row pairs and open onto cross aisles at both ends.
 */
export interface RackBlockConfig {
  id: string
  /** X of the first aisle's outer edge. */
  minX: number
  /** Z where the first bay starts. */
  minZ: number
  bayCount: number
  rowPairs: number
}

export interface BulkStorageConfig {
  id: string
  origin: Vec2
  /** Pallet lanes along X. */
  lanes: number
  /** Pallets per lane along Z. */
  depth: number
  stackHeight: number
}

export type DockDirection = 'inbound' | 'outbound'

export interface DockConfig {
  doors: DockDoorConfig[]
  doorWidth: number
  doorHeight: number
  /** Floor staging lane in front of every door. */
  laneColumns: number
  laneDepth: number
  laneCellLength: number
}

export interface DockDoorConfig {
  id: string
  x: number
  direction: DockDirection
}

export interface RowOfSpots {
  origin: Vec2
  count: number
  spacing: number
  heading: number
}

export interface PackStationConfig {
  origin: Vec2
  rows: number
  perRow: number
  spacingX: number
  spacingZ: number
}

export interface YardConfig {
  /** Distance from the dock wall to the yard boundary. */
  depth: number
  /** Inbound trucks travel along this Z towards -X. */
  arrivalLaneZ: number
  /** Departing trucks travel along this Z towards +X. */
  departureLaneZ: number
  /** X where trucks enter and leave the simulated area. */
  gateX: number
  /** Diagonal trailer parking stalls. */
  stalls: RowOfSpots
  parkedTrailers: number
}
