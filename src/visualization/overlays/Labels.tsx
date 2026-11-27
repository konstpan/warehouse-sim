import { useFrame } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'
import { rectCenter } from '@/domain/geometry'
import { cn } from '@/lib/utils'
import { useSimulationStore } from '@/state/simulationStore'
import { bindAnchorElement, labelAnchors, setAnchor } from './labelAnchors'

const projected = new THREE.Vector3()

/** Inside the Canvas: projects every label anchor to screen space each frame. */
export function LabelProjector() {
  useFrame(({ camera, size }) => {
    for (const anchor of labelAnchors.values()) {
      const el = anchor.element
      if (!el) continue
      if (!anchor.visible) {
        el.style.display = 'none'
        continue
      }
      projected.copy(anchor.position).project(camera)
      const x = (projected.x * 0.5 + 0.5) * size.width
      const y = (-projected.y * 0.5 + 0.5) * size.height
      el.style.display = ''
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`
    }
  })
  return null
}

function Label({ id, className, children }: { id: string; className?: string; children?: React.ReactNode }) {
  return (
    <div
      ref={(el) => {
        bindAnchorElement(id, el)
        return () => bindAnchorElement(id, null)
      }}
      className={cn('zone-label absolute top-0 left-0 will-change-transform', className)}
      style={{ display: 'none' }}
    >
      {children}
    </div>
  )
}

/** Outside the Canvas: zone name labels and the selection tag. */
export function LabelLayer() {
  const model = useSimulationStore((s) => s.model)
  useLayoutEffect(() => {
    for (const zone of model.layout.zones) {
      const c = rectCenter(zone.area)
      const y = zone.kind === 'storage' ? 9.5 : 3
      const z = zone.kind === 'yard' ? model.dockWallZ + 26 : c.z
      setAnchor(`zone:${zone.id}`, c.x, y, z)
    }
  }, [model])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {model.layout.zones.map((zone) => (
        <Label key={zone.id} id={`zone:${zone.id}`}>
          {zone.name}
        </Label>
      ))}
      <Label id="selection" className="!border-blue-700 !bg-blue-600 !text-white" />
    </div>
  )
}
