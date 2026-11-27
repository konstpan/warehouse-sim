import { useSimulationLoop } from '@/state/useSimulationLoop'
import { DockPanel } from '@/ui/DockPanel'
import { Header } from '@/ui/Header'
import { InspectorPanel } from '@/ui/InspectorPanel'
import { OperationsPanel } from '@/ui/OperationsPanel'
import { PlaybackBar } from '@/ui/PlaybackBar'
import { WarehouseScene } from '@/visualization/WarehouseScene'

export function App() {
  useSimulationLoop()
  return (
    <div className="relative h-full w-full">
      <div className="absolute inset-0">
        <WarehouseScene />
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-3">
        <Header />
        <div className="flex min-h-0 flex-1 justify-between gap-3">
          <aside className="pointer-events-auto flex min-h-0 flex-col gap-3">
            <OperationsPanel />
            <DockPanel />
          </aside>
          <aside className="pointer-events-auto self-start">
            <InspectorPanel />
          </aside>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <PlaybackBar />
      </div>
    </div>
  )
}
