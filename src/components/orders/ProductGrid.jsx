import { useState, useMemo, useEffect } from 'react'
import { Search, Loader2, Flame } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import useOrdersStore from '@/store/ordersStore'

// ─── Category pill ────────────────────────────────────────────────
function CatPill({ category, active, count, onClick }) {
  // Use category color (hex) for tinting active state
  const color = category.color ?? '#3b82f6'

  return (
    <button
      onClick={onClick}
      style={active ? {
        backgroundColor: `${color}22`,
        borderColor:     `${color}66`,
        color:           color,
      } : {}}
      className={cn(
        'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all flex-shrink-0 border',
        active
          ? 'shadow-sm'
          : 'border-border/40 text-muted-foreground hover:text-foreground hover:bg-secondary/60 hover:border-border/70'
      )}
    >
      {category.icon && <span className="text-base leading-none">{category.icon}</span>}
      <span className="whitespace-nowrap">{category.name}</span>
      {count > 0 && (
        <span className={cn(
          'text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center',
          active ? 'bg-white/20' : 'bg-secondary text-muted-foreground'
        )}>
          {count}
        </span>
      )}
    </button>
  )
}

// ─── Product card ─────────────────────────────────────────────────
function ProductCard({ product, popularityScore, onAdd }) {
  const [pressed, setPressed] = useState(false)

  function handleClick() {
    setPressed(true)
    onAdd(product)
    setTimeout(() => setPressed(false), 180)
  }

  return (
    <button
      onClick={handleClick}
      className={cn(
        'flex flex-col justify-between p-3 rounded-xl border text-left transition-all',
        'bg-card border-border/40',
        'hover:border-primary/40 hover:bg-primary/5',
        'active:scale-95',
        pressed && 'scale-95 border-primary/60 bg-primary/10'
      )}
    >
      {/* Hot badge for very popular products */}
      {popularityScore >= 10 && (
        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-orange-400 mb-1 leading-none">
          <Flame size={9} />
          Popullar
        </span>
      )}
      <p className="text-sm font-medium text-foreground leading-tight line-clamp-2 mb-2">
        {product.name}
      </p>
      <p className="text-sm font-bold text-primary">{formatCurrency(product.price)}</p>
    </button>
  )
}

// ─── Main grid ────────────────────────────────────────────────────
export default function ProductGrid() {
  const { products, categories, isLoadingCatalog, addItem } = useOrdersStore()
  const [activeCatId,    setActiveCatId]    = useState('all')
  const [search,         setSearch]         = useState('')
  const [popularityMap,  setPopularityMap]  = useState({})

  // Fetch all-time product popularity once (reuses existing reports endpoint)
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    window.api.reports
      .getTopProducts({ from: '2000-01-01', to: today, limit: 9999 })
      .then(rows => {
        const map = {}
        rows.forEach(r => { map[r.id] = r.qty_sold ?? 0 })
        setPopularityMap(map)
      })
      .catch(() => {})
  }, [])

  const productsByCat = useMemo(() => {
    const map = {}
    for (const p of products) {
      const cid = p.category_id ?? 0
      if (!map[cid]) map[cid] = []
      map[cid].push(p)
    }
    return map
  }, [products])

  // Sort by popularity (desc), then by sort_order as tiebreaker
  const filtered = useMemo(() => {
    let list = activeCatId === 'all' ? products : (productsByCat[activeCatId] ?? [])
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(q))
    }
    return [...list].sort((a, b) => {
      const pa = popularityMap[a.id] ?? 0
      const pb = popularityMap[b.id] ?? 0
      if (pb !== pa) return pb - pa
      return (a.sort_order ?? 0) - (b.sort_order ?? 0)
    })
  }, [products, productsByCat, activeCatId, search, popularityMap])

  function handleAdd(product) {
    addItem({ product_id: product.id, quantity: 1, unit_price: product.price })
  }

  if (isLoadingCatalog) {
    return (
      <div className="flex items-center justify-center flex-1">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">

      {/* Search */}
      <div className="px-3 pt-3 pb-2 flex-shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Kërko produkt..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-input bg-input text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {/* Category pills — wrap layout, always fully visible */}
      <div className="flex flex-wrap gap-1.5 px-3 pb-2.5 flex-shrink-0">
        <CatPill
          category={{ icon: null, name: 'Të gjitha', color: '#3b82f6' }}
          active={activeCatId === 'all'}
          count={products.length}
          onClick={() => setActiveCatId('all')}
        />
        {categories.map(cat => (
          <CatPill
            key={cat.id}
            category={cat}
            active={activeCatId === cat.id}
            count={productsByCat[cat.id]?.length ?? 0}
            onClick={() => setActiveCatId(cat.id)}
          />
        ))}
      </div>

      {/* Product grid */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-10">
            <p className="text-sm text-muted-foreground">
              {search ? `Asnjë rezultat për "${search}"` : 'Asnjë produkt'}
            </p>
          </div>
        ) : (
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}
          >
            {filtered.map(p => (
              <ProductCard
                key={p.id}
                product={p}
                popularityScore={popularityMap[p.id] ?? 0}
                onAdd={handleAdd}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
