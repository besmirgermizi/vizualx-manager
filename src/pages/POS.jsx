import { useEffect, useState, useMemo, useRef } from 'react'
import { ShoppingCart, AlertTriangle, Users, Clock, XCircle, Loader2, GripVertical, X, Lock, CheckCircle2 } from 'lucide-react'
import { cn, formatCurrency, getDuration } from '@/lib/utils'
import ProductGrid  from '@/components/orders/ProductGrid'
import CartPanel    from '@/components/orders/CartPanel'
import PaymentModal from '@/components/orders/PaymentModal'
import useOrdersStore from '@/store/ordersStore'
import useTablesStore from '@/store/tablesStore'
import useAuthStore   from '@/store/authStore'
import useShiftsStore from '@/store/shiftsStore'

// ─── Status meta ─────────────────────────────────────────────────
const STATUS_META = {
  free:     { label: 'Lirë',      dot: 'bg-green-400',            badge: 'bg-green-500/15  text-green-400  border-green-500/25',  border: 'border-green-500/30  hover:border-green-500/55'  },
  occupied: { label: 'E zënë',    dot: 'bg-amber-400 animate-pulse', badge: 'bg-amber-500/15  text-amber-400  border-amber-500/25',  border: 'border-amber-500/40  hover:border-amber-500/70'  },
  reserved: { label: 'Rezervuar', dot: 'bg-purple-400',           badge: 'bg-purple-500/15 text-purple-400 border-purple-500/25', border: 'border-purple-500/25'                            },
  cleaning: { label: 'Pastrim',   dot: 'bg-rose-400',             badge: 'bg-rose-500/15   text-rose-400   border-rose-500/25',   border: 'border-rose-500/25'                              },
}

// ─── Compact table button ────────────────────────────────────────
function TableBtn({ table, isActive, isLoading, isDragOver, hasItems, onClick, onCancel,
  onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd }) {

  const [confirmCancel, setConfirmCancel] = useState(false)
  const [showBlocked,   setShowBlocked]   = useState(false)
  const isClickable = table.status === 'free'
    || (table.status === 'occupied' && !!table.order_id)   // has active order
    || (table.status === 'occupied' && !table.order_id)    // paid, can start new order
  const meta = STATUS_META[table.status] ?? STATUS_META.free

  // Reset confirm state when deselected
  useEffect(() => { if (!isActive) { setConfirmCancel(false); setShowBlocked(false) } }, [isActive])

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        'relative rounded-xl border-2 bg-card overflow-hidden transition-all duration-150',
        isDragOver
          ? 'border-primary/70 bg-primary/8 scale-105 shadow-lg shadow-primary/10'
          : meta.border,
        isActive && !isDragOver && 'ring-2 ring-primary/50 ring-offset-1 ring-offset-background border-primary/40',
        !isClickable && 'opacity-55',
      )}
    >
      {/* Grip handle */}
      <div className="absolute top-1.5 right-1.5 text-muted-foreground/25 hover:text-muted-foreground/55 cursor-grab active:cursor-grabbing z-10 pointer-events-auto">
        <GripVertical size={10} />
      </div>

      {/* ── Clickable main area ──────────────────────────── */}
      <button
        onClick={isClickable && !isLoading ? onClick : undefined}
        disabled={!isClickable || isLoading}
        className={cn(
          'w-full text-left px-3 pt-2.5 pb-2 transition-colors',
          isClickable ? 'cursor-pointer hover:bg-white/3 active:bg-white/5' : 'cursor-default',
        )}
      >
        <span className="text-xl font-bold text-foreground leading-none block mb-1.5">
          #{table.table_number}
        </span>

        {table.status === 'occupied' && (
          <div className="space-y-0.5">
            {table.order_total > 0 && (
              <p className="text-xs font-semibold text-amber-400 leading-none">
                {formatCurrency(table.order_total)}
              </p>
            )}
            {table.items_count > 0 && (
              <p className="text-[10px] text-muted-foreground/70">{table.items_count} art.</p>
            )}
          </div>
        )}
      </button>

      {/* ── Footer: status badge OR cancel ──────────────── */}
      <div className="px-2 pb-2">
        {/* Paid state: occupied but no open order */}
        {!isActive && table.status === 'occupied' && !table.order_id && (
          <div className="px-2 pb-2">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-semibold bg-green-500/15 text-green-400 border-green-500/25">
              <CheckCircle2 size={10} className="flex-shrink-0" />
              Paguar
            </div>
          </div>
        )}

        {isActive ? (
          /* Cancel button — blocked if has items, 2-step confirm if empty */
          showBlocked ? (
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/20">
              <Lock size={9} className="text-amber-400 flex-shrink-0" />
              <span className="text-[9px] text-amber-400 leading-tight">Kryeni pagesën fillimisht</span>
            </div>
          ) : confirmCancel ? (
            <div className="flex gap-1">
              <button
                onClick={async (e) => { e.stopPropagation(); await onCancel(); setConfirmCancel(false) }}
                className="flex-1 py-1 text-[10px] font-bold rounded-md bg-destructive/20 text-destructive border border-destructive/30 hover:bg-destructive/30 transition-colors"
              >
                Po, anulo
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setConfirmCancel(false) }}
                className="flex-1 py-1 text-[10px] rounded-md bg-secondary/60 text-muted-foreground border border-border/30 hover:bg-secondary transition-colors"
              >
                Jo
              </button>
            </div>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation()
                if (hasItems) { setShowBlocked(true); setTimeout(() => setShowBlocked(false), 2500) }
                else setConfirmCancel(true)
              }}
              className="w-full py-1 flex items-center justify-center gap-1 text-[10px] font-medium rounded-md bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20 transition-colors"
            >
              <X size={9} />
              Anulo porosinë
            </button>
          )
        ) : (
          /* Status badge — always visible, full width */
          <div className={cn(
            'flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-semibold',
            meta.badge,
          )}>
            <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', meta.dot)} />
            {meta.label}
          </div>
        )}
      </div>

      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-background/70 flex items-center justify-center rounded-xl">
          <Loader2 size={16} className="animate-spin text-primary" />
        </div>
      )}
    </div>
  )
}

// ─── Empty state ─────────────────────────────────────────────────
function EmptyPOS({ noShift }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8 animate-fade-in">
      <div className="w-16 h-16 rounded-2xl bg-secondary/60 flex items-center justify-center mb-4">
        <ShoppingCart size={28} className="text-muted-foreground/40" />
      </div>
      <p className="text-sm font-medium text-muted-foreground mb-1">
        {noShift ? 'Nuk ka turn aktiv' : 'Zgjidh tavolinën'}
      </p>
      <p className="text-xs text-muted-foreground/60">
        {noShift
          ? 'Hapni turnin nga "Turnet" para se të filloni'
          : 'Klikoni një tavolinë të lirë ose të zënë'}
      </p>
    </div>
  )
}

// ─── Active order header ──────────────────────────────────────────
// Shows order info. For walk-in orders (no table) also shows cancel.
function OrderHeader({ order }) {
  const [confirming, setConfirming] = useState(false)
  const { cancelOrder } = useOrdersStore()
  const isWalkIn = !order.table_number

  async function handleCancel() {
    if (!confirming) { setConfirming(true); return }
    await cancelOrder(order.id)
    setConfirming(false)
  }

  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-card/60 flex-shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          {order.table_number ? (
            <span className="text-sm font-bold text-foreground">
              Tavolina {order.table_number}
            </span>
          ) : (
            <span className="text-sm font-bold text-muted-foreground">Walk-in</span>
          )}
          <span className="text-[10px] text-muted-foreground/60">#{order.id}</span>
        </div>
        {order.waiter_name && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users size={11} />
            {order.waiter_name}
          </div>
        )}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock size={11} />
          {getDuration(order.created_at)}
        </div>
      </div>

      {/* Cancel only shown in header for walk-in orders (table orders use card button) */}
      {isWalkIn && (
        confirming ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Konfirmo anulimin?</span>
            <button onClick={handleCancel} className="text-xs text-destructive border border-destructive/30 px-2 py-1 rounded-md hover:bg-destructive/10 transition-colors">
              Po, anulo
            </button>
            <button onClick={() => setConfirming(false)} className="text-xs text-muted-foreground px-2 py-1 rounded-md hover:bg-secondary/60 transition-colors">
              Jo
            </button>
          </div>
        ) : (
          <button
            onClick={handleCancel}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors px-2 py-1 rounded-md hover:bg-destructive/10"
          >
            <XCircle size={13} />
            Anulo
          </button>
        )
      )}
    </div>
  )
}

// ─── Main POS page ────────────────────────────────────────────────
export default function POS() {
  const { user } = useAuthStore()
  const { activeShift, fetchActive } = useShiftsStore()
  const {
    tables,
    fetch: fetchTables,
    startPolling,
    stopPolling,
  } = useTablesStore()
  const {
    fetchCatalog, openOrder, selectOrder, cancelOrder,
    activeOrder, isLoadingOrder,
    startPolling: startOrderPolling,
    stopPolling:  stopOrderPolling,
  } = useOrdersStore()

  const [showPayment,    setShowPayment]    = useState(false)
  const [loadingTableId, setLoadingTableId] = useState(null)
  const [dragOverId,     setDragOverId]     = useState(null)
  const dragSrcId = useRef(null)

  // Persist table order in localStorage
  const [tableOrder, setTableOrder] = useState(() => {
    try { return JSON.parse(localStorage.getItem('vizualx-table-order') ?? 'null') }
    catch { return null }
  })

  useEffect(() => {
    fetchCatalog()
    fetchActive()
    startPolling()
    startOrderPolling()
    return () => { stopPolling(); stopOrderPolling() }
  }, [])

  const noShift = activeShift === null

  // Sort tables by saved preference, then group by section
  const sections = useMemo(() => {
    const allIds = tables.map(t => t.id)
    const order = tableOrder
      ? [...new Set([...tableOrder, ...allIds])]   // merge saved + any new tables
      : null

    const sorted = order
      ? [...tables].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
      : [...tables].sort((a, b) => a.table_number - b.table_number)

    const map = {}
    for (const t of sorted) {
      const s = t.section ?? 'Tjetër'
      if (!map[s]) map[s] = []
      map[s].push(t)
    }
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]))
  }, [tables, tableOrder])

  const activeTableId = activeOrder?.table_id ?? null

  // ── Table click ──────────────────────────────────────────────────
  async function handleTableClick(table) {
    if (noShift) return
    setLoadingTableId(table.id)
    if (table.status === 'occupied' && table.order_id) {
      // Active open order → select it
      await selectOrder(table.order_id)
    } else if (table.status === 'free' || (table.status === 'occupied' && !table.order_id)) {
      // Free OR paid (customers still there, no open order) → open new order
      await openOrder({ table_id: table.id, user_id: user?.id })
      fetchTables()
    }
    setLoadingTableId(null)
  }

  // ── Drag-and-drop handlers ───────────────────────────────────────
  function handleDragStart(e, tableId) {
    dragSrcId.current = tableId
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(tableId))
  }

  function handleDragOver(e, tableId) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragSrcId.current !== tableId) setDragOverId(tableId)
  }

  function handleDragLeave() {
    setDragOverId(null)
  }

  function handleDrop(e, targetId) {
    e.preventDefault()
    setDragOverId(null)
    const srcId = dragSrcId.current
    if (!srcId || srcId === targetId) return

    const allIds = tables.map(t => t.id)
    const base = tableOrder
      ? [...new Set([...tableOrder, ...allIds])]
      : allIds.slice().sort((a, b) => {
          const ta = tables.find(t => t.id === a)
          const tb = tables.find(t => t.id === b)
          return (ta?.table_number ?? 0) - (tb?.table_number ?? 0)
        })

    const from = base.indexOf(srcId)
    const to   = base.indexOf(targetId)
    if (from === -1 || to === -1) return

    const newOrder = [...base]
    newOrder.splice(from, 1)
    newOrder.splice(to, 0, srcId)

    setTableOrder(newOrder)
    localStorage.setItem('vizualx-table-order', JSON.stringify(newOrder))
    dragSrcId.current = null
  }

  function handleDragEnd() {
    setDragOverId(null)
    dragSrcId.current = null
  }

  function handlePaymentClose() {
    setShowPayment(false)
    fetchTables()
  }

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Left: compact table panel ──────────────────────── */}
      <aside className="w-60 flex flex-col bg-card border-r border-border/50 flex-shrink-0 overflow-hidden">
        <div className="px-3 py-2.5 border-b border-border/50 flex-shrink-0">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Tavolinat
          </p>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-3">
          {sections.map(([section, sectionTables]) => (
            <div key={section}>
              <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider px-1 mb-1.5">
                {section}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {sectionTables.map(table => (
                  <TableBtn
                    key={table.id}
                    table={table}
                    isActive={table.id === activeTableId}
                    isLoading={loadingTableId === table.id}
                    isDragOver={dragOverId === table.id}
                    onClick={() => handleTableClick(table)}
                    hasItems={
                      (activeOrder?.items ?? []).filter(i => i.status !== 'cancelled').length > 0
                    }
                    onCancel={async () => {
                      if (activeOrder) {
                        const res = await cancelOrder(activeOrder.id)
                        if (res?.success !== false) fetchTables()
                      }
                    }}
                    onDragStart={(e) => handleDragStart(e, table.id)}
                    onDragOver={(e)  => handleDragOver(e, table.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e)      => handleDrop(e, table.id)}
                    onDragEnd={handleDragEnd}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* ── Right: POS builder ─────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {noShift && (
          <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex-shrink-0">
            <AlertTriangle size={14} className="text-amber-400 flex-shrink-0" />
            <span className="text-xs text-amber-400">
              Nuk ka turn aktiv. Arkëtarët/Adminët duhet të hapin turnin nga faqja "Turnet".
            </span>
          </div>
        )}

        {isLoadingOrder ? (
          <div className="flex items-center justify-center flex-1">
            <Loader2 size={24} className="animate-spin text-primary" />
          </div>
        ) : !activeOrder ? (
          <EmptyPOS noShift={noShift} />
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            <OrderHeader order={activeOrder} />
            <ProductGrid />
            <CartPanel onPay={() => setShowPayment(true)} />
          </div>
        )}
      </div>

      <PaymentModal open={showPayment} onClose={handlePaymentClose} />
    </div>
  )
}
