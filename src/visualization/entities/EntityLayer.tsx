import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type * as THREE from 'three'
import type { ForkliftState } from '@/domain/entities'
import { useSimulationStore } from '@/state/simulationStore'
import { ForkliftModel, PalletLoadModel, TrailerModel, TruckModel, WorkerModel } from '../assets/models'
import { loadMaterials } from '../materials'

function selectEntity(id: string) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    useSimulationStore.getState().select({ kind: 'entity', id })
  }
}

const pointerHandlers = {
  onPointerOver: (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    document.body.style.cursor = 'pointer'
  },
  onPointerOut: () => {
    document.body.style.cursor = ''
  },
}

function engine() {
  return useSimulationStore.getState().runner.engine
}

/** Places a group at a moving entity's sampled pose every frame. */
function usePoseUpdater(id: string, onSample?: (liftHeight: number) => void) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const e = engine()
    const entity = e.findEntity(id)
    if (!entity || entity.kind === 'trailer' || !ref.current) return
    const { pose, liftHeight } = e.sample(entity)
    ref.current.position.set(pose.x, 0, pose.z)
    ref.current.rotation.y = -pose.heading
    onSample?.(liftHeight)
  })
  return ref
}

function ForkliftEntity({ id }: { id: string }) {
  const carriage = useRef<THREE.Group>(null)
  const innerMast = useRef<THREE.Group>(null)
  const load = useRef<THREE.Group>(null)
  const [carrying, setCarrying] = useState<ForkliftState['carrying']>(null)
  const group = usePoseUpdater(id, (lift) => {
    if (carriage.current) carriage.current.position.y = lift
    if (innerMast.current) innerMast.current.position.y = Math.max(0, lift - 1.6)
    const forklift = engine().forklifts.find((f) => f.id === id)
    const next = forklift?.carrying ?? null
    if (next !== carrying) setCarrying(next)
  })
  return (
    <group ref={group} onClick={selectEntity(id)} {...pointerHandlers}>
      <ForkliftModel carriageRef={carriage} innerMastRef={innerMast} loadRef={load}>
        {carrying && <PalletLoadModel material={loadMaterials[carrying]} />}
      </ForkliftModel>
    </group>
  )
}

function TruckEntity({ id }: { id: string }) {
  const group = usePoseUpdater(id)
  return (
    <group ref={group} onClick={selectEntity(id)} {...pointerHandlers}>
      <TruckModel />
    </group>
  )
}

function WorkerEntity({ id, vest }: { id: string; vest: 'orange' | 'lime' }) {
  const group = usePoseUpdater(id)
  return (
    <group ref={group} onClick={selectEntity(id)} {...pointerHandlers}>
      <WorkerModel vest={vest} />
    </group>
  )
}

/** Renders every simulated entity. React only re-renders when entities appear or disappear. */
export function EntityLayer() {
  // Re-rendered by snapshot updates; a new engine instance (seek backwards, restart) always produces a new snapshot.
  const truckIds = useSimulationStore((s) => s.snapshot.truckIds)
  const e = engine()
  const statics = {
    forklifts: e.forklifts.map((f) => f.id),
    workers: e.workers.map((w) => w.id),
    trailers: e.trailers.map((t) => ({ id: t.id, pose: t.pose })),
  }

  return (
    <group>
      {statics.forklifts.map((id) => <ForkliftEntity key={id} id={id} />)}
      {statics.workers.map((id, i) => <WorkerEntity key={id} id={id} vest={i % 3 === 0 ? 'lime' : 'orange'} />)}
      {truckIds.map((id) => <TruckEntity key={id} id={id} />)}
      {statics.trailers.map((t) => (
        <group key={t.id} position={[t.pose.x, 0, t.pose.z]} rotation={[0, -t.pose.heading, 0]} onClick={selectEntity(t.id)} {...pointerHandlers}>
          <TrailerModel standalone />
        </group>
      ))}
    </group>
  )
}
