import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { useSimulationStore } from '@/state/simulationStore'
import { cartonShades, geometries, materials } from '../materials'
import { cargoHeight, hash01, PALLET_HEIGHT, PALLET_SIZE } from '../dimensions'
import { InstancedBoxes, type InstanceSpec } from '../primitives'

/** Procedurally generated selective racking: upright frames, bracing and beam pairs. */
export function RackStructure({ model }: { model: WarehouseModel }) {
  const parts = useMemo(() => {
    const spec = model.layout.rackSpec
    const uprights: InstanceSpec[] = []
    const ties: InstanceSpec[] = []
    const beams: InstanceSpec[] = []
    const postInset = spec.rackDepth / 2 - 0.045
    const span = spec.rackDepth - 0.09
    const tieHeights = [0.25]
    for (let y = 1.6; y < spec.uprightHeight - 0.4; y += 1.45) tieHeights.push(y)
    tieHeights.push(spec.uprightHeight - 0.08)

    for (const row of model.rows) {
      for (let k = 0; k <= row.bayCount; k++) {
        const z = row.minZ + k * spec.bayWidth
        for (const side of [-1, 1]) {
          uprights.push({ position: [row.x + side * postInset, spec.uprightHeight / 2, z], scale: [0.09, spec.uprightHeight, 0.08] })
        }
        tieHeights.forEach((y, i) => {
          ties.push({ position: [row.x, y, z], scale: [span, 0.035, 0.035] })
          const next = tieHeights[i + 1]
          if (next === undefined) return
          const rise = next - y
          const length = Math.hypot(span, rise)
          const angle = Math.atan2(rise, span) * (i % 2 === 0 ? 1 : -1)
          ties.push({ position: [row.x, y + rise / 2, z], scale: [length, 0.03, 0.03], rotation: [0, 0, angle] })
        })
      }
      for (let bay = 0; bay < row.bayCount; bay++) {
        const z = row.minZ + (bay + 0.5) * spec.bayWidth
        for (let level = 1; level < spec.levels; level++) {
          const y = level * spec.levelHeight - 0.065
          for (const side of [-1, 1]) {
            beams.push({ position: [row.x + side * (spec.rackDepth / 2 - 0.03), y, z], scale: [0.05, 0.13, spec.bayWidth - 0.08] })
          }
        }
      }
    }
    return { uprights, ties, beams }
  }, [model])

  return (
    <group>
      <InstancedBoxes instances={parts.uprights} material={materials.rackUpright} />
      <InstancedBoxes instances={parts.ties} material={materials.rackBrace} castShadow={false} />
      <InstancedBoxes instances={parts.beams} material={materials.rackBeam} />
    </group>
  )
}

const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
const tempColor = new THREE.Color()

/** Pallets in rack slots, driven by simulated slot occupancy. */
export function RackPallets({ model }: { model: WarehouseModel }) {
  const baseRef = useRef<THREE.InstancedMesh>(null)
  const cargoRef = useRef<THREE.InstancedMesh>(null)
  const shown = useRef<Uint8Array>(new Uint8Array(model.slots.length).fill(2))
  const lastVersion = useRef(-1)
  const lastEngine = useRef<unknown>(null)

  const matrices = useMemo(() => {
    const spec = model.layout.rackSpec
    const object = new THREE.Object3D()
    return model.slots.map((slot) => {
      const clearance = slot.level === spec.levels - 1 ? 1.6 : spec.levelHeight - PALLET_HEIGHT - 0.2
      const height = cargoHeight(slot.index, clearance)
      object.position.set(slot.x, slot.y + PALLET_HEIGHT / 2, slot.z)
      object.scale.set(PALLET_SIZE.depth, PALLET_HEIGHT, PALLET_SIZE.length)
      object.updateMatrix()
      const base = object.matrix.clone()
      const jitter = (hash01(slot.index * 3.7) - 0.5) * 0.06
      object.position.set(slot.x + jitter, slot.y + PALLET_HEIGHT + height / 2, slot.z)
      object.scale.set(PALLET_SIZE.depth - 0.06, height, PALLET_SIZE.length - 0.1)
      object.updateMatrix()
      return { base, cargo: object.matrix.clone() }
    })
  }, [model])

  useLayoutEffect(() => {
    const cargo = cargoRef.current
    if (!cargo) return
    model.slots.forEach((slot) => {
      cargo.setColorAt(slot.index, tempColor.set(cartonShades[Math.floor(hash01(slot.index * 1.3) * cartonShades.length)]!))
    })
    if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true
  }, [model])

  useFrame(() => {
    const engine = useSimulationStore.getState().runner.engine
    if (engine === lastEngine.current && engine.inventoryVersion === lastVersion.current) return
    lastEngine.current = engine
    lastVersion.current = engine.inventoryVersion
    const base = baseRef.current
    const cargo = cargoRef.current
    if (!base || !cargo) return
    let changed = false
    engine.slots.forEach((slot, i) => {
      const visible = slot.occupied ? 1 : 0
      if (shown.current[i] === visible) return
      shown.current[i] = visible
      changed = true
      base.setMatrixAt(i, visible ? matrices[i]!.base : hidden)
      cargo.setMatrixAt(i, visible ? matrices[i]!.cargo : hidden)
    })
    if (changed) {
      base.instanceMatrix.needsUpdate = true
      cargo.instanceMatrix.needsUpdate = true
      base.computeBoundingSphere()
      cargo.computeBoundingSphere()
    }
  })

  const onClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.instanceId === undefined) return
    event.stopPropagation()
    useSimulationStore.getState().select({ kind: 'slot', index: event.instanceId })
  }

  const count = model.slots.length
  return (
    <group>
      <instancedMesh ref={baseRef} args={[geometries.box, materials.palletWood, count]} castShadow receiveShadow />
      <instancedMesh
        ref={cargoRef}
        args={[geometries.box, materials.carton, count]}
        castShadow
        receiveShadow
        onClick={onClick}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
    </group>
  )
}
