import { useMemo } from 'react'
import { ShoppingCart, Clock, ChevronRight, Loader2, TrendingUp } from 'lucide-react'
import { cn, formatCurrency, getDuration } from '@/lib/utils'
import useOrdersStore from '@/store/ordersStore'

// ─── Single order row ─────────────────────────────────────────────
function OrderRow({ order, isSelected, onClick }) {
  const isWalkIn = !order.table_id

  // Compute display total (with discount)
  const discountAmt = order.discount_type === 'percent'
    ? order.subtotal * (order.discount ?? 0) / 100
    : (order.discount ?? 0)
  const total = Math.max(0, order.subtotal - discountAmt)

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left px-3 py-3 rounded-lg border transition-all',
        'hover:bg-secondary/40',
        isSelected
          ? 'bg-primary/10 border-primary/30 ring-1 ring-primary/20'
          : 'bg-card/60 border-border/40 hover:border-border'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {/* Left: table + waiter */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {isWalkIn ? (
              <span className="text-xs font-bold text-muted-foreground bg-secondary/70 px-1.5 py-0.5 rounded">
                Walk-in
              </span>
            ) : (
              <span className="text-sm font-bold text-foreground">
                T.{order.table_number}
              </span>
            )}
            <span className="text-[10px] text-muted-foreground/60">#{order.id}</span>
          </div>
          {order.waiter_name && (
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{order.waiter_name}</p>
          )}
        </div>

        {/* Right: total + chevron */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <div className="text-right">
            <p className="text-sm font-semibold text-foreground">{formatCurrency(total)}</p>
            <p className="text-[10px] text-muted-foreground">{order.items_count} art.</p>
          </div>
          <ChevronRight size={14} className={cn('text-muted-foreground/40 transition-colors', isSelected && 'text-primary')} />
        </div>
      </div>

      {/* Duration */}
      <div className="flex items-center gap-1 mt-1.5 text-[10px] text-muted-foreground/60">
        <Clock size={9} />
        <span>{getDuration(order.created_at)}</span>
      </div>
    </button>
  )
}

// ─── Stats bar ────────────────────────────────────────────────────
function StatsBar({ orders, waiterStats }) {
  const openTotal = useMemo(
    () => orders.reduce((s, o) => {
      const disc = o.discount_type === 'percent'
        ? o.subtotal * (o.discount ?? 0) / 100 : (o.discount ?? 0)
      return s + Math.max(0, o.subtotal - disc)
    }, 0),
    [orders]
  )
  return (
    <div className="border-b border-border/50 flex-shrink-0">
      {/* Open orders row */}
      <div className="px-3 py-1.5 flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">{orders.length}</span> hapur
        </span>
        <span className="font-semibold text-foreground">{formatCurrency(openTotal)}</span>
      </div>
      {/* Waiter xhiro row */}
      {waiterStats != null && (
        <div className="px-3 py-1.5 flex items-center justify-between text-[11px] bg-primary/5 border-t border-primary/10">
          <span className="flex items-center gap-1 text-muted-foreground">
            <TrendingUp size={10} className="text-primary" />
            Xhiro sot
          </span>
          <span className="font-bold text-primary">{formatCurrency(waiterStats.today_revenue)}</span>
        </div>
      )}
    </div>
  )
}

// ─── Main list panel ──────────────────────────────────────────────
export default function OrderList({ onNewOrder, disabled }) {
  const { openOrders, selectedOrderId, isLoadingOrders, selectOrder, waiterStats } = useOrdersStore()

  return (
    <div className="flex flex-col h-full w-64 flex-shrink-0 border-r border-border/50 bg-card/30">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/50">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Porositë
        </span>
        {isLoadingOrders && <Loader2 size={12} className="animate-spin text-muted-foreground" />}
      </div>

      {/* Stats — always shown so xhiro sot is visible even with 0 open orders */}
      <StatsBar orders={openOrders} waiterStats={waiterStats} />

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {openOrders.length === 0 && !isLoadingOrders ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-center px-4">
            <div className="w-10 h-10 rounded-full bg-secondary/60 flex items-center justify-center mb-2">
              <ShoppingCart size={18} className="text-muted-foreground/50" />
            </div>
            <p className="text-xs text-muted-foreground">Asnjë porosi aktive</p>
          </div>
        ) : (
          openOrders.map(order => (
            <OrderRow
              key={order.id}
              order={order}
              isSelected={order.id === selectedOrderId}
              onClick={() => selectOrder(order.id === selectedOrderId ? null : order.id)}
            />
          ))
        )}
      </div>

      {/* New order button */}
      <div className="p-2 border-t border-border/50">
        <button
          onClick={onNewOrder}
          disabled={disabled}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold text-primary border border-primary/30 bg-primary/8 hover:bg-primary/15 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ShoppingCart size={13} />
          + Porosi e re
        </button>
      </div>
    </div>
  )
}
