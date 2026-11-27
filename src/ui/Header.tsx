import { Warehouse } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSimulationStore, type ViewPreset } from '@/state/simulationStore'

const VIEWS: Array<{ id: ViewPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'storage', label: 'Storage' },
  { id: 'shipping', label: 'Shipping' },
  { id: 'receiving', label: 'Receiving' },
  { id: 'yard', label: 'Yard' },
]

export function Header() {
  const view = useSimulationStore((s) => s.view)
  const setView = useSimulationStore((s) => s.setView)
  const name = useSimulationStore((s) => s.model.layout.name)
  return (
    <header className="pointer-events-auto flex items-center justify-between rounded-xl border border-neutral-200/80 bg-white/95 px-4 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.05)] backdrop-blur">
      <div className="flex items-center gap-3">
        <Warehouse className="size-5 text-neutral-500" strokeWidth={1.75} />
        <h1 className="text-[22px] font-bold tracking-tight text-neutral-900">Warehouse</h1>
        <span className="hidden text-xs text-neutral-400 md:inline">{name}</span>
      </div>
      <nav className="flex gap-1.5" aria-label="Camera views">
        {VIEWS.map((v) => (
          <Button key={v.id} variant={view === v.id ? 'default' : 'outline'} onClick={() => setView(v.id)}>
            {v.label}
          </Button>
        ))}
      </nav>
    </header>
  )
}
