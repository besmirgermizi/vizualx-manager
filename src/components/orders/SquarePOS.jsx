import { useState, useMemo } from 'react'
import {
  Minus, Plus, Trash2, Tag, Banknote, Loader2,
  ShoppingCart, Search, TrendingUp,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useOrdersStore from '@/store/ordersStore'

// ─── Category tab ─────────────────────────────────────────────────
function CatTab({ category, active, count, onClick }) {
  const color = category.color ?? '#3b82f6'
  return (
    <button
      onClick={onClick}
      style={active ? { backgroundColor: `${color}22`, borderColor: `${color}55`, color } : {}}
      className={cn(
        'flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold',
        'transition-all flex-shrink-0 whitespace-nowrap',
        active
          ? 'shadow-sm'
          : 'border-border/40 text-muted-foreground hover:text-foreground hover:bg-secondary/50'
      )}
    >
      {category.icon && <span className="text-base leading-none">{category.icon}</span>}
      <span>{category.name}</span>
      {count != null && (
        <span className={cn(
          'text-[10px] font-bold rounded-full px-1.5 min-w-[18px] text-center',
          active ? 'bg-white/20' : 'bg-secondary text-muted-foreground'
        )}>
          {count}
        </span>
      )}
    </button>
  )
}

// ─── Big square product tile ──────────────────────────────────────
function ProductTile({ product, icon, onAdd }) {
  const [flash, setFlash] = useState(false)

  function handleTap() {
    setFlash(true)
    onAdd(product)
    setTimeout(() => setFlash(false), 160)
  }

  return (
    <button
      onClick={handleTap}
      className={cn(
        'flex flex-col items-center justify-between gap-2 p-4 rounded-2xl border text-center',
        'bg-card border-border/40 transition-all select-none',
        'hover:border-primary/50 hover:bg-primary/5 hover:shadow-md active:scale-95',
        flash && 'scale-95 border-primary/70 bg-primary/10'
      )}
    >
      {/* Icon */}
      <span className="text-4xl leading-none mt-1" aria-hidden>
        {icon || '🍽️'}
      </span>

      {/* Name */}
      <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2 w-full px-1">
        {product.name}
      </p>

      {/* Price */}
      <p className="text-base font-bold text-primary mt-auto">
        {formatCurrency(product.price)}
      </p>
    </button>
  )
}

// ─── Cart item — touch-friendly ───────────────────────────────────
function SqCartItem({ item }) {
  const { updateItem, removeItem } = useOrdersStore()
  const [busy, setBusy] = useState(false)

  async function changeQty(delta) {
    setBusy(true)
    await updateItem(item.id, item.quantity + delta)
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-secondary/40 border border-border/30 group">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">{item.product_name}</p>
        <p className="text-xs text-muted-foreground">
          {formatCurrency(item.unit_price)} × {item.quantity}
        </p>
      </div>

      {/* +/− controls — bigger hit targets for touch */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          onClick={() => changeQty(-1)}
          disabled={busy}
          className="w-8 h-8 rounded-lg bg-secondary border border-border/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors disabled:opacity-40"
        >
          <Minus size={13} />
        </button>
        <span className="w-7 text-center text-sm font-bold text-foreground tabular-nums">
          {busy ? <Loader2 size={12} className="animate-spin mx-auto" /> : item.quantity}
        </span>
        <button
          onClick={() => changeQty(+1)}
          disabled={busy}
          className="w-8 h-8 rounded-lg bg-secondary border border-border/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors disabled:opacity-40"
        >
          <Plus size={13} />
        </button>
      </div>

      <span className="w-16 text-right text-sm font-semibold text-foreground flex-shrink-0">
        {formatCurrency(item.quantity * item.unit_price)}
      </span>

      <button
        onClick={() => removeItem(item.id)}
        className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center text-muted-foreground hover:text-destructive transition-all"
      >
        <Trash2 size={13} />
      </button>
    </div>
  )
}

// ─── Right-side cart panel ────────────────────────────────────────
function SqCart({ onPay }) {
  const { activeOrder, applyDiscount, waiterStats } = useOrdersStore()
  const [discOpen, setDiscOpen] = useState(false)
  const [discVal,  setDiscVal]  = useState('0')
  const [discType, setDiscType] = useState('fixed')

  const order = activeOrder
  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-6">
        <ShoppingCart size={36} className="text-muted-foreground/20 mb-3" />
        <p className="text-sm text-muted-foreground/60">Kliko produktet<br/>për t'i shtuar</p>
      </div>
    )
  }

  const { items = [], subtotal = 0, discount_amount = 0, total = 0, discount = 0 } = order
  const hasItems = items.filter(i => i.status !== 'cancelled').length > 0

  function submitDiscount() {
    const n = parseFloat(discVal)
    applyDiscount(isNaN(n) ? 0 : n, discType)
  }

  return (
    <div className="flex flex-col h-full">

      {/* Xhiro sot banner */}
      {waiterStats != null && (
        <div className="flex items-center justify-between px-3 py-2 bg-primary/5 border-b border-primary/10 flex-shrink-0">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <TrendingUp size={11} className="text-primary" />
            Xhiro sot
          </span>
          <span className="text-sm font-bold text-primary">{formatCurrency(waiterStats.today_revenue)}</span>
        </div>
      )}

      {/* Items list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {!hasItems ? (
          <div className="flex items-center justify-center h-full text-xs text-muted-foreground/50 text-center py-8">
            Kliko produktet<br/>për t'i shtuar
          </div>
        ) : (
          items
            .filter(i => i.status !== 'cancelled')
            .map(item => <SqCartItem key={item.id} item={item} />)
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-border/50 space-y-3 flex-shrink-0">

        {/* Discount row */}
        {(discOpen || discount > 0) ? (
          <div className="flex items-center gap-2">
            <Tag size={12} className="text-muted-foreground flex-shrink-0" />
            <input
              type="number" min="0"
              value={discVal}
              onChange={e => setDiscVal(e.target.value)}
              onBlur={submitDiscount}
              className="w-16 h-8 px-2 rounded-lg border border-input bg-input text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <select
              value={discType}
              onChange={e => { setDiscType(e.target.value); submitDiscount() }}
              className="h-8 px-2 rounded-lg border border-input bg-input text-xs text-foreground focus:outline-none"
            >
              <option value="fixed">L</option>
              <option value="percent">%</option>
            </select>
            <button
              onClick={() => { setDiscVal('0'); setDiscOpen(false); applyDiscount(0, discType) }}
              className="text-xs text-muted-foreground hover:text-destructive transition-colors"
            >✕</button>
          </div>
        ) : (
          <button
            onClick={() => setDiscOpen(true)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Tag size={11} /> Shto zbritje
          </button>
        )}

        {/* Totals */}
        <div className="space-y-1 text-sm">
          {hasItems && discount_amount > 0 && (
            <>
              <div className="flex justify-between text-muted-foreground">
                <span>Nën-total</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-green-400">
                <span>Zbritje</span>
                <span>−{formatCurrency(discount_amount)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between items-center pt-1 border-t border-border/50">
            <span className="text-sm font-bold text-foreground">TOTAL</span>
            <span className="text-2xl font-bold text-foreground">{formatCurrency(total)}</span>
          </div>
        </div>

        {/* Pay button — oversized for touch */}
        <Button
          className="w-full h-14 text-base font-bold gap-2 rounded-xl"
          disabled={!hasItems}
          onClick={onPay}
        >
          <Banknote size={18} />
          Paguaj {hasItems ? formatCurrency(total) : ''}
        </Button>
      </div>
    </div>
  )
}

// ─── Empty state (no active order) ───────────────────────────────
function SqEmpty({ onNew, disabled }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
      <div className="w-20 h-20 rounded-3xl bg-secondary/60 flex items-center justify-center mb-5">
        <ShoppingCart size={36} className="text-muted-foreground/40" />
      </div>
      <p className="text-base font-semibold text-foreground mb-1">Asnjë porosi aktive</p>
      <p className="text-sm text-muted-foreground/70 mb-6">Hap një porosi të re për të filluar</p>
      <Button size="lg" onClick={onNew} disabled={disabled} className="gap-2 px-8 h-12 rounded-xl text-base">
        <ShoppingCart size={16} />
        Porosi e re
      </Button>
    </div>
  )
}

// ─── Main Square POS layout ───────────────────────────────────────
export default function SquarePOS({ onNew, onPay, noShift }) {
  const { products, categories, isLoadingCatalog, addItem, activeOrder, isLoadingOrder } = useOrdersStore()
  const [activeCatId, setActiveCatId] = useState('all')
  const [search,      setSearch]      = useState('')

  // Map category id → emoji icon
  const catIconMap = useMemo(() => {
    const m = {}
    categories.forEach(c => { m[c.id] = c.icon })
    return m
  }, [categories])

  const productsByCat = useMemo(() => {
    const m = {}
    for (const p of products) {
      const cid = p.category_id ?? 0
      if (!m[cid]) m[cid] = []
      m[cid].push(p)
    }
    return m
  }, [products])

  const filtered = useMemo(() => {
    let list = activeCatId === 'all' ? products : (productsByCat[activeCatId] ?? [])
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(q))
    }
    return list
  }, [products, productsByCat, activeCatId, search])

  function handleAdd(product) {
    addItem({ product_id: product.id, quantity: 1, unit_price: product.price })
  }

  // No order open → centered empty state
  if (isLoadingOrder) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  if (!activeOrder) {
    return <SqEmpty onNew={onNew} disabled={noShift} />
  }

  return (
    <div className="flex flex-1 overflow-hidden">

      {/* ── Left: catalog ── */}
      <div className="flex flex-col flex-1 overflow-hidden">

        {/* Search */}
        <div className="px-4 pt-3 pb-2 flex-shrink-0">
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Kërko produkt..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-input bg-input text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {/* Category tabs — horizontal scroll, no wrap */}
        <div className="flex gap-2 px-4 pb-3 overflow-x-auto flex-shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CatTab
            category={{ icon: null, name: 'Të gjitha', color: '#3b82f6' }}
            active={activeCatId === 'all'}
            count={products.length}
            onClick={() => setActiveCatId('all')}
          />
          {categories.map(cat => (
            <CatTab
              key={cat.id}
              category={cat}
              active={activeCatId === cat.id}
              count={productsByCat[cat.id]?.length ?? 0}
              onClick={() => setActiveCatId(cat.id)}
            />
          ))}
        </div>

        {/* Product grid */}
        {isLoadingCatalog ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 size={26} className="animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
            {search ? `Asnjë rezultat për "${search}"` : 'Asnjë produkt'}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))' }}
            >
              {filtered.map(p => (
                <ProductTile
                  key={p.id}
                  product={p}
                  icon={catIconMap[p.category_id]}
                  onAdd={handleAdd}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Right: cart ── */}
      <div className="w-[300px] flex-shrink-0 flex flex-col bg-card/40 border-l border-border/50">
        <SqCart onPay={onPay} />
      </div>
    </div>
  )
}
