import type { Pose, Vec2 } from '@/domain/geometry'
import type { DockDirection, RackBlockConfig, RackSpec, RowOfSpots, WarehouseLayoutConfig } from '@/domain/layout'

/** One single-deep rack row. Rows run along Z. */
export interface RackRow {
  id: string
  blockId: string
  /** Centre of the row along X. */
  x: number
  minZ: number
  maxZ: number
  /** +1 when the serving aisle lies on the +X side of the row, -1 when on the -X side. */
  aisleSide: 1 | -1
  aisleX: number
  bayCount: number
}

export interface Aisle {
  blockId: string
  x: number
  minZ: number
  maxZ: number
}

/** A single pallet position in the racking. */
export interface RackSlot {
  index: number
  /** Human-readable location code: block-row-bay-level-position. */
  code: string
  rowIndex: number
  bay: number
  level: number
  position: number
  x: number
  /** Height of the pallet base above the floor. */
  y: number
  z: number
  /** Where a forklift stands to serve this slot. */
  access: Pose
}

export interface DoorGeometry {
  id: string
  index: number
  x: number
  direction: DockDirection
  /** Floor staging cells, ordered from the door outwards. */
  laneCells: Vec2[]
  /** Pose of a docked trailer's rear, facing away from the building. */
  dockedPose: Pose
}

/** Geometry derived from a layout configuration; shared by simulation and visualization. */
export interface WarehouseModel {
  layout: WarehouseLayoutConfig
  dockWallZ: number
  rows: RackRow[]
  aisles: Aisle[]
  slots: RackSlot[]
  doors: DoorGeometry[]
  parkingSpots: Pose[]
  packStations: Pose[]
  trailerStalls: Pose[]
}

/** Distance between a forklift's centre and the centre of the pallet on its forks. */
export const FORK_REACH = 1.45

export function buildRackBlock(block: RackBlockConfig, spec: RackSpec, rowOffset: number) {
  const rows: RackRow[] = []
  const aisles: Aisle[] = []
  const minZ = block.minZ
  const maxZ = block.minZ + block.bayCount * spec.bayWidth
  let cursor = block.minX

  const addAisle = () => {
    aisles.push({ blockId: block.id, x: cursor + spec.aisleWidth / 2, minZ, maxZ })
    cursor += spec.aisleWidth
  }
  const addRow = (aisleSide: 1 | -1, aisleX: number) => {
    const index = rowOffset + rows.length
    rows.push({
      id: `${block.id}${String(rows.length + 1).padStart(2, '0')}`,
      blockId: block.id,
      x: cursor + spec.rackDepth / 2,
      minZ,
      maxZ,
      aisleSide,
      aisleX,
      bayCount: block.bayCount,
    })
    cursor += spec.rackDepth
    return index
  }

  for (let pair = 0; pair < block.rowPairs; pair++) {
    addAisle()
    const previousAisleX = cursor - spec.aisleWidth / 2
    addRow(-1, previousAisleX)
    cursor += spec.flueGap
    const nextAisleX = cursor + spec.rackDepth + spec.aisleWidth / 2
    addRow(1, nextAisleX)
  }
  addAisle()
  return { rows, aisles }
}

function spotsAlong(row: RowOfSpots): Pose[] {
  return Array.from({ length: row.count }, (_, i) => ({
    x: row.origin.x + i * row.spacing,
    z: row.origin.z,
    heading: row.heading,
  }))
}

export function buildWarehouseModel(layout: WarehouseLayoutConfig): WarehouseModel {
  const spec = layout.rackSpec
  const dockWallZ = layout.building.width / 2
  const rows: RackRow[] = []
  const aisles: Aisle[] = []
  for (const block of layout.rackBlocks) {
    const built = buildRackBlock(block, spec, rows.length)
    rows.push(...built.rows)
    aisles.push(...built.aisles)
  }

  const slots: RackSlot[] = []
  rows.forEach((row, rowIndex) => {
    const heading = row.aisleSide === 1 ? Math.PI : 0
    for (let bay = 0; bay < row.bayCount; bay++) {
      for (let level = 0; level < spec.levels; level++) {
        for (let position = 0; position < spec.palletsPerBay; position++) {
          const z = row.minZ + bay * spec.bayWidth + ((position + 0.5) * spec.bayWidth) / spec.palletsPerBay
          slots.push({
            index: slots.length,
            code: `${row.id}-${String(bay + 1).padStart(2, '0')}-${level + 1}${String.fromCharCode(65 + position)}`,
            rowIndex,
            bay,
            level,
            position,
            x: row.x,
            y: level * spec.levelHeight,
            z,
            access: { x: row.x + row.aisleSide * (spec.rackDepth / 2 + FORK_REACH - 0.45), z, heading },
          })
        }
      }
    }
  })

  const { docks } = layout
  const doors: DoorGeometry[] = docks.doors.map((door, index) => {
    const laneCells: Vec2[] = []
    for (let depth = 0; depth < docks.laneDepth; depth++) {
      for (let column = 0; column < docks.laneColumns; column++) {
        laneCells.push({
          x: door.x + (column - (docks.laneColumns - 1) / 2) * 1.35,
          z: dockWallZ - 1.4 - (depth + 0.5) * docks.laneCellLength,
        })
      }
    }
    return {
      id: door.id,
      index,
      x: door.x,
      direction: door.direction,
      laneCells,
      dockedPose: { x: door.x, z: dockWallZ + 0.45, heading: Math.PI / 2 },
    }
  })

  const ps = layout.packStations
  const packStations: Pose[] = []
  for (let r = 0; r < ps.rows; r++) {
    for (let c = 0; c < ps.perRow; c++) {
      packStations.push({ x: ps.origin.x + c * ps.spacingX, z: ps.origin.z + r * ps.spacingZ, heading: Math.PI / 2 })
    }
  }

  return {
    layout,
    dockWallZ,
    rows,
    aisles,
    slots,
    doors,
    parkingSpots: spotsAlong(layout.forkliftParking),
    packStations,
    trailerStalls: spotsAlong(layout.yard.stalls),
  }
}

/** Where a forklift stands to put down or pick up the pallet in a lane cell. */
export function laneAccessPose(cell: Vec2): Pose {
  return { x: cell.x, z: cell.z - FORK_REACH - 0.05, heading: Math.PI / 2 }
}
