import { useEffect, useState } from 'react'
import {
  ShoppingCart, Clock, Users, Loader2,
  XCircle, RefreshCw, ChevronDown, AlertTriangle,
} from 'lucide-react'
import { cn, formatCurrency, getDuration } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import OrderList     from '@/components/orders/OrderList'
import ProductGrid   from '@/components/orders/ProductGrid'
import CartPanel     from '@/components/orders/CartPanel'
import PaymentModal  from '@/components/orders/PaymentModal'
import NewOrderModal from '@/components/orders/NewOrderModal'
import SquarePOS     from '@/components/orders/SquarePOS'
import useOrdersStore from '@/store/ordersStore'
import useAuthStore   from '@/store/authStore'
import useShiftsStore from '@/store/shiftsStore'

// ─── Order header bar ─────────────────────────────────────────────
function OrderHeader({ order, onCancel }) {
  const [confirming, setConfirming] = useState(false)
  const { cancelOrder, selectOrder } = useOrdersStore()

  async function handleCancel() {
    if (!confirming) { setConfirming(true); return }
    await cancelOrder(order.id)
    setConfirming(false)
  }

  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-card/60 flex-shrink-0">
      <div className="flex items-center gap-3">
        {/* Table badge */}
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

        {/* Waiter */}
        {order.waiter_name && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users size={11} />
            {order.waiter_name}
          </div>
        )}

        {/* Duration */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock size={11} />
          {getDuration(order.created_at)}
        </div>
      </div>

      {/* Cancel */}
      {confirming ? (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Konfirmo anulimin?</span>
          <button onClick={handleCancel}
            className="text-xs text-destructive border border-destructive/30 px-2 py-1 rounded-md hover:bg-destructive/10 transition-colors">
            Po, anulo
          </button>
          <button onClick={() => setConfirming(false)}
            className="text-xs text-muted-foreground px-2 py-1 rounded-md hover:bg-secondary/60 transition-colors">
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
      )}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────
function EmptyBuilder({ onNew, disabled }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
      <div className="w-16 h-16 rounded-2xl bg-secondary/60 flex items-center justify-center mb-4">
        <ShoppingCart size={28} className="text-muted-foreground/50" />
      </div>
      <p className="text-sm text-muted-foreground mb-1">Asnjë porosi e zgjedhur</p>
      <p className="text-xs text-muted-foreground/60 mb-5">
        Zgjidh nga lista ose hap një porosi të re
      </p>
      <Button size="sm" onClick={onNew} disabled={disabled} className="gap-2">
        <ShoppingCart size={14} />
        Porosi e re
      </Button>
    </div>
  )
}

// ─── Order builder (right panel) ──────────────────────────────────
function OrderBuilder({ onNew, onPay, noShift }) {
  const { activeOrder, isLoadingOrder } = useOrdersStore()

  if (isLoadingOrder) {
    return (
      <div className="flex items-center justify-center flex-1">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  if (!activeOrder) {
    return (
      <div className="flex flex-col flex-1 overflow-hidden">
        <EmptyBuilder onNew={onNew} disabled={noShift} />
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Order header */}
      <OrderHeader order={activeOrder} />

      {/* Product catalog */}
      <ProductGrid />

      {/* Cart */}
      <CartPanel onPay={onPay} />
    </div>
  )
}

// ─── Main Orders page ─────────────────────────────────────────────
export default function Orders({ defaultTableId, onOrderOpened }) {
  const { fetchCatalog, startPolling, stopPolling, fetchWaiterStats } = useOrdersStore()
  const { activeShift, fetchActive } = useShiftsStore()
  const { user } = useAuthStore()

  const [showPayment,   setShowPayment]   = useState(false)
  const [showNewOrder,  setShowNewOrder]  = useState(false)

  // Read layout preference once on mount — updated when user navigates back
  const [layout] = useState(() => localStorage.getItem('vizualx-pos-layout') ?? 'classic')

  // Init
  useEffect(() => {
    fetchCatalog()
    startPolling()
    fetchActive()
    return () => stopPolling()
  }, [])

  // Fetch + refresh waiter stats every 30s
  useEffect(() => {
    if (!user?.id) return
    fetchWaiterStats(user.id)
    const timer = setInterval(() => fetchWaiterStats(user.id), 30_000)
    return () => clearInterval(timer)
  }, [user?.id])

  // If navigated from Tables with a defaultTableId, auto-open new order modal
  useEffect(() => {
    if (defaultTableId) setShowNewOrder(true)
  }, [defaultTableId])

  const noShift = activeShift === null

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* No-shift warning banner */}
      {noShift && (
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex-shrink-0">
          <AlertTriangle size={14} className="text-amber-400 flex-shrink-0" />
          <span className="text-xs text-amber-400">
            Nuk ka turn aktiv. Arkatarët/Adminët duhet të hapin turnin nga faqja "Turnet".
          </span>
        </div>
      )}

      {layout === 'square' ? (
        /* ── Square POS layout ── */
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Order header bar (only when order is active) */}
          <ActiveOrderHeader />
          <SquarePOS
            onNew={() => setShowNewOrder(true)}
            onPay={() => setShowPayment(true)}
            noShift={noShift}
          />
        </div>
      ) : (
        /* ── Classic layout ── */
        <div className="flex flex-1 overflow-hidden">
          <OrderList onNewOrder={() => setShowNewOrder(true)} disabled={noShift} />
          <div className="flex-1 flex flex-col overflow-hidden">
            <OrderBuilder
              onNew={() => setShowNewOrder(true)}
              onPay={() => setShowPayment(true)}
              noShift={noShift}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <PaymentModal
        open={showPayment}
        onClose={() => setShowPayment(false)}
      />
      <NewOrderModal
        open={showNewOrder}
        defaultTableId={defaultTableId}
        onClose={() => {
          setShowNewOrder(false)
          onOrderOpened?.()
        }}
      />
    </div>
  )
}

// Thin header bar shown in square mode when an order is active
function ActiveOrderHeader() {
  const { activeOrder } = useOrdersStore()
  const [confirming, setConfirming] = useState(false)
  const { cancelOrder } = useOrdersStore()

  if (!activeOrder) return null

  async function handleCancel() {
    if (!confirming) { setConfirming(true); return }
    await cancelOrder(activeOrder.id)
    setConfirming(false)
  }

  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-card/60 flex-shrink-0">
      <div className="flex items-center gap-3">
        {activeOrder.table_number ? (
          <span className="text-sm font-bold text-foreground">Tavolina {activeOrder.table_number}</span>
        ) : (
          <span className="text-sm font-bold text-muted-foreground">Walk-in</span>
        )}
        <span className="text-[10px] text-muted-foreground/50">#{activeOrder.id}</span>
        {activeOrder.waiter_name && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users size={11} />{activeOrder.waiter_name}
          </span>
        )}
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock size={11} />{getDuration(activeOrder.created_at)}
        </span>
      </div>
      {confirming ? (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Konfirmo anulimin?</span>
          <button onClick={handleCancel} className="text-xs text-destructive border border-destructive/30 px-2 py-1 rounded-md hover:bg-destructive/10 transition-colors">Po, anulo</button>
          <button onClick={() => setConfirming(false)} className="text-xs text-muted-foreground px-2 py-1 rounded-md hover:bg-secondary/60 transition-colors">Jo</button>
        </div>
      ) : (
        <button onClick={handleCancel} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors px-2 py-1 rounded-md hover:bg-destructive/10">
          <XCircle size={13} /> Anulo
        </button>
      )}
    </div>
  )
}
