import { useMemo } from 'react'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { useSimulationStore } from '@/state/simulationStore'
import { cartonShades, materials } from '../materials'
import { InstancedBoxes, type InstanceSpec } from '../primitives'
import { hash01, PALLET_HEIGHT, PALLET_SIZE } from '../dimensions'

const BULK_PITCH_X = 1.45
const BULK_PITCH_Z = 1.75

/** Block-stacked pallets on the floor. Stack heights come from simulation state. */
export function BulkStorage({ model }: { model: WarehouseModel }) {
  // Bulk stacks are static during milestone 1, so reading them once per engine instance is sufficient.
  const engine = useSimulationStore((s) => s.runner.engine)
  const parts = useMemo(() => {
    const bases: InstanceSpec[] = []
    const loads: InstanceSpec[] = []
    model.layout.bulkStorage.forEach((area, areaIndex) => {
      const stacks = engine.bulkStacks[areaIndex] ?? []
      for (let lane = 0; lane < area.lanes; lane++) {
        for (let d = 0; d < area.depth; d++) {
          const height = stacks[lane * area.depth + d] ?? 0
          const x = area.origin.x + lane * BULK_PITCH_X + 0.6
          const z = area.origin.z + d * BULK_PITCH_Z + 0.7
          let y = 0
          for (let level = 0; level < height; level++) {
            const seed = areaIndex * 1000 + lane * 50 + d * 3 + level
            const loadHeight = 1.05 + hash01(seed) * 0.25
            bases.push({ position: [x, y + PALLET_HEIGHT / 2, z], scale: [PALLET_SIZE.depth + 0.1, PALLET_HEIGHT, PALLET_SIZE.length + 0.2] })
            loads.push({
              position: [x, y + PALLET_HEIGHT + loadHeight / 2, z],
              scale: [PALLET_SIZE.depth + 0.02, loadHeight, PALLET_SIZE.length + 0.1],
              color: cartonShades[(lane + d + level) % cartonShades.length],
            })
            y += PALLET_HEIGHT + loadHeight + 0.02
          }
        }
      }
    })
    return { bases, loads }
  }, [model, engine])

  return (
    <group>
      <InstancedBoxes instances={parts.bases} material={materials.palletWood} />
      <InstancedBoxes instances={parts.loads} material={materials.carton} />
    </group>
  )
}

/** Packing benches with roller conveyors and forklift charging bays. */
export function PackArea({ model }: { model: WarehouseModel }) {
  const parts = useMemo(() => {
    const tops: InstanceSpec[] = []
    const legs: InstanceSpec[] = []
    const conveyors: InstanceSpec[] = []
    const belts: InstanceSpec[] = []
    const cartons: InstanceSpec[] = []
    const ps = model.layout.packStations
    const stations = model.packStations
    stations.forEach((s, i) => {
      tops.push({ position: [s.x, 0.9, s.z], scale: [2.4, 0.06, 1.0] })
      for (const dx of [-1.1, 1.1]) for (const dz of [-0.42, 0.42]) legs.push({ position: [s.x + dx, 0.45, s.z + dz], scale: [0.06, 0.9, 0.06] })
      // Shelf above bench.
      tops.push({ position: [s.x, 1.55, s.z + 0.4], scale: [2.4, 0.04, 0.3] })
      for (const dx of [-1.15, 1.15]) legs.push({ position: [s.x + dx, 1.25, s.z + 0.48], scale: [0.04, 0.7, 0.04] })
      for (let c = 0; c < 2; c++) {
        const size = 0.35 + hash01(i * 7 + c) * 0.25
        cartons.push({ position: [s.x - 0.6 + c * 1.0, 0.93 + size / 2, s.z - 0.05], scale: [size * 1.2, size, size], color: cartonShades[(i + c) % cartonShades.length] })
      }
    })
    for (let r = 0; r < ps.rows; r++) {
      const z = ps.origin.z + r * ps.spacingZ + 1.4
      const minX = ps.origin.x - 2
      const maxX = ps.origin.x + (ps.perRow - 1) * ps.spacingX + 4
      conveyors.push({ position: [(minX + maxX) / 2, 0.8, z], scale: [maxX - minX, 0.12, 0.9] })
      belts.push({ position: [(minX + maxX) / 2, 0.87, z], scale: [maxX - minX, 0.02, 0.75] })
      for (let x = minX + 0.6; x < maxX; x += 2.4) legs.push({ position: [x, 0.37, z], scale: [0.08, 0.74, 0.8] })
      for (let k = 0; k < 6; k++) {
        const x = minX + 1 + hash01(r * 31 + k) * (maxX - minX - 2)
        cartons.push({ position: [x, 1.06, z], scale: [0.5, 0.36, 0.4], color: cartonShades[k % cartonShades.length] })
      }
    }

    const chargers: InstanceSpec[] = []
    model.parkingSpots.forEach((spot) => chargers.push({ position: [spot.x, 0.7, spot.z - 2.1], scale: [0.5, 1.4, 0.3] }))
    return { tops, legs, conveyors, belts, cartons, chargers }
  }, [model])

  return (
    <group>
      <InstancedBoxes instances={parts.tops} material={materials.table} />
      <InstancedBoxes instances={parts.legs} material={materials.tableLegs} castShadow={false} />
      <InstancedBoxes instances={parts.conveyors} material={materials.conveyor} />
      <InstancedBoxes instances={parts.belts} material={materials.conveyorBelt} castShadow={false} />
      <InstancedBoxes instances={parts.cartons} material={materials.carton} />
      <InstancedBoxes instances={parts.chargers} material={materials.steel} />
    </group>
  )
}
