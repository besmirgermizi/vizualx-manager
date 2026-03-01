import { useState, useEffect } from 'react'
import { Users, Clock, ShoppingBag, ChevronRight, CheckCircle2 } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import TableStatusBadge, { getStatusMeta } from './TableStatusBadge'

// Live duration
function useDuration(dateStr) {
  const [dur, setDur] = useState('')
  useEffect(() => {
    if (!dateStr) { setDur(''); return }
    const calc = () => {
      const diff = Date.now() - new Date(dateStr).getTime()
      const m = Math.floor(diff / 60000)
      setDur(m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`)
    }
    calc()
    const t = setInterval(calc, 30_000)
    return () => clearInterval(t)
  }, [dateStr])
  return dur
}

const BORDER = {
  free:     'border-green-500/25  hover:border-green-500/60',
  occupied: 'border-amber-500/40  hover:border-amber-500/80',
  reserved: 'border-purple-500/30 hover:border-purple-500/60',
  cleaning: 'border-rose-500/30   hover:border-rose-500/60',
}

// compact = true  → small card (just number + dot + total)
// compact = false → full card
export default function TableCard({ table, isSelected, onClick, onFree, compact = false }) {
  const duration   = useDuration(table.order_opened_at)
  const meta       = getStatusMeta(table.status)
  const isOccupied = table.status === 'occupied'
  const isPaidDone = isOccupied && !table.order_id

  return (
    <button
      onClick={onClick}
      className={cn(
        'relative w-full text-left rounded-xl border-2 bg-card transition-all duration-200 shadow-lg',
        compact ? 'p-2.5' : 'p-4',
        isPaidDone
          ? 'border-green-500/50 hover:border-green-500/80'
          : (BORDER[table.status] ?? BORDER.free),
        isSelected && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
      )}
    >
      {/* ── Header ─────────────────────────────────────── */}
      <div className={cn('flex items-start justify-between', compact ? 'mb-1' : 'mb-3')}>
        <span className={cn('font-bold text-foreground leading-none', compact ? 'text-base' : 'text-2xl')}>
          #{table.table_number}
        </span>

        {compact ? (
          /* In compact mode: just a colored dot */
          <span className={cn('w-2 h-2 rounded-full mt-0.5 flex-shrink-0 animate-pulse', meta.dot)} />
        ) : (
          <TableStatusBadge status={table.status} />
        )}
      </div>

      {/* ── Capacity — hidden in compact ───────────────── */}
      {!compact && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-3">
          <Users size={11} />
          <span>{table.capacity} vende</span>
          {table.section && (
            <>
              <span className="text-border mx-1">·</span>
              <span className="truncate">{table.section}</span>
            </>
          )}
        </div>
      )}

      {/* ── Occupied info ──────────────────────────────── */}
      {isOccupied && !isPaidDone && (
        compact ? (
          /* Compact: only show total */
          <div className="pt-1 border-t border-amber-500/20">
            {table.order_total > 0 ? (
              <p className="text-xs font-bold text-amber-400 truncate">
                {formatCurrency(table.order_total)}
              </p>
            ) : (
              <div className="flex items-center gap-0.5 text-[10px] text-amber-400/70">
                <Clock size={9} />
                <span>{duration || '—'}</span>
              </div>
            )}
          </div>
        ) : (
          /* Full: waiter, time, items, total */
          <div className="space-y-1.5 pt-2 border-t border-amber-500/20">
            {table.waiter_name && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-4 h-4 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-[9px] flex-shrink-0">
                  {table.waiter_name[0]}
                </span>
                <span className="truncate">{table.waiter_name}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-xs text-amber-400/80">
                <Clock size={10} />
                <span>{duration || '—'}</span>
              </div>
              {table.items_count > 0 && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <ShoppingBag size={10} />
                  <span>{table.items_count} art.</span>
                </div>
              )}
            </div>
            {table.order_total > 0 && (
              <div className="text-sm font-semibold text-amber-400">
                {formatCurrency(table.order_total)}
              </div>
            )}
          </div>
        )
      )}

      {/* ── Paid/done ──────────────────────────────────── */}
      {isPaidDone && (
        compact ? (
          <div className="pt-1 border-t border-green-500/25">
            <p className="text-[10px] text-green-400 font-medium">Paguar</p>
            {onFree && (
              <button
                onClick={e => { e.stopPropagation(); onFree(table.id) }}
                className="mt-1 w-full text-[10px] font-semibold text-green-400 bg-green-500/15 border border-green-500/30 rounded-md py-0.5 hover:bg-green-500/25 transition-colors"
              >
                Liro
              </button>
            )}
          </div>
        ) : (
          <div className="pt-2 border-t border-green-500/25 space-y-2">
            <p className="text-[10px] text-green-400/80 font-medium flex items-center gap-1">
              <CheckCircle2 size={10} /> Paguar
            </p>
            {onFree && (
              <button
                onClick={e => { e.stopPropagation(); onFree(table.id) }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold bg-green-500/15 border border-green-500/40 text-green-400 hover:bg-green-500/25 transition-colors"
              >
                <CheckCircle2 size={11} />
                Liro tavolinën
              </button>
            )}
          </div>
        )
      )}

      {/* ── Reserved ───────────────────────────────────── */}
      {table.status === 'reserved' && !compact && (
        <div className="pt-2 border-t border-purple-500/20">
          <p className="text-xs text-purple-400">Rezervuar</p>
        </div>
      )}

      {/* ── Cleaning ───────────────────────────────────── */}
      {table.status === 'cleaning' && !compact && (
        <div className="pt-2 border-t border-rose-500/20">
          <p className="text-xs text-rose-400">Në pastrim</p>
        </div>
      )}

      {/* Selected indicator */}
      {isSelected && (
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 text-primary">
          <ChevronRight size={14} />
        </div>
      )}
    </button>
  )
}
