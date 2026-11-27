import { useLayoutEffect, useMemo } from 'react'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { materials } from '../materials'
import { Box, InstancedBoxes, type InstanceSpec } from '../primitives'

const BASE_HEIGHT = 1.1
const GLASS_TOP = 6.6

/** Floor slab, perimeter columns, kick walls and glazed cladding (cut-away roof). */
export function Building({ model }: { model: WarehouseModel }) {
  const { length, width, wallHeight, columnSpacing } = model.layout.building
  const halfL = length / 2
  const halfW = width / 2
  const { doorWidth } = model.layout.docks

  const structure = useMemo(() => {
    const columns: InstanceSpec[] = []
    const guards: InstanceSpec[] = []
    const addColumn = (x: number, z: number) => {
      columns.push({ position: [x, wallHeight / 2, z], scale: [0.34, wallHeight, 0.34] })
      guards.push({ position: [x, 0.45, z], scale: [0.5, 0.9, 0.5] })
    }
    const xCount = Math.round(length / columnSpacing)
    for (let i = 0; i <= xCount; i++) {
      const x = -halfL + (i * length) / xCount
      addColumn(x, -halfW)
      addColumn(x, halfW)
    }
    const zCount = Math.round(width / columnSpacing)
    for (let i = 1; i < zCount; i++) {
      const z = -halfW + (i * width) / zCount
      addColumn(-halfL, z)
      addColumn(halfL, z)
    }

    // Kick walls; the dock face leaves openings for every door.
    const bases: InstanceSpec[] = [
      { position: [0, BASE_HEIGHT / 2, -halfW], scale: [length, BASE_HEIGHT, 0.25] },
      { position: [-halfL, BASE_HEIGHT / 2, 0], scale: [0.25, BASE_HEIGHT, width] },
      { position: [halfL, BASE_HEIGHT / 2, 0], scale: [0.25, BASE_HEIGHT, width] },
    ]
    const openings = model.doors.map((d) => d.x).sort((a, b) => a - b)
    let cursor = -halfL
    for (const x of openings) {
      const start = x - doorWidth / 2 - 0.35
      if (start > cursor) bases.push({ position: [(cursor + start) / 2, BASE_HEIGHT / 2, halfW], scale: [start - cursor, BASE_HEIGHT, 0.25] })
      cursor = x + doorWidth / 2 + 0.35
    }
    bases.push({ position: [(cursor + halfL) / 2, BASE_HEIGHT / 2, halfW], scale: [halfL - cursor, BASE_HEIGHT, 0.25] })

    const rails: InstanceSpec[] = [
      { position: [0, GLASS_TOP, -halfW], scale: [length, 0.16, 0.18] },
      { position: [0, GLASS_TOP, halfW], scale: [length, 0.16, 0.18] },
      { position: [-halfL, GLASS_TOP, 0], scale: [0.18, 0.16, width] },
      { position: [halfL, GLASS_TOP, 0], scale: [0.18, 0.16, width] },
    ]
    return { columns, guards, bases, rails }
  }, [model, length, width, wallHeight, columnSpacing, halfL, halfW, doorWidth])

  useLayoutEffect(() => {
    // One concrete tile covers 24 m (four 6 m slabs).
    materials.floor.map?.repeat.set(length / 24, width / 24)
  }, [length, width])

  const glassHeight = GLASS_TOP - BASE_HEIGHT
  const glassY = BASE_HEIGHT + glassHeight / 2

  return (
    <group>
      <Box size={[length + 0.6, 0.3, width + 0.6]} position={[0, -0.15, 0]} material={materials.floor} castShadow={false} />
      <InstancedBoxes instances={structure.columns} material={materials.steel} />
      <InstancedBoxes instances={structure.guards} material={materials.safetyYellow} />
      <InstancedBoxes instances={structure.bases} material={materials.wallBase} />
      <InstancedBoxes instances={structure.rails} material={materials.steelLight} />
      <Box size={[length, glassHeight, 0.04]} position={[0, glassY, -halfW]} material={materials.glass} shadows={false} />
      <Box size={[length, glassHeight - 3.6, 0.04]} position={[0, glassY + 1.8, halfW]} material={materials.glass} shadows={false} />
      <Box size={[0.04, glassHeight, width]} position={[-halfL, glassY, 0]} material={materials.glass} shadows={false} />
      <Box size={[0.04, glassHeight, width]} position={[halfL, glassY, 0]} material={materials.glass} shadows={false} />
    </group>
  )
}
