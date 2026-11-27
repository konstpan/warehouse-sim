import { OrbitControls, OrthographicCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useSimulationStore, type ViewPreset } from '@/state/simulationStore'

/** Default viewing direction: elevated three-quarter view from the front-left corner. */
const VIEW_OFFSET = new THREE.Vector3(-180, 175, 180)

interface ViewTarget {
  target: [number, number, number]
  /** World metres that should fit across the viewport width. */
  span: number
}

const VIEWS: Record<ViewPreset, ViewTarget> = {
  overview: { target: [16, 0, 12], span: 270 },
  storage: { target: [-16, 0, -10], span: 125 },
  shipping: { target: [-8, 0, 40], span: 95 },
  receiving: { target: [48, 0, 38], span: 85 },
  yard: { target: [30, 0, 78], span: 150 },
}

/** Orthographic camera with orbit/pan/zoom controls and animated view presets. */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const viewRequest = useSimulationStore((s) => s.viewRequest)
  const view = useSimulationStore((s) => s.view)
  const size = useThree((s) => s.size)
  const flight = useRef<{ target: THREE.Vector3; position: THREE.Vector3; zoom: number } | null>(null)

  const zoomFor = (span: number) => Math.max(size.width, 600) / span

  useEffect(() => {
    const preset = VIEWS[view]
    const target = new THREE.Vector3(...preset.target)
    flight.current = { target, position: target.clone().add(VIEW_OFFSET), zoom: zoomFor(preset.span) }
    // Only re-fly when a view is explicitly requested.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewRequest])

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const cancel = () => (flight.current = null)
    c.addEventListener('start', cancel)
    return () => c.removeEventListener('start', cancel)
  }, [])

  useFrame((state, delta) => {
    const goal = flight.current
    const c = controls.current
    if (!goal || !c) return
    const k = 1 - Math.exp(-delta * 4)
    c.target.lerp(goal.target, k)
    const cam = state.camera as THREE.OrthographicCamera
    cam.position.lerp(goal.position, k)
    cam.zoom += (goal.zoom - cam.zoom) * k
    cam.updateProjectionMatrix()
    c.update()
    if (c.target.distanceTo(goal.target) < 0.05 && Math.abs(cam.zoom - goal.zoom) < 0.01) flight.current = null
  })

  const initial = VIEWS.overview
  return (
    <>
      <OrthographicCamera
        makeDefault
        position={[initial.target[0] + VIEW_OFFSET.x, VIEW_OFFSET.y, initial.target[2] + VIEW_OFFSET.z]}
        zoom={zoomFor(initial.span)}
        near={1}
        far={2000}
      />
      <OrbitControls
        ref={controls}
        makeDefault
        target={initial.target}
        enableDamping
        dampingFactor={0.12}
        screenSpacePanning={false}
        minZoom={2}
        maxZoom={80}
        maxPolarAngle={Math.PI * 0.42}
        minPolarAngle={0.05}
        zoomToCursor
      />
    </>
  )
}
