import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function StatTile({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border border-neutral-200 px-2.5 py-2', className)}>
      <div className="text-[10px] font-medium tracking-wider text-neutral-500 uppercase">{label}</div>
      <div className="mt-0.5 font-mono text-[15px] text-neutral-900 tabular-nums">{value}</div>
    </div>
  )
}

export function MetricRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between font-mono text-[11px] text-neutral-500 tabular-nums">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

export function ProgressBar({ value, color, className }: { value: number; color: string; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-neutral-100', className)}>
      <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color }} />
    </div>
  )
}

export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}
