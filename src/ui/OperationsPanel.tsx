import { Activity, Gauge, Info, Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatNumber, formatPercent } from '@/lib/format'
import { useSimulationStore, type OverlayMode } from '@/state/simulationStore'
import { inboundColor, serviceLevelColors } from '@/config/theme'
import { LegendDot, MetricRow, ProgressBar, StatTile } from './Metrics'

const OVERLAYS: Array<{ id: OverlayMode; label: string; hint: string }> = [
  { id: 'none', label: 'None', hint: 'Plain operational view.' },
  { id: 'zones', label: 'Zones', hint: 'Tints each operational zone defined in the layout configuration.' },
  { id: 'traffic', label: 'Traffic', hint: 'Forklift travel density accumulated since shift start.' },
]

export function OperationsPanel() {
  const kpis = useSimulationStore((s) => s.snapshot.kpis)
  const overlay = useSimulationStore((s) => s.overlay)
  const setOverlay = useSimulationStore((s) => s.setOverlay)
  const hint = OVERLAYS.find((o) => o.id === overlay)?.hint

  return (
    <Card className="w-[256px]">
      <CardContent className="space-y-3 pt-3.5">
        <section>
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Layers className="size-3.5" />Service level</h3>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            <LegendDot color={serviceLevelColors.express} label="Express" />
            <LegendDot color={serviceLevelColors.standard} label="Standard" />
            <LegendDot color={serviceLevelColors.economy} label="Economy" />
            <LegendDot color={inboundColor} label="Inbound" />
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Gauge className="size-3.5" />Productivity</h3>
          <div className="grid grid-cols-2 gap-2">
            <StatTile label="Moves" value={formatNumber(kpis.movesCompleted)} />
            <StatTile label="Moves/h" value={formatNumber(kpis.movesPerHour)} />
          </div>
          <div className="space-y-0.5">
            <MetricRow label="Received" value={`${formatNumber(kpis.palletsReceived)} plt`} />
            <MetricRow label="Shipped" value={`${formatNumber(kpis.palletsShipped)} plt`} />
            <MetricRow label="Fleet busy" value={`${kpis.forkliftsBusy}/${kpis.forkliftCount}`} />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <Activity className="size-3" />
            travel {formatPercent(kpis.travelShare)} · handle {formatPercent(kpis.handleShare)}
          </div>
        </section>

        <section className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[13px] font-semibold">Rack occupancy</h3>
            <span className="font-mono text-[13px] tabular-nums">{formatPercent(kpis.occupancy)}</span>
          </div>
          <ProgressBar value={kpis.occupancy} color="#2f5f9e" />
          <MetricRow label="Pallet positions" value={`${formatNumber(kpis.occupiedSlots)} / ${formatNumber(kpis.totalSlots)}`} />
        </section>

        <section className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {OVERLAYS.map((o) => (
              <Button key={o.id} variant={overlay === o.id ? 'default' : 'outline'} className="h-10" onClick={() => setOverlay(o.id)}>
                {o.label}
              </Button>
            ))}
          </div>
          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-neutral-500">
            <Info className="mt-px size-3 shrink-0" />
            {hint}
          </p>
        </section>
      </CardContent>
    </Card>
  )
}
