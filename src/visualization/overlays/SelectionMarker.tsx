import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useSimulationStore } from '@/state/simulationStore'
import { materials } from '../materials'
import { labelAnchors, setAnchor } from './labelAnchors'

const ringGeometry = new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2)
const discGeometry = new THREE.CircleGeometry(0.92, 48).rotateX(-Math.PI / 2)
const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))
const edgeMaterial = new THREE.LineBasicMaterial({ color: '#2563eb' })

const RADIUS = { forklift: 2.1, worker: 0.8, truck: 4.5, trailer: 4.5 }
const LABEL_HEIGHT = { forklift: 4, worker: 3, truck: 6.5, trailer: 6 }

function setLabel(text: string, x: number, y: number, z: number) {
  setAnchor('selection', x, y, z, true)
  const el = labelAnchors.get('selection')?.element
  if (el && el.textContent !== text) el.textContent = text
}

/** Highlights the selected entity, rack slot or dock door and tags it with a label. */
export function SelectionMarker() {
  const selection = useSimulationStore((s) => s.selection)
  const model = useSimulationStore((s) => s.model)
  const ringGroup = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  const slotBox = useRef<THREE.LineSegments>(null)

  useFrame(({ clock }) => {
    const g = ringGroup.current
    const box = slotBox.current
    if (!g || !box) return
    g.visible = false
    box.visible = false
    if (!selection) {
      setAnchor('selection', 0, 0, 0, false)
      return
    }
    const engine = useSimulationStore.getState().runner.engine
    const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.04

    if (selection.kind === 'slot') {
      const slot = model.slots[selection.index]
      if (!slot) return
      box.visible = true
      box.position.set(slot.x, slot.y + 0.8, slot.z)
      setLabel(slot.code, slot.x, slot.y + 2.4, slot.z)
      return
    }

    if (selection.kind === 'door') {
      const door = model.doors.find((d) => d.id === selection.id)
      if (!door) return
      g.visible = true
      g.position.set(door.x, 0.03, model.dockWallZ - 3)
      ring.current?.scale.setScalar(2.4 * pulse)
      setLabel(`Door ${door.id}`, door.x, 4.5, model.dockWallZ)
      return
    }

    const entity = engine.findEntity(selection.id)
    if (!entity) return
    let x: number
    let z: number
    if (entity.kind === 'trailer') {
      // The trailer origin is its rear; centre the ring on the body.
      x = entity.pose.x + Math.cos(entity.pose.heading) * 6.8
      z = entity.pose.z + Math.sin(entity.pose.heading) * 6.8
    } else {
      const { pose } = engine.sample(entity)
      const offset = entity.kind === 'truck' ? 9 : 0.3
      x = pose.x + Math.cos(pose.heading) * offset
      z = pose.z + Math.sin(pose.heading) * offset
    }
    g.visible = true
    g.position.set(x, 0.03, z)
    ring.current?.scale.setScalar(RADIUS[entity.kind] * pulse)
    setLabel(entity.label, x, LABEL_HEIGHT[entity.kind], z)
  })

  return (
    <>
      <group ref={ringGroup} visible={false}>
        <group ref={ring}>
          <mesh geometry={ringGeometry} material={materials.selection} renderOrder={10} />
          <mesh geometry={discGeometry} material={materials.selectionFill} renderOrder={9} />
        </group>
      </group>
      <lineSegments ref={slotBox} geometry={boxEdges} material={edgeMaterial} scale={[1.25, 1.65, 1.4]} visible={false} />
    </>
  )
}
