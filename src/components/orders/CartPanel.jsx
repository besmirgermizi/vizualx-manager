import { useState } from 'react'
import { Minus, Plus, Trash2, Tag, Loader2, Banknote } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useOrdersStore from '@/store/ordersStore'

// ─── Single cart item ─────────────────────────────────────────────
function CartItem({ item }) {
  const { updateItem, removeItem } = useOrdersStore()
  const [busy, setBusy] = useState(false)

  async function changeQty(delta) {
    setBusy(true)
    await updateItem(item.id, item.quantity + delta)
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors group">
      {/* Name + subtotal */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{item.product_name}</p>
        <p className="text-xs text-muted-foreground">
          {formatCurrency(item.unit_price)} × {item.quantity}
        </p>
      </div>

      {/* Qty controls */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          onClick={() => changeQty(-1)}
          disabled={busy}
          className="w-6 h-6 rounded-md bg-secondary/80 hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
        >
          <Minus size={10} />
        </button>
        <span className="w-6 text-center text-sm font-semibold text-foreground tabular-nums">
          {busy ? <Loader2 size={10} className="animate-spin mx-auto" /> : item.quantity}
        </span>
        <button
          onClick={() => changeQty(+1)}
          disabled={busy}
          className="w-6 h-6 rounded-md bg-secondary/80 hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
        >
          <Plus size={10} />
        </button>
      </div>

      {/* Line total */}
      <span className="text-sm font-semibold text-foreground w-16 text-right flex-shrink-0">
        {formatCurrency(item.quantity * item.unit_price)}
      </span>

      {/* Remove */}
      <button
        onClick={() => removeItem(item.id)}
        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all ml-1"
      >
        <Trash2 size={12} />
      </button>
    </div>
  )
}

// ─── Discount row ─────────────────────────────────────────────────
function DiscountRow({ discount, discount_type, onApply }) {
  const [val, setVal]   = useState(String(discount ?? 0))
  const [type, setType] = useState(discount_type ?? 'fixed')
  const [open, setOpen] = useState((discount ?? 0) > 0)

  function submit() {
    const num = parseFloat(val)
    onApply(isNaN(num) ? 0 : num, type)
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
      >
        <Tag size={11} />
        Shto zbritje
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <Tag size={11} className="text-muted-foreground flex-shrink-0" />
      <input
        type="number"
        min="0"
        value={val}
        onChange={e => setVal(e.target.value)}
        onBlur={submit}
        className="w-16 h-7 px-2 rounded-md border border-input bg-input text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      />
      <select
        value={type}
        onChange={e => { setType(e.target.value); submit() }}
        className="h-7 px-1.5 rounded-md border border-input bg-input text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <option value="fixed">L</option>
        <option value="percent">%</option>
      </select>
      <button onClick={() => { setVal('0'); setOpen(false); onApply(0, type) }}
        className="text-xs text-muted-foreground hover:text-destructive transition-colors">
        ✕
      </button>
    </div>
  )
}

// ─── Main cart panel ──────────────────────────────────────────────
export default function CartPanel({ onPay }) {
  const { activeOrder, applyDiscount } = useOrdersStore()

  if (!activeOrder) return null

  const { items = [], subtotal = 0, discount = 0, discount_type = 'fixed', discount_amount = 0, total = 0 } = activeOrder
  const hasItems = items.length > 0

  return (
    <div className="flex flex-col border-t border-border/50 bg-card/50" style={{ height: '320px' }}>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto px-3 pt-2 space-y-1">
        {!hasItems ? (
          <div className="flex items-center justify-center h-full text-xs text-muted-foreground/60">
            Kliko produktet sipër për t'i shtuar
          </div>
        ) : (
          items.map(item => <CartItem key={item.id} item={item} />)
        )}
      </div>

      {/* Footer */}
      <div className="px-3 pb-3 pt-2 border-t border-border/40 space-y-2 flex-shrink-0">
        {/* Discount */}
        <DiscountRow
          discount={discount}
          discount_type={discount_type}
          onApply={applyDiscount}
        />

        {/* Totals */}
        <div className="space-y-1 text-xs">
          {hasItems && (
            <div className="flex justify-between text-muted-foreground">
              <span>Nën-total</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
          )}
          {discount_amount > 0 && (
            <div className="flex justify-between text-green-400">
              <span>Zbritje</span>
              <span>− {formatCurrency(discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-1 border-t border-border/40">
            <span className="text-sm font-bold text-foreground">TOTAL</span>
            <span className="text-lg font-bold text-foreground">{formatCurrency(total)}</span>
          </div>
        </div>

        {/* Pay button */}
        <Button
          className="w-full h-10 text-sm font-bold gap-2"
          disabled={!hasItems}
          onClick={onPay}
        >
          <Banknote size={15} /> Paguaj {hasItems ? formatCurrency(total) : ''}
        </Button>
      </div>
    </div>
  )
}
