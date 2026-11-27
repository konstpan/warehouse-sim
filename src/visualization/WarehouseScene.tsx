import { Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useSimulationStore } from '@/state/simulationStore'
import { CameraRig } from './CameraRig'
import { EntityLayer } from './entities/EntityLayer'
import { palette } from './materials'
import { SelectionMarker } from './overlays/SelectionMarker'
import { LabelLayer, LabelProjector } from './overlays/Labels'
import { TrafficOverlay, ZoneOverlay } from './overlays/Overlays'
import { Building } from './site/Building'
import { Docks } from './site/Docks'
import { BulkStorage, PackArea } from './site/FloorAreas'
import { FloorMarkings, Grounds } from './site/Grounds'
import { RackPallets, RackStructure } from './site/Racks'

function Lighting() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#c3c9d1', 0.85]} />
      <directionalLight
        position={[-80, 150, 95]}
        intensity={3.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-150}
        shadow-camera-right={170}
        shadow-camera-top={150}
        shadow-camera-bottom={-130}
        shadow-camera-near={10}
        shadow-camera-far={500}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-radius={3}
      />
      {/* Procedural studio environment for subtle reflections; no external HDR download. */}
      <Environment resolution={128} environmentIntensity={0.45}>
        <Lightformer form="rect" intensity={3} position={[0, 20, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-30, 8, 20]} rotation-y={Math.PI / 3} scale={[40, 10, 1]} />
        <Lightformer form="rect" intensity={1} position={[30, 8, -20]} rotation-y={-Math.PI / 2} scale={[40, 10, 1]} />
      </Environment>
    </>
  )
}

/** The interactive 3D digital twin view. Consumes simulation state; contains no simulation logic. */
export function WarehouseScene() {
  const model = useSimulationStore((s) => s.model)
  const overlay = useSimulationStore((s) => s.overlay)
  const select = useSimulationStore((s) => s.select)

  return (
    <>
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      onPointerMissed={() => select(null)}
      onCreated={(state) => {
        // Debug handle for render statistics in development builds.
        if (import.meta.env.DEV) (globalThis as { __r3f?: unknown }).__r3f = state
      }}
    >
      <color attach="background" args={[palette.background]} />
      <CameraRig />
      <Lighting />
      <Grounds model={model} />
      <Building model={model} />
      <FloorMarkings model={model} />
      <RackStructure model={model} />
      <RackPallets model={model} />
      <BulkStorage model={model} />
      <PackArea model={model} />
      <Docks model={model} />
      <EntityLayer />
      {overlay === 'zones' && <ZoneOverlay model={model} />}
      {overlay === 'traffic' && <TrafficOverlay model={model} />}
      <LabelProjector />
      <SelectionMarker />
    </Canvas>
    <LabelLayer />
    </>
  )
}
