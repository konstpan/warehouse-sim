import { useMemo } from 'react'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { materials } from '../materials'
import { Box, InstancedBoxes, type InstanceSpec } from '../primitives'

const LINE_Y = 0.012

function line(from: { x: number; z: number }, to: { x: number; z: number }, width = 0.14): InstanceSpec {
  const length = Math.hypot(to.x - from.x, to.z - from.z)
  return {
    position: [(from.x + to.x) / 2, LINE_Y, (from.z + to.z) / 2],
    scale: [length, 0.02, width],
    rotation: [0, -Math.atan2(to.z - from.z, to.x - from.x), 0],
  }
}

/** Surrounding ground, truck yard and painted markings. */
export function Grounds({ model }: { model: WarehouseModel }) {
  const { layout, dockWallZ } = model
  const { yard } = layout
  const halfL = layout.building.length / 2
  const yardMaxZ = dockWallZ + yard.depth
  const yardMinX = -halfL - 8
  const yardMaxX = yard.gateX + 40

  const markings = useMemo(() => {
    const white: InstanceSpec[] = []
    const orange: InstanceSpec[] = []

    // Dashed centre line separating arrival and departure lanes.
    const centreZ = (yard.arrivalLaneZ + yard.departureLaneZ) / 2
    for (let x = yardMinX + 2; x < yardMaxX - 4; x += 6) orange.push(line({ x, z: centreZ }, { x: x + 3, z: centreZ }, 0.16))
    // Lane edges.
    white.push(line({ x: yardMinX, z: yard.arrivalLaneZ - 6 }, { x: yardMaxX, z: yard.arrivalLaneZ - 6 }, 0.12))
    white.push(line({ x: yardMinX, z: yard.departureLaneZ + 6 }, { x: yardMaxX, z: yard.departureLaneZ + 6 }, 0.12))

    // Dock approach guide lines.
    for (const door of model.doors) {
      for (const side of [-1, 1]) {
        white.push(line({ x: door.x + side * 1.9, z: dockWallZ + 0.6 }, { x: door.x + side * 1.9, z: dockWallZ + 17 }, 0.12))
      }
    }

    // Diagonal trailer stalls.
    const { stalls } = yard
    for (let i = 0; i <= stalls.count; i++) {
      const base = { x: stalls.origin.x + (i - 0.5) * stalls.spacing, z: stalls.origin.z - 1 }
      const dir = { x: Math.cos(stalls.heading), z: Math.sin(stalls.heading) }
      white.push(line(base, { x: base.x + dir.x * 19, z: base.z + dir.z * 19 }, 0.14))
    }
    return { white, orange }
  }, [model, yard, dockWallZ, yardMinX, yardMaxX])

  return (
    <group>
      <Box size={[2000, 0.02, 2000]} position={[0, -0.33, 0]} material={materials.ground} castShadow={false} />
      <Box
        size={[yardMaxX - yardMinX, 0.04, yardMaxZ - dockWallZ]}
        position={[(yardMinX + yardMaxX) / 2, -0.02, (dockWallZ + yardMaxZ) / 2]}
        material={materials.yard}
        castShadow={false}
      />
      <Box
        size={[layout.building.length, 0.05, 18]}
        position={[0, -0.01, dockWallZ + 9]}
        material={materials.apron}
        castShadow={false}
      />
      <InstancedBoxes instances={markings.white} material={materials.marking} castShadow={false} />
      <InstancedBoxes instances={markings.orange} material={materials.markingOrange} castShadow={false} />
    </group>
  )
}

/** Painted floor markings inside the building: aisle edges, zone outlines, staging lanes, parking bays. */
export function FloorMarkings({ model }: { model: WarehouseModel }) {
  const instances = useMemo(() => {
    const yellow: InstanceSpec[] = []
    const grey: InstanceSpec[] = []
    const white: InstanceSpec[] = []
    const { layout } = model
    const halfL = layout.building.length / 2

    const aisleHalf = 3
    for (const z of [layout.mainAisleZ - aisleHalf, layout.mainAisleZ + aisleHalf]) {
      yellow.push(line({ x: -halfL + 3, z }, { x: halfL - 1.5, z }, 0.12))
    }

    const rect = (r: { minX: number; minZ: number; maxX: number; maxZ: number }, target: InstanceSpec[], w = 0.1) => {
      target.push(line({ x: r.minX, z: r.minZ }, { x: r.maxX, z: r.minZ }, w))
      target.push(line({ x: r.minX, z: r.maxZ }, { x: r.maxX, z: r.maxZ }, w))
      target.push(line({ x: r.minX, z: r.minZ }, { x: r.minX, z: r.maxZ }, w))
      target.push(line({ x: r.maxX, z: r.minZ }, { x: r.maxX, z: r.maxZ }, w))
    }

    for (const zone of layout.zones) if (zone.kind === 'pack' || zone.kind === 'bulk') rect(zone.area, grey)

    const cell = layout.docks.laneCellLength
    for (const door of model.doors) {
      const xs = door.laneCells.map((c) => c.x)
      const zs = door.laneCells.map((c) => c.z)
      rect(
        { minX: Math.min(...xs) - 0.7, maxX: Math.max(...xs) + 0.7, minZ: Math.min(...zs) - cell / 2, maxZ: Math.max(...zs) + cell / 2 },
        door.direction === 'outbound' ? white : yellow,
        0.08,
      )
    }

    const { forkliftParking: parking } = layout
    for (let i = 0; i <= parking.count; i++) {
      const x = parking.origin.x + (i - 0.5) * parking.spacing
      yellow.push(line({ x, z: parking.origin.z - 1.6 }, { x, z: parking.origin.z + 1.6 }, 0.08))
    }

    // Rack row-end protectors.
    const ends: InstanceSpec[] = []
    for (const row of model.rows) {
      for (const z of [row.minZ - 0.25, row.maxZ + 0.25]) ends.push({ position: [row.x, 0.2, z], scale: [layout.rackSpec.rackDepth + 0.1, 0.4, 0.14] })
    }
    return { yellow, grey, white, ends }
  }, [model])

  return (
    <group>
      <InstancedBoxes instances={instances.yellow} material={materials.markingYellow} castShadow={false} />
      <InstancedBoxes instances={instances.grey} material={materials.markingGrey} castShadow={false} />
      <InstancedBoxes instances={instances.white} material={materials.marking} castShadow={false} />
      <InstancedBoxes instances={instances.ends} material={materials.safetyYellow} />
    </group>
  )
}
