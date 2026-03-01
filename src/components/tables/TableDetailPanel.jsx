import { useState } from 'react'
import {
  X, Users, Clock, ShoppingBag, Loader2, CheckCircle2,
  Trash2, Sparkles, BookMarked, WashingMachine, AlertTriangle, Lock,
} from 'lucide-react'
import { cn, formatCurrency, formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import TableStatusBadge from './TableStatusBadge'
import useTablesStore from '@/store/tablesStore'

// ─── Confirm dialog (lightweight inline) ────────────────────────
function ConfirmDialog({ open, title, description, danger, blocked, onConfirm, onCancel }) {
  if (!open) return null
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-xl">
      <div className="bg-card border border-border rounded-xl p-5 shadow-2xl mx-4 max-w-xs w-full animate-slide-up">
        {blocked
          ? <Lock size={22} className="text-amber-400 mb-3" />
          : danger && <AlertTriangle size={22} className="text-destructive mb-3" />
        }
        <h4 className="font-semibold text-foreground text-sm mb-1">{title}</h4>
        <p className="text-xs text-muted-foreground mb-4">{description}</p>
        {blocked ? (
          <Button size="sm" className="w-full" onClick={onCancel}>Kuptova</Button>
        ) : (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1" onClick={onCancel}>Anulo</Button>
            <Button
              size="sm"
              className={cn('flex-1', danger && 'bg-destructive hover:bg-destructive/90')}
              onClick={onConfirm}
            >
              Konfirmo
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Duration live timer ─────────────────────────────────────────
function LiveDuration({ dateStr }) {
  const [dur, setDur] = useState(() => calcDur(dateStr))
  if (!dateStr) return <span>—</span>
  setTimeout(() => setDur(calcDur(dateStr)), 30_000)
  return <span>{dur}</span>
}
function calcDur(dateStr) {
  if (!dateStr) return ''
  const m = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`
}

// ─── Order items list ────────────────────────────────────────────
function OrderItems({ items }) {
  if (!items?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <ShoppingBag size={28} className="text-muted-foreground/40 mb-2" />
        <p className="text-xs text-muted-foreground">Asnjë artikull akoma</p>
      </div>
    )
  }
  return (
    <div className="space-y-1">
      {items.map(item => (
        <div
          key={item.id}
          className="flex items-center justify-between px-3 py-2 rounded-lg bg-secondary/40 hover:bg-secondary/60 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center flex-shrink-0">
              {item.quantity}×
            </span>
            <span className="text-sm text-foreground truncate">{item.product_name}</span>
          </div>
          <span className="text-sm font-medium text-foreground ml-2 flex-shrink-0">
            {formatCurrency(item.quantity * item.unit_price)}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Status action button ────────────────────────────────────────
function StatusBtn({ icon: Icon, label, colorClass, onClick }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-all',
        'hover:scale-105 active:scale-95',
        colorClass
      )}
    >
      <Icon size={16} />
      <span>{label}</span>
    </button>
  )
}

// ─── Main panel ──────────────────────────────────────────────────
export default function TableDetailPanel({ table, onClose, onOpenOrder }) {
  const { activeOrder, isLoadingOrder, setTableStatus, deleteTable } = useTablesStore()
  const [confirm, setConfirm]   = useState(null) // { type, title, description, danger, action }
  const [isBusy, setIsBusy]     = useState(false)

  if (!table) return null

  const hasOrder = !!activeOrder

  async function doStatusChange(status) {
    setIsBusy(true)
    await setTableStatus(table.id, status)
    setIsBusy(false)
    setConfirm(null)
  }

  async function doDelete() {
    setIsBusy(true)
    const result = await deleteTable(table.id)
    setIsBusy(false)
    setConfirm(null)
    if (result.success) onClose()
    else alert(result.error)
  }

  async function doForceFree() {
    setIsBusy(true)
    const orderId = activeOrder?.id ?? table.order_id
    if (orderId) {
      await window.api.orders.forceCancel({ order_id: orderId })
    }
    await setTableStatus(table.id, 'free')
    setIsBusy(false)
    setConfirm(null)
  }

  async function askFree() {
    if (table.status !== 'occupied') {
      doStatusChange('free')
      return
    }
    // Use table.order_id as fallback when activeOrder not loaded yet
    const orderId = activeOrder?.id ?? table.order_id
    if (!orderId) {
      doStatusChange('free')
      return
    }
    const itemCount = (activeOrder?.items ?? []).filter(i => i.status !== 'cancelled').length
    if (activeOrder && itemCount === 0) {
      doStatusChange('free')
      return
    }
    setConfirm({
      type: 'force-free',
      danger: true,
      title: 'Liro tavolinën pa pagesë?',
      description: itemCount > 0
        ? `Tavolina ka ${itemCount} artikuj të pa paguar. Porosia do të anulohet dhe tavolina do të lirohet.`
        : 'Tavolina ka porosi aktive. Porosia do të anulohet dhe tavolina do të lirohet.',
      action: doForceFree,
    })
  }

  return (
    <aside className="relative flex flex-col w-full h-full bg-card border-l border-border/50 overflow-hidden animate-slide-up">
      {/* ── Inline confirm overlay ── */}
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        description={confirm?.description}
        danger={confirm?.danger}
        blocked={confirm?.type === 'blocked'}
        onConfirm={confirm?.action}
        onCancel={() => setConfirm(null)}
      />

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-foreground">
            Tavolina #{table.table_number}
          </span>
          <TableStatusBadge status={table.status} />
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-secondary/60"
        >
          <X size={16} />
        </button>
      </div>

      {/* ── Scrollable body ───────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">

        {/* Table meta */}
        <div className="px-4 py-3 border-b border-border/50">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users size={11} /> {table.capacity} vende
            </span>
            {table.section && (
              <span className="flex items-center gap-1">
                <span>{table.section}</span>
              </span>
            )}
          </div>
        </div>

        {/* ── Status actions ─────────────────────────────── */}
        <div className="px-4 py-3 border-b border-border/50">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Ndrysho statusin
          </p>
          <div className="grid grid-cols-4 gap-2">
            <StatusBtn
              icon={CheckCircle2} label="Lirë"
              colorClass={cn(
                'border-green-500/30 text-green-400',
                table.status === 'free'
                  ? 'bg-green-500/20 opacity-100'
                  : 'bg-green-500/5 opacity-70 hover:bg-green-500/15'
              )}
              onClick={askFree}
            />
            <StatusBtn
              icon={Sparkles} label="Zënë"
              colorClass={cn(
                'border-amber-500/30 text-amber-400',
                table.status === 'occupied'
                  ? 'bg-amber-500/20 opacity-100'
                  : 'bg-amber-500/5 opacity-70 hover:bg-amber-500/15'
              )}
              onClick={() => doStatusChange('occupied')}
            />
            <StatusBtn
              icon={BookMarked} label="Rezerv."
              colorClass={cn(
                'border-purple-500/30 text-purple-400',
                table.status === 'reserved'
                  ? 'bg-purple-500/20 opacity-100'
                  : 'bg-purple-500/5 opacity-70 hover:bg-purple-500/15'
              )}
              onClick={() => doStatusChange('reserved')}
            />
            <StatusBtn
              icon={WashingMachine} label="Pastrim"
              colorClass={cn(
                'border-rose-500/30 text-rose-400',
                table.status === 'cleaning'
                  ? 'bg-rose-500/20 opacity-100'
                  : 'bg-rose-500/5 opacity-70 hover:bg-rose-500/15'
              )}
              onClick={() => doStatusChange('cleaning')}
            />
          </div>
        </div>

        {/* ── Active order ────────────────────────────────── */}
        <div className="px-4 py-3 flex-1">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Porosia aktive
          </p>

          {isLoadingOrder ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={22} className="animate-spin text-primary" />
            </div>
          ) : !hasOrder ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-10 h-10 rounded-full bg-secondary/60 flex items-center justify-center mb-2">
                <ShoppingBag size={18} className="text-muted-foreground/60" />
              </div>
              <p className="text-sm text-muted-foreground">Nuk ka porosi aktive</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Order header */}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock size={11} />
                  <LiveDuration dateStr={activeOrder.order_opened_at ?? activeOrder.created_at} />
                </div>
                {activeOrder.waiter_name && (
                  <span className="flex items-center gap-1">
                    <span className="w-4 h-4 rounded-full bg-primary/20 text-primary font-bold text-[9px] flex items-center justify-center">
                      {activeOrder.waiter_name[0]}
                    </span>
                    {activeOrder.waiter_name}
                  </span>
                )}
              </div>

              {/* Items */}
              <OrderItems items={activeOrder.items} />

              {/* Total bar */}
              {activeOrder.total > 0 && (
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <span className="text-xs text-muted-foreground font-medium">TOTAL</span>
                  <span className="text-base font-bold text-foreground">
                    {formatCurrency(activeOrder.total)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Footer actions ─────────────────────────────────── */}
      <div className="px-4 py-3 border-t border-border/50 space-y-2 flex-shrink-0">
        {/* Free button — after payment (occupied, no order) */}
        {table.status === 'occupied' && !hasOrder && !table.order_id && !isLoadingOrder && (
          <Button
            className="w-full bg-green-600 hover:bg-green-500 text-white border-0"
            size="sm"
            disabled={isBusy}
            onClick={() => doStatusChange('free')}
          >
            <CheckCircle2 size={14} className="mr-2" />
            Liro tavolinën
          </Button>
        )}
        {/* Force-free — occupied with active order */}
        {table.status === 'occupied' && (hasOrder || !!table.order_id) && !isLoadingOrder && (
          <Button
            className="w-full"
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={askFree}
          >
            <CheckCircle2 size={14} className="mr-2" />
            Liro tavolinën
          </Button>
        )}

        <Button
          className="w-full"
          size="sm"
          variant={table.status === 'occupied' && !hasOrder && !isLoadingOrder ? 'outline' : 'default'}
          disabled={isBusy}
          onClick={() => onOpenOrder?.(table.id)}
        >
          <ShoppingBag size={14} className="mr-2" />
          {hasOrder ? 'Shiko porosinë' : 'Hap porosi'}
        </Button>

        <button
          onClick={() => setConfirm({
            type: 'delete', danger: true,
            title: 'Fshi tavolinën?',
            description: 'Kjo veprim nuk mund të kthehet.',
            action: doDelete,
          })}
          className="w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors py-1.5 rounded-md hover:bg-destructive/10"
        >
          <Trash2 size={12} />
          Fshi tavolinën
        </button>
      </div>
    </aside>
  )
}
