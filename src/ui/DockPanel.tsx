import { Card } from '@/components/ui/card'
import type { DockSummary } from '@/analytics/kpis'
import { formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSimulationStore } from '@/state/simulationStore'
import { inboundColor, serviceLevelColors } from '@/config/theme'
import { ProgressBar, StatTile } from './Metrics'

const STATUS_LABEL: Record<DockSummary['status'], string> = {
  free: 'Available',
  arriving: 'Arriving',
  docking: 'Docking',
  docked: 'Docked',
  departing: 'Departing',
}

function DoorRow({ dock }: { dock: DockSummary }) {
  const select = useSimulationStore((s) => s.select)
  const selected = useSimulationStore((s) => s.selection?.kind === 'door' && s.selection.id === dock.doorId)
  const color = dock.direction === 'inbound' ? inboundColor : serviceLevelColors[dock.serviceLevel]
  const busy = dock.status !== 'free'
  return (
    <button
      onClick={() => select(dock.truckId ? { kind: 'entity', id: dock.truckId } : { kind: 'door', id: dock.doorId })}
      className={cn(
        'w-full cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors hover:border-neutral-300',
        selected ? 'border-blue-500 bg-blue-50/40' : 'border-neutral-200',
      )}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[13px] font-semibold text-neutral-900">{dock.doorId}</span>
        <span className="text-[10px] font-medium tracking-wider text-neutral-500 uppercase">
          {dock.direction === 'inbound' ? 'Inbound' : 'Outbound'} · {STATUS_LABEL[dock.status]}
        </span>
      </div>
      {busy ? (
        <div className="mt-1.5 flex items-center gap-2">
          <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
          <ProgressBar className="flex-1" value={dock.palletTarget ? dock.palletsDone / dock.palletTarget : 0} color={color} />
          <span className="w-[86px] text-right font-mono text-[11px] text-neutral-500 tabular-nums">
            {dock.palletsDone}/{dock.palletTarget}
            {dock.status === 'docked' ? ` · ${formatDuration(dock.dwellSeconds)}` : ''}
          </span>
        </div>
      ) : (
        <div className="mt-1 font-mono text-[11px] text-neutral-400">{dock.lanePallets > 0 ? `${dock.lanePallets} pallets staged` : 'Lane clear'}</div>
      )}
    </button>
  )
}

export function DockPanel() {
  const docks = useSimulationStore((s) => s.snapshot.docks)
  const kpis = useSimulationStore((s) => s.snapshot.kpis)
  const sorted = [...docks].sort((a, b) => Number(b.status !== 'free') - Number(a.status !== 'free'))
  return (
    <Card className="flex min-h-0 w-[300px] flex-1 flex-col">
      <div className="px-4 pt-3.5 pb-2">
        <h3 className="text-[15px] font-semibold">Dock doors</h3>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          <StatTile label="Docked" value={kpis.trucksDocked} />
          <StatTile label="Yard" value={kpis.trucksInYard} />
          <StatTile label="Gate" value={kpis.gateQueue} />
          <StatTile label="Done" value={kpis.trucksCompleted} />
        </div>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 pb-4">
        {sorted.map((dock) => <DoorRow key={dock.doorId} dock={dock} />)}
      </div>
    </Card>
  )
}
