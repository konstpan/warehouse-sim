import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatClock, formatDuration, formatNumber, formatPercent } from '@/lib/format'
import { useSimulationStore } from '@/state/simulationStore'
import { MetricRow, ProgressBar } from './Metrics'

const FORKLIFT_STATUS = { idle: 'Idle', parking: 'Returning to bay', putaway: 'Put-away', picking: 'Picking' }
const TRUCK_STATUS = { arriving: 'Arriving', docking: 'Reversing to dock', docked: 'At dock', departing: 'Departing' }

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const select = useSimulationStore((s) => s.select)
  return (
    <Card className="w-[260px]">
      <div className="flex items-start justify-between px-4 pt-3.5">
        <div>
          <div className="text-[10px] font-medium tracking-wider text-neutral-500 uppercase">{subtitle}</div>
          <h3 className="text-[15px] font-semibold text-neutral-900">{title}</h3>
        </div>
        <Button variant="ghost" size="icon" className="-mr-2 size-7" onClick={() => select(null)} aria-label="Close inspector">
          <X className="size-4" />
        </Button>
      </div>
      <div className="space-y-1 px-4 pt-2 pb-4">{children}</div>
    </Card>
  )
}

/** Contextual details for the selected entity, rack slot or door. Re-renders with each snapshot. */
export function InspectorPanel() {
  const selection = useSimulationStore((s) => s.selection)
  useSimulationStore((s) => s.snapshot) // refresh with the simulation
  const runner = useSimulationStore((s) => s.runner)
  const model = useSimulationStore((s) => s.model)
  if (!selection) return null
  const engine = runner.engine

  if (selection.kind === 'slot') {
    const slot = model.slots[selection.index]
    const state = engine.slots[selection.index]
    if (!slot || !state) return null
    const row = model.rows[slot.rowIndex]!
    return (
      <Section title={slot.code} subtitle="Rack location">
        <MetricRow label="Status" value={state.occupied ? 'Occupied' : 'Empty'} />
        <MetricRow label="Reserved" value={state.reserved ? 'Yes' : 'No'} />
        <MetricRow label="Row / bay" value={`${row.id} / ${slot.bay + 1}`} />
        <MetricRow label="Level" value={`${slot.level + 1} (${slot.y.toFixed(2)} m)`} />
        <MetricRow label="Position" value={`x ${slot.x.toFixed(1)} · z ${slot.z.toFixed(1)}`} />
      </Section>
    )
  }

  if (selection.kind === 'door') {
    const door = engine.doors.find((d) => d.id === selection.id)
    if (!door) return null
    return (
      <Section title={`Door ${door.id}`} subtitle={`${door.direction} dock`}>
        <MetricRow label="Status" value={door.truckId ? `Occupied · ${door.truckId}` : 'Available'} />
        <MetricRow label="Lane pallets" value={`${door.lanePallets} / ${engine.laneCapacity}`} />
        <MetricRow label="Forklift tasks" value={door.pendingForklift} />
      </Section>
    )
  }

  const entity = engine.findEntity(selection.id)
  if (!entity) return null

  if (entity.kind === 'forklift') {
    const working = entity.travelSeconds + entity.handlingSeconds
    const total = working + entity.idleSeconds
    return (
      <Section title={entity.label} subtitle="Counterbalance forklift">
        <MetricRow label="Status" value={FORKLIFT_STATUS[entity.status]} />
        <MetricRow label="Load" value={entity.carrying ? (entity.carrying === 'inbound' ? 'Inbound pallet' : `${entity.carrying} order`) : 'Empty'} />
        <MetricRow label="Tasks done" value={formatNumber(entity.tasksCompleted)} />
        <MetricRow label="Distance" value={`${(entity.distanceMetres / 1000).toFixed(2)} km`} />
        <MetricRow label="Utilisation" value={formatPercent(total > 0 ? working / total : 0)} />
        <ProgressBar className="mt-1" value={total > 0 ? working / total : 0} color="#f2b51d" />
      </Section>
    )
  }

  if (entity.kind === 'truck') {
    return (
      <Section title={entity.label} subtitle={`${entity.direction} truck · ${entity.id}`}>
        <MetricRow label="Status" value={TRUCK_STATUS[entity.status]} />
        <MetricRow label="Door" value={entity.doorId} />
        {entity.direction === 'outbound' && <MetricRow label="Service" value={entity.serviceLevel} />}
        <MetricRow label={entity.direction === 'inbound' ? 'Unloaded' : 'Loaded'} value={`${entity.palletsDone} / ${entity.palletTarget}`} />
        <MetricRow label="Arrived" value={formatClock(entity.arrivedAt)} />
        {entity.dockedAt !== null && <MetricRow label="Dwell" value={formatDuration(engine.time - entity.dockedAt)} />}
        <ProgressBar className="mt-1" value={entity.palletsDone / entity.palletTarget} color="#3f55d6" />
      </Section>
    )
  }

  if (entity.kind === 'worker') {
    return (
      <Section title={entity.label} subtitle="Pack operative">
        <MetricRow label="Status" value={entity.status === 'packing' ? 'Packing' : 'Walking'} />
        <MetricRow label="Station" value={`P${String(entity.stationIndex + 1).padStart(2, '0')}`} />
      </Section>
    )
  }

  return (
    <Section title={entity.label} subtitle="Dropped trailer">
      <MetricRow label="Status" value="Parked in yard" />
    </Section>
  )
}
