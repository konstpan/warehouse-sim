import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { rectCenter, rectSize } from '@/domain/geometry'
import { zoneColors } from '@/config/theme'
import type { WarehouseModel } from '@/layout/warehouseModel'
import { useSimulationStore } from '@/state/simulationStore'

/** Tinted floor areas for each operational zone. */
export function ZoneOverlay({ model }: { model: WarehouseModel }) {
  return (
    <group>
      {model.layout.zones.map((zone) => {
        const center = rectCenter(zone.area)
        const { width, depth } = rectSize(zone.area)
        return (
          <mesh key={zone.id} position={[center.x, 0.06, center.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <planeGeometry args={[width, depth]} />
            <meshBasicMaterial color={zoneColors[zone.kind]} transparent opacity={0.16} depthWrite={false} />
          </mesh>
        )
      })}
    </group>
  )
}

const ramp = [
  [0.0, [37, 99, 235]],
  [0.35, [16, 185, 129]],
  [0.65, [250, 204, 21]],
  [1.0, [220, 38, 38]],
] as const

function heatColor(t: number): [number, number, number] {
  for (let i = 1; i < ramp.length; i++) {
    const [p1, c1] = ramp[i]!
    const [p0, c0] = ramp[i - 1]!
    if (t <= p1) {
      const k = (t - p0) / (p1 - p0)
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k]
    }
  }
  return [220, 38, 38]
}

/** Forklift travel density rendered as a floor heatmap. */
export function TrafficOverlay({ model }: { model: WarehouseModel }) {
  const traffic = useSimulationStore.getState().runner.session.traffic
  const { columns, rows } = traffic
  const texture = useMemo(() => {
    const data = new Uint8Array(columns * rows * 4)
    const t = new THREE.DataTexture(data, columns, rows, THREE.RGBAFormat)
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearFilter
    t.colorSpace = THREE.SRGBColorSpace
    t.flipY = false
    return t
  }, [columns, rows])
  const material = useRef<THREE.MeshBasicMaterial>(null)
  const last = useRef({ traffic: null as unknown, version: -1, at: 0 })

  useFrame(({ clock }) => {
    const current = useSimulationStore.getState().runner.session.traffic
    const now = clock.elapsedTime
    if (last.current.traffic === current && (current.version === last.current.version || now - last.current.at < 0.5)) return
    const map = material.current?.map as THREE.DataTexture | undefined
    if (!map) return
    last.current = { traffic: current, version: current.version, at: now }
    const data = map.image.data as Uint8Array
    for (let i = 0; i < current.counts.length; i++) {
      // Square root keeps lightly used aisles visible next to the busiest corridors.
      const v = Math.sqrt(current.intensity(i))
      const [r, g, b] = heatColor(v)
      data[i * 4] = r
      data[i * 4 + 1] = g
      data[i * 4 + 2] = b
      data[i * 4 + 3] = v < 0.02 ? 0 : Math.min(255, 70 + v * 170)
    }
    map.needsUpdate = true
  })

  const { length, width } = model.layout.building
  return (
    <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, -1, 1]} renderOrder={3}>
      <planeGeometry args={[length, width]} />
      <meshBasicMaterial ref={material} map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

