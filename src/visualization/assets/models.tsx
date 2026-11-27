import type { ReactNode, Ref } from 'react'
import type * as THREE from 'three'
import { geometries, materials } from '../materials'
import { Box, BoxFrom } from '../primitives'

/**
 * Procedural stand-ins for vehicle and personnel assets. Each model is authored
 * in metres with its origin at the reference point used by the simulation and
 * +X as its forward direction, so a glTF asset can replace it one-to-one.
 */

function Wheel({ x, y = 0, z, radius, width }: { x: number; y?: number; z: number; radius: number; width: number }) {
  return (
    <group position={[x, y + radius, z]}>
      <mesh geometry={geometries.wheel} material={materials.tyre} scale={[radius, radius, width]} castShadow />
      <mesh geometry={geometries.wheel} material={materials.rim} scale={[radius * 0.55, radius * 0.55, width + 0.02]} />
    </group>
  )
}

/** Box trailer. Origin at the rear centre on the ground. */
export function TrailerModel({ standalone = false }: { standalone?: boolean }) {
  const length = 13.6
  const floor = 1.25
  const height = 2.7
  const width = 2.55
  return (
    <group>
      <BoxFrom min={[0, floor, -width / 2]} size={[length, height, width]} material={materials.trailer} />
      {/* Roof rails and side skirts */}
      <BoxFrom min={[0, floor + height - 0.06, -width / 2 - 0.02]} size={[length, 0.08, 0.04]} material={materials.trailerTrim} shadows={false} />
      <BoxFrom min={[0, floor + height - 0.06, width / 2 - 0.02]} size={[length, 0.08, 0.04]} material={materials.trailerTrim} shadows={false} />
      <BoxFrom min={[0.1, floor - 0.08, -width / 2 - 0.01]} size={[length - 0.2, 0.16, width + 0.02]} material={materials.trailerTrim} shadows={false} />
      <BoxFrom min={[4.5, 0.55, -width / 2 + 0.02]} size={[5.5, 0.6, 0.04]} material={materials.trailerTrim} shadows={false} />
      <BoxFrom min={[4.5, 0.55, width / 2 - 0.06]} size={[5.5, 0.6, 0.04]} material={materials.trailerTrim} shadows={false} />
      {/* Rear doors */}
      <BoxFrom min={[-0.03, floor + 0.05, -0.02]} size={[0.04, height - 0.1, 0.04]} material={materials.trailerTrim} shadows={false} />
      <BoxFrom min={[-0.06, floor - 0.35, -width / 2 + 0.1]} size={[0.12, 0.18, width - 0.2]} material={materials.chassis} shadows={false} />
      {/* Chassis rails */}
      <BoxFrom min={[0.4, floor - 0.35, -0.55]} size={[length - 1, 0.3, 1.1]} material={materials.chassis} />
      {/* Tandem axles */}
      {[1.2, 2.5].map((x) =>
        [-1, 1].map((side) => <Wheel key={`${x}${side}`} x={x} z={side * 0.95} radius={0.5} width={0.55} />),
      )}
      {/* Landing gear */}
      {[-1, 1].map((side) => (
        <Box key={side} size={[0.12, standalone ? 1.2 : 0.9, 0.12]} position={[10.6, standalone ? 0.6 : 0.8, side * 0.9]} material={materials.chassis} shadows={false} />
      ))}
    </group>
  )
}

/** Tractor unit with cab-over design. Origin at the coupled trailer's rear (the truck reference point). */
function TractorModel() {
  const width = 2.5
  return (
    <group position={[11.4, 0, 0]}>
      <BoxFrom min={[0, 0.85, -0.5]} size={[6.2, 0.35, 1.0]} material={materials.chassis} />
      <BoxFrom min={[0.5, 1.15, -0.7]} size={[1.4, 0.12, 1.4]} material={materials.chassis} shadows={false} />
      {/* Cab */}
      <BoxFrom min={[4.0, 1.2, -width / 2]} size={[2.3, 2.6, width]} material={materials.truckCab} />
      <BoxFrom min={[4.15, 3.8, -width / 2 + 0.12]} size={[1.9, 0.45, width - 0.24]} material={materials.truckCab} />
      <BoxFrom min={[6.29, 2.45, -width / 2 + 0.12]} size={[0.04, 1.1, width - 0.24]} material={materials.darkGlass} shadows={false} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <BoxFrom min={[5.35, 2.5, side * (width / 2) - 0.02]} size={[0.75, 0.85, 0.04]} material={materials.darkGlass} shadows={false} />
          <Box size={[0.08, 0.5, 0.08]} position={[6.2, 2.9, side * (width / 2 + 0.25)]} material={materials.chassis} shadows={false} />
          <Box size={[0.14, 0.12, 0.08]} position={[6.33, 1.55, side * 0.95]} material={materials.headlight} shadows={false} />
          {/* Fuel tank */}
          <mesh geometry={geometries.cylinder} material={materials.chrome} scale={[0.32, 1.3, 0.32]} position={[3.4, 1.0, side * 1.0]} rotation={[0, 0, Math.PI / 2]} />
        </group>
      ))}
      <BoxFrom min={[6.25, 0.75, -width / 2]} size={[0.25, 0.5, width]} material={materials.chassis} />
      <BoxFrom min={[6.32, 1.25, -0.8]} size={[0.04, 0.9, 1.6]} material={materials.chassis} shadows={false} />
      {/* Exhaust stack */}
      <mesh geometry={geometries.cylinder} material={materials.chrome} scale={[0.09, 1.6, 0.09]} position={[3.85, 3.4, -width / 2 + 0.12]} />
      <Wheel x={5.2} z={-1.0} radius={0.52} width={0.32} />
      <Wheel x={5.2} z={1.0} radius={0.52} width={0.32} />
      {[0.85, 2.1].map((x) => [-1, 1].map((side) => <Wheel key={`${x}${side}`} x={x} z={side * 0.95} radius={0.52} width={0.55} />))}
    </group>
  )
}

/** Articulated truck: trailer plus tractor. */
export function TruckModel() {
  return (
    <group>
      <TrailerModel />
      <TractorModel />
    </group>
  )
}

export interface ForkliftModelProps {
  innerMastRef?: Ref<THREE.Group>
  carriageRef?: Ref<THREE.Group>
  /** Empty group at the load position on the forks; carried pallets are mounted here. */
  loadRef?: Ref<THREE.Group>
  children?: ReactNode
}

/** Counterbalance forklift. Origin at the chassis centre on the ground. */
export function ForkliftModel({ innerMastRef, carriageRef, loadRef, children }: ForkliftModelProps) {
  return (
    <group>
      {/* Chassis and counterweight */}
      <BoxFrom min={[-0.85, 0.18, -0.55]} size={[1.5, 0.75, 1.1]} material={materials.forkliftBody} />
      <BoxFrom min={[-1.2, 0.18, -0.56]} size={[0.45, 0.95, 1.12]} material={materials.counterweight} />
      <BoxFrom min={[0.35, 0.18, -0.6]} size={[0.3, 0.55, 1.2]} material={materials.forkliftBody} />
      {/* Seat, steering, operator */}
      <BoxFrom min={[-0.7, 0.93, -0.3]} size={[0.5, 0.18, 0.6]} material={materials.seat} />
      <BoxFrom min={[-0.75, 1.1, -0.3]} size={[0.12, 0.55, 0.6]} material={materials.seat} />
      <Box size={[0.05, 0.4, 0.05]} position={[0.2, 1.1, 0]} rotation={[0, 0, -0.5]} material={materials.seat} shadows={false} />
      <BoxFrom min={[-0.55, 1.1, -0.2]} size={[0.32, 0.55, 0.4]} material={materials.hiVis} />
      <mesh geometry={geometries.sphere} material={materials.skin} scale={0.12} position={[-0.38, 1.8, 0]} />
      <mesh geometry={geometries.sphere} material={materials.helmet} scale={[0.14, 0.09, 0.14]} position={[-0.38, 1.87, 0]} />
      {/* Overhead guard */}
      {[-0.78, 0.4].map((x) =>
        [-0.5, 0.5].map((z) => <Box key={`${x}${z}`} size={[0.06, 1.25, 0.06]} position={[x, 1.55, z]} material={materials.mast} />),
      )}
      <BoxFrom min={[-0.82, 2.15, -0.54]} size={[1.28, 0.06, 1.08]} material={materials.mast} />
      <Box size={[0.14, 0.1, 0.14]} position={[-0.6, 2.24, 0]} material={materials.beacon} shadows={false} />
      {/* Wheels */}
      {[-0.52, 0.52].map((z) => (
        <group key={z}>
          <Wheel x={0.42} z={z} radius={0.3} width={0.24} />
          <Wheel x={-0.8} z={z} radius={0.24} width={0.2} />
        </group>
      ))}
      {/* Outer mast */}
      {[-0.34, 0.34].map((z) => <BoxFrom key={z} min={[0.68, 0.1, z - 0.05]} size={[0.1, 2.25, 0.1]} material={materials.mast} />)}
      <BoxFrom min={[0.68, 2.25, -0.4]} size={[0.1, 0.1, 0.8]} material={materials.mast} />
      <group ref={innerMastRef}>
        {[-0.26, 0.26].map((z) => <BoxFrom key={z} min={[0.76, 0.15, z - 0.04]} size={[0.07, 2.2, 0.08]} material={materials.mast} shadows={false} />)}
      </group>
      {/* Carriage, forks and load move together */}
      <group ref={carriageRef}>
        <BoxFrom min={[0.8, 0.05, -0.45]} size={[0.06, 0.55, 0.9]} material={materials.fork} />
        {[-0.28, 0.28].map((z) => (
          <group key={z}>
            <BoxFrom min={[0.84, 0, z - 0.06]} size={[1.2, 0.05, 0.12]} material={materials.fork} />
            <BoxFrom min={[0.84, 0, z - 0.06]} size={[0.05, 0.5, 0.12]} material={materials.fork} shadows={false} />
          </group>
        ))}
        <group ref={loadRef} position={[1.45, 0.05, 0]}>
          {children}
        </group>
      </group>
    </group>
  )
}

/** Warehouse operative in hi-vis. Origin at the feet. */
export function WorkerModel({ vest = 'orange' }: { vest?: 'orange' | 'lime' }) {
  return (
    <group>
      {[-0.09, 0.09].map((z) => <BoxFrom key={z} min={[-0.08, 0, z - 0.07]} size={[0.16, 0.86, 0.14]} material={materials.workwear} />)}
      <BoxFrom min={[-0.12, 0.84, -0.22]} size={[0.24, 0.62, 0.44]} material={vest === 'orange' ? materials.hiVis : materials.hiVisLime} />
      {[-1, 1].map((side) => (
        <BoxFrom key={side} min={[-0.06, 0.9, side * 0.25 - 0.05]} size={[0.12, 0.55, 0.1]} material={materials.workwear} shadows={false} />
      ))}
      <mesh geometry={geometries.sphere} material={materials.skin} scale={0.12} position={[0, 1.6, 0]} castShadow />
      <mesh geometry={geometries.sphere} material={materials.helmet} scale={[0.14, 0.08, 0.14]} position={[0, 1.68, 0]} />
    </group>
  )
}

/** Pallet with a carton load, used for loads carried by forklifts. */
export function PalletLoadModel({ material }: { material: THREE.Material }) {
  return (
    <group>
      <BoxFrom min={[-0.5, 0, -0.6]} size={[1.0, 0.144, 1.2]} material={materials.palletWood} />
      <BoxFrom min={[-0.46, 0.144, -0.55]} size={[0.92, 1.0, 1.1]} material={material} />
    </group>
  )
}
