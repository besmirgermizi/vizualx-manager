import { useEffect, useState } from 'react'
import {
  Clock, Play, Square, X, Loader2, AlertTriangle,
  TrendingUp, Banknote, CreditCard, Receipt,
  CheckCircle, TrendingDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useShiftsStore from '@/store/shiftsStore'
import useAuthStore   from '@/store/authStore'

// ─── Helpers ──────────────────────────────────────────────────────
function fmtDateTime(str) {
  if (!str) return '—'
  return new Date(str).toLocaleString('sq-AL', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function fmtDuration(openedAt, closedAt) {
  const end   = closedAt ? new Date(closedAt) : new Date()
  const ms    = end - new Date(openedAt)
  const h     = Math.floor(ms / 3_600_000)
  const m     = Math.floor((ms % 3_600_000) / 60_000)
  return h > 0 ? `${h}h ${m}m` : `${m} min`
}

function fmt(n) {
  return Number(n ?? 0).toLocaleString('sq-AL', { minimumFractionDigits: 0 })
}

// ─── Open-shift modal ─────────────────────────────────────────────
function OpenShiftModal({ onConfirm, onClose, isBusy }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-80 animate-slide-up overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">Hap turni</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4 text-sm text-muted-foreground">
          Do të hapni një turn të ri global. Ky turn do të regjistrojë të gjitha porositë deri sa të mbyllet.
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-border/50">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button onClick={onConfirm} disabled={isBusy} className="flex-1 gap-1.5" size="sm">
            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
            Hap turnin
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Close-shift modal ────────────────────────────────────────────
function CloseShiftModal({ shift, onConfirm, onClose, isBusy }) {
  const [cash,  setCash]  = useState('')
  const [notes, setNotes] = useState('')

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground ' +
    'placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-[360px] animate-slide-up overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <div>
            <h3 className="font-bold text-foreground">Mbyll turnin</h3>
            <p className="text-xs text-muted-foreground">
              Kohëzgjatja: {fmtDuration(shift.opened_at, null)}
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3.5">
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Kasa fizike (L)
            </p>
            <input
              type="number"
              min="0"
              step="100"
              className={inputCls}
              placeholder="Numëro kasën dhe fus shumën"
              value={cash}
              autoFocus
              onChange={e => setCash(e.target.value)}
            />
          </div>
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Shënime (opsionale)
            </p>
            <textarea
              className={cn(inputCls, 'resize-none')}
              rows={2}
              placeholder="Çdo shënim shtesë..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-border/50">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button
            onClick={() => onConfirm({ cashAmount: parseFloat(cash) || 0, notes })}
            disabled={isBusy}
            className="flex-1 gap-1.5 bg-amber-600 hover:bg-amber-600/90"
            size="sm"
          >
            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Square size={13} />}
            Mbyll turnin
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Shift list row ───────────────────────────────────────────────
function ShiftRow({ shift, isSelected, onClick }) {
  const isOpen = shift.status === 'open'
  return (
    <div
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 px-4 py-3 border-b border-border/20 cursor-pointer transition-colors hover:bg-secondary/20',
        isSelected && 'bg-primary/8 border-l-2 border-l-primary/60 pl-[calc(1rem-2px)]'
      )}
    >
      {/* Status dot */}
      <div className={cn(
        'w-2 h-2 rounded-full flex-shrink-0',
        isOpen ? 'bg-green-400 shadow-[0_0_6px_theme(colors.green.400)]' : 'bg-muted-foreground/30'
      )} />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-sm font-semibold text-foreground truncate">
            {shift.user_name ?? 'I panjohur'}
          </p>
          {isOpen && (
            <span className="text-[9px] bg-green-500/15 text-green-400 px-1.5 py-0.5 rounded-full border border-green-500/20 flex-shrink-0">
              Aktiv
            </span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground/60">
          {fmtDateTime(shift.opened_at)}
          {!isOpen && shift.closed_at && ` → ${fmtDuration(shift.opened_at, shift.closed_at)}`}
        </p>
      </div>

      {/* Revenue */}
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-bold text-foreground tabular-nums">
          {fmt(shift.revenue)} L
        </p>
        <p className="text-[10px] text-muted-foreground/50">
          {shift.invoices_count} fatura
        </p>
      </div>
    </div>
  )
}

// ─── Detail panel ─────────────────────────────────────────────────
function DetailPanel({ shiftId, onClose, getSummary }) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    getSummary(shiftId).then(d => { setData(d); setLoading(false) })
  }, [shiftId])

  if (loading || !data) {
    return (
      <aside className="w-72 bg-card border-l border-border/50 flex items-center justify-center flex-shrink-0">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </aside>
    )
  }

  const isOpen = data.status === 'open'

  function StatCard({ icon: Icon, label, value, sub, color = 'text-foreground' }) {
    return (
      <div className="bg-secondary/40 rounded-xl p-3">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Icon size={12} className="text-muted-foreground/60" />
          <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wide font-medium">{label}</p>
        </div>
        <p className={cn('text-base font-bold tabular-nums leading-tight', color)}>{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground/50 mt-0.5">{sub}</p>}
      </div>
    )
  }

  return (
    <aside className="flex flex-col w-72 bg-card border-l border-border/50 flex-shrink-0 animate-slide-up">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 flex-shrink-0">
        <span className="text-sm font-semibold text-foreground">Detajet e turnit</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-secondary/60 transition-colors">
          <X size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">

        {/* Status badge */}
        <div className="px-4 py-3 border-b border-border/30">
          <div className="flex items-center justify-between mb-1">
            <p className="text-base font-bold text-foreground">{data.user_name}</p>
            <span className={cn(
              'text-[10px] px-2 py-0.5 rounded-full border',
              isOpen
                ? 'bg-green-500/15 text-green-400 border-green-500/20'
                : 'bg-secondary text-muted-foreground border-border/40'
            )}>
              {isOpen ? 'Aktiv' : 'Mbyllur'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {fmtDateTime(data.opened_at)}
            {data.closed_at && ` → ${fmtDateTime(data.closed_at)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kohëzgjatja: <span className="font-semibold text-foreground">{fmtDuration(data.opened_at, data.closed_at)}</span>
          </p>
        </div>

        {/* Stats */}
        <div className="px-4 py-3 grid grid-cols-2 gap-2 border-b border-border/30">
          <StatCard icon={TrendingUp}   label="Xhiro totale" value={`${fmt(data.total)} L`}          color="text-primary" />
          <StatCard icon={Receipt}      label="Fatura"       value={data.invoices_count ?? 0}         />
          <StatCard icon={Banknote}     label="Cash"         value={`${fmt(data.cash)} L`}            color="text-green-400" />
          <StatCard icon={CreditCard}   label="Kartë"        value={`${fmt(data.card)} L`}            color="text-blue-400" />
          {(data.expenses_total > 0) && (
            <StatCard icon={TrendingDown} label="Shpenzime"  value={`${fmt(data.expenses_total)} L`} color="text-destructive" />
          )}
        </div>

        {/* Cash reconciliation (if closed) */}
        {!isOpen && data.cash_amount != null && (
          <div className="px-4 py-3 border-b border-border/30">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">Rakordimi i kasës</p>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kasa e numëruar</span>
                <span className="font-semibold text-foreground tabular-nums">{fmt(data.cash_amount)} L</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cash nga fatura</span>
                <span className="font-semibold text-foreground tabular-nums">{fmt(data.cash)} L</span>
              </div>
              <div className={cn(
                'flex justify-between pt-1.5 border-t border-border/30 font-semibold',
                (data.cash_amount - data.cash) >= 0 ? 'text-green-400' : 'text-destructive'
              )}>
                <span>Diferenca</span>
                <span className="tabular-nums">
                  {(data.cash_amount - data.cash) >= 0 ? '+' : ''}{fmt(data.cash_amount - data.cash)} L
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Notes */}
        {data.notes && (
          <div className="px-4 py-3">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Shënime</p>
            <p className="text-xs text-muted-foreground leading-relaxed">{data.notes}</p>
          </div>
        )}
      </div>
    </aside>
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Shifts() {
  const { user, hasRole } = useAuthStore()
  const {
    shifts, activeShift, isLoading,
    fetchAll, fetchActive, openShift, closeShift, getSummary,
  } = useShiftsStore()

  const canManageShifts = hasRole('cashier')

  const [selectedId,   setSelectedId]   = useState(null)
  const [openModal,    setOpenModal]     = useState(false)
  const [closeModal,   setCloseModal]    = useState(false)
  const [isBusy,       setIsBusy]        = useState(false)
  const [actionError,  setActionError]   = useState('')

  useEffect(() => {
    fetchAll()
    fetchActive()
  }, [])

  async function handleOpen() {
    setIsBusy(true)
    await openShift(user.id)
    setIsBusy(false)
    setOpenModal(false)
  }

  async function handleClose({ cashAmount, notes }) {
    setIsBusy(true); setActionError('')
    const result = await closeShift({ id: activeShift.id, cashAmount, notes })
    setIsBusy(false)
    if (result.success) {
      setCloseModal(false)
    } else {
      setActionError(result.error ?? 'Gabim gjatë mbylljes')
    }
  }

  const totalToday = shifts
    .filter(s => s.opened_at?.startsWith(new Date().toISOString().slice(0, 10)))
    .reduce((acc, s) => acc + (s.revenue ?? 0), 0)

  const openCount = shifts.filter(s => s.status === 'open').length

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── List area ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border/50 flex-shrink-0">

          {/* Active-shift status chip */}
          {activeShift ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs font-medium text-green-400">
                Turn aktiv · {fmtDuration(activeShift.opened_at, null)}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary/50 border border-border/40">
              <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
              <span className="text-xs text-muted-foreground">Nuk keni turn aktiv</span>
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {actionError && (
              <span className="text-xs text-destructive">{actionError}</span>
            )}
            {canManageShifts && (
              activeShift ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCloseModal(true)}
                  className="h-8 px-3 gap-1.5 border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                >
                  <Square size={12} />
                  Mbyll turnin
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setOpenModal(true)}
                  className="h-8 px-3 gap-1.5"
                >
                  <Play size={12} />
                  Hap turnin
                </Button>
              )
            )}
          </div>
        </div>

        {/* Stats bar */}
        <div className="flex items-center gap-3 px-4 py-2 border-b border-border/30 flex-shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-border/40 bg-secondary/60 text-muted-foreground">
            <Clock size={11} /> <span>Ture aktive:</span>
            <span className={cn('font-bold', openCount > 0 ? 'text-green-400' : '')}>{openCount}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-border/40 bg-secondary/60 text-muted-foreground">
            <TrendingUp size={11} /> <span>Sot:</span>
            <span className="font-bold text-foreground">{fmt(totalToday)} L</span>
          </div>
        </div>

        {/* Column header */}
        <div className="flex items-center gap-3 px-4 py-2 border-b border-border/30 bg-secondary/20 flex-shrink-0">
          <div className="w-2 flex-shrink-0" />
          <div className="flex-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Stafi / Fillimi</div>
          <div className="text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Xhiro / Fatura</div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            </div>
          ) : shifts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-20 text-center">
              <Clock size={36} className="text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">Asnjë turn i regjistruar</p>
              <p className="text-xs text-muted-foreground/50 mt-1">Hapni turnin e parë me butonin sipër</p>
            </div>
          ) : (
            shifts.map(s => (
              <ShiftRow
                key={s.id}
                shift={s}
                isSelected={s.id === selectedId}
                onClick={() => setSelectedId(s.id === selectedId ? null : s.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Detail panel ──────────────────────────────────── */}
      {selectedId && (
        <DetailPanel
          shiftId={selectedId}
          onClose={() => setSelectedId(null)}
          getSummary={getSummary}
        />
      )}

      {/* ── Modals ────────────────────────────────────────── */}
      {openModal && (
        <OpenShiftModal
          onConfirm={handleOpen}
          onClose={() => setOpenModal(false)}
          isBusy={isBusy}
        />
      )}
      {closeModal && activeShift && (
        <CloseShiftModal
          shift={activeShift}
          onConfirm={handleClose}
          onClose={() => setCloseModal(false)}
          isBusy={isBusy}
        />
      )}
    </div>
  )
}
