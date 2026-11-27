import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { useSimulationStore } from '@/state/simulationStore'
import { cartonShades, geometries, materials, serviceLevelColors } from '../materials'
import { Box, InstancedBoxes, type InstanceSpec } from '../primitives'
import { hash01, PALLET_HEIGHT, PALLET_SIZE } from '../dimensions'

const CLADDING_TOP = 4.7

/** Dock face: doors, shelters, levelers, status lights and the floor staging lanes. */
export function Docks({ model }: { model: WarehouseModel }) {
  const { docks, building } = model.layout
  const wallZ = model.dockWallZ
  const halfL = building.length / 2

  const parts = useMemo(() => {
    const doors: InstanceSpec[] = []
    const shelters: InstanceSpec[] = []
    const levelers: InstanceSpec[] = []
    const bumpers: InstanceSpec[] = []
    const cladding: InstanceSpec[] = []
    const w = docks.doorWidth
    const h = docks.doorHeight
    const xs = model.doors.map((d) => d.x).sort((a, b) => a - b)
    for (const x of xs) {
      doors.push({ position: [x, h / 2 + 0.02, wallZ + 0.02], scale: [w, h, 0.1] })
      for (const side of [-1, 1]) {
        shelters.push({ position: [x + side * (w / 2 + 0.2), (h + 0.5) / 2, wallZ + 0.4], scale: [0.4, h + 0.5, 0.75] })
        bumpers.push({ position: [x + side * 0.95, 1.0, wallZ + 0.22], scale: [0.25, 0.35, 0.3] })
      }
      shelters.push({ position: [x, h + 0.35, wallZ + 0.4], scale: [w + 0.8, 0.5, 0.75] })
      levelers.push({ position: [x, 0.02, wallZ - 1.1], scale: [2.3, 0.04, 2.0] })
      cladding.push({ position: [x, (h + CLADDING_TOP) / 2, wallZ], scale: [w + 0.7, CLADDING_TOP - h, 0.18] })
    }
    // Wall cladding between door openings, above the kick wall.
    let cursor = -halfL
    for (const x of xs) {
      const start = x - w / 2 - 0.35
      if (start > cursor) cladding.push({ position: [(cursor + start) / 2, (1.1 + CLADDING_TOP) / 2, wallZ], scale: [start - cursor, CLADDING_TOP - 1.1, 0.18] })
      cursor = x + w / 2 + 0.35
    }
    cladding.push({ position: [(cursor + halfL) / 2, (1.1 + CLADDING_TOP) / 2, wallZ], scale: [halfL - cursor, CLADDING_TOP - 1.1, 0.18] })
    return { doors, shelters, levelers, bumpers, cladding }
  }, [model, docks, wallZ, halfL])

  return (
    <group>
      <InstancedBoxes instances={parts.cladding} material={materials.wallBase} />
      <InstancedBoxes instances={parts.doors} material={materials.dockDoor} />
      <InstancedBoxes instances={parts.shelters} material={materials.dockShelter} />
      <InstancedBoxes instances={parts.bumpers} material={materials.rubber} castShadow={false} />
      <InstancedBoxes instances={parts.levelers} material={materials.steel} castShadow={false} />
      {model.doors.map((door) => (
        <DoorLight key={door.id} doorIndex={door.index} x={door.x + docks.doorWidth / 2 + 0.75} z={wallZ + 0.2} />
      ))}
      <LanePallets model={model} />
    </group>
  )
}

function DoorLight({ doorIndex, x, z }: { doorIndex: number; x: number; z: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const door = useSimulationStore.getState().runner.engine.doors[doorIndex]
    if (ref.current && door) ref.current.material = door.truckId ? materials.lightRed : materials.lightGreen
  })
  const onClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    const door = useSimulationStore.getState().runner.engine.doors[doorIndex]
    if (door) useSimulationStore.getState().select({ kind: 'door', id: door.id })
  }
  return (
    <group>
      <Box size={[0.32, 0.6, 0.12]} position={[x, 2.6, z]} material={materials.dockShelter} shadows={false} />
      <mesh ref={ref} geometry={geometries.box} material={materials.lightGreen} scale={[0.2, 0.2, 0.06]} position={[x, 2.6, z + 0.08]} onClick={onClick} />
    </group>
  )
}

const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
const tempColor = new THREE.Color()

/** Pallets waiting on the floor staging lanes, driven by simulated lane counts. */
function LanePallets({ model }: { model: WarehouseModel }) {
  const baseRef = useRef<THREE.InstancedMesh>(null)
  const cargoRef = useRef<THREE.InstancedMesh>(null)
  const last = useRef({ engine: null as unknown, version: -1 })

  const cells = useMemo(() => {
    const object = new THREE.Object3D()
    return model.doors.flatMap((door) =>
      door.laneCells.map((cell, i) => {
        const seed = door.index * 100 + i
        const height = 0.7 + hash01(seed) * 0.6
        object.position.set(cell.x, PALLET_HEIGHT / 2, cell.z)
        object.scale.set(PALLET_SIZE.depth, PALLET_HEIGHT, PALLET_SIZE.length)
        object.rotation.set(0, 0, 0)
        object.updateMatrix()
        const base = object.matrix.clone()
        object.position.set(cell.x, PALLET_HEIGHT + height / 2, cell.z)
        object.scale.set(PALLET_SIZE.depth - 0.08, height, PALLET_SIZE.length - 0.12)
        object.updateMatrix()
        return { doorIndex: door.index, cellIndex: i, base, cargo: object.matrix.clone(), seed }
      }),
    )
  }, [model])

  useFrame(() => {
    const engine = useSimulationStore.getState().runner.engine
    if (last.current.engine === engine && last.current.version === engine.inventoryVersion) return
    last.current = { engine, version: engine.inventoryVersion }
    const base = baseRef.current
    const cargo = cargoRef.current
    if (!base || !cargo) return
    cells.forEach((cell, i) => {
      const door = engine.doors[cell.doorIndex]!
      const visible = cell.cellIndex < door.lanePallets
      base.setMatrixAt(i, visible ? cell.base : hidden)
      cargo.setMatrixAt(i, visible ? cell.cargo : hidden)
      const color = door.direction === 'outbound' ? serviceLevelColors[door.laneServiceLevel] : cartonShades[Math.floor(hash01(cell.seed) * cartonShades.length)]!
      cargo.setColorAt(i, tempColor.set(color))
    })
    base.instanceMatrix.needsUpdate = true
    cargo.instanceMatrix.needsUpdate = true
    if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true
    base.computeBoundingSphere()
    cargo.computeBoundingSphere()
  })

  return (
    <group>
      <instancedMesh ref={baseRef} args={[geometries.box, materials.palletWood, cells.length]} castShadow receiveShadow />
      <instancedMesh ref={cargoRef} args={[geometries.box, materials.carton, cells.length]} castShadow receiveShadow />
    </group>
  )
}
