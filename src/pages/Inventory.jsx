import { useEffect, useState, useMemo } from 'react'
import {
  Search, X, Loader2, Pencil,
  ArrowUpCircle, ArrowDownCircle, SlidersHorizontal,
  Package, AlertTriangle, ToggleLeft, ToggleRight, Utensils,
} from 'lucide-react'
import { cn, formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useInventoryStore from '@/store/inventoryStore'
import useAuthStore      from '@/store/authStore'
import useSettingsStore  from '@/store/settingsStore'

// ─── Helpers ──────────────────────────────────────────────────────
function relativeTime(dateStr) {
  if (!dateStr) return '—'
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)   return 'Tani'
  if (m < 60)  return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24)  return `${h}h`
  const day = Math.floor(h / 24)
  if (day === 1) return 'Dje'
  if (day < 7)   return `${day}d`
  return new Date(dateStr).toLocaleDateString('sq-AL', { day: '2-digit', month: 'short' })
}

function stockStatus(stock, serve_ml = null) {
  if (stock === null) return 'unlimited'
  if (stock <= 0)     return 'out'
  const threshold  = parseInt(useSettingsStore.getState().settings?.low_stock_threshold ?? '5') || 5
  // For ml products compare in glasses, not raw ml (5ml ≠ 5 glasses)
  const comparable = serve_ml ? Math.floor(stock / serve_ml) : stock
  if (comparable <= threshold) return 'low'
  return 'ok'
}

const STATUS_LABELS = {
  unlimited: { label: 'Pa limit', cls: 'bg-secondary    text-muted-foreground' },
  out:       { label: 'Pa stok',  cls: 'bg-rose-500/15  text-rose-400'         },
  low:       { label: 'I ulët',   cls: 'bg-amber-500/15 text-amber-400'        },
  ok:        { label: 'OK',       cls: 'bg-green-500/15 text-green-400'        },
}

const TYPE_META = {
  in:   { icon: '↑', label: 'Hyrje',    cls: 'bg-green-500/15 text-green-400' },
  out:  { icon: '↓', label: 'Dalje',    cls: 'bg-rose-500/15  text-rose-400'  },
  set:  { icon: '=', label: 'Caktim',   cls: 'bg-blue-500/15  text-blue-400'  },
  sale: { icon: '↓', label: 'Shitje',   cls: 'bg-amber-500/15 text-amber-400' },
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground ' +
  'placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

// ─── Adjust modal ─────────────────────────────────────────────────
function AdjustModal({ product, onAdjust, onClose, userId }) {
  const [type,   setType]   = useState('in')
  const [qty,    setQty]    = useState('')
  const [notes,  setNotes]  = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [error,  setError]  = useState('')
  const [boxMode, setBoxMode] = useState(false)
  const [boxes,   setBoxes]   = useState('')
  const [boxSize, setBoxSize] = useState('')

  useEffect(() => {
    setType('in'); setQty(''); setNotes(''); setError('')
    setBoxMode(false); setBoxes('')
    // For ml products pre-fill with bottle_ml; for regular products with box_size
    setBoxSize(String(product?.serve_ml != null ? (product?.bottle_ml ?? '') : (product?.box_size ?? '')))
  }, [product?.id])

  if (!product) return null

  const isUnlimited  = product.stock === null
  const currentStock = product.stock ?? 0
  const boxCalcQty   = Math.floor(parseFloat(boxes) || 0) * Math.floor(parseFloat(boxSize) || 0)
  const numQty       = boxMode ? boxCalcQty : Math.max(0, parseFloat(qty) || 0)
  const isValid      = type === 'set' ? qty !== '' : numQty > 0

  const previewAfter = (() => {
    if (!boxMode && qty === '') return currentStock
    if (boxMode && boxCalcQty === 0) return currentStock
    if (type === 'in')  return currentStock + numQty
    if (type === 'out') return Math.max(0, currentStock - numQty)
    return numQty
  })()

  const previewStatus = stockStatus(previewAfter, product.serve_ml)

  async function handleSave() {
    setIsBusy(true); setError('')
    const finalNotes = notes.trim()
      || (boxMode && boxes && boxSize
        ? product.serve_ml != null
          ? `${boxes} shishe × ${boxSize}ml = ${numQty}ml`
          : `${boxes} kutia × ${boxSize} = ${numQty} copë`
        : '')
    const result = await onAdjust({ product_id: product.id, type, qty: numQty, notes: finalNotes, user_id: userId })
    setIsBusy(false)
    if (result.success) onClose()
    else setError(result.error ?? 'Gabim i panjohur')
  }

  const TYPES = [
    { id: 'in',  label: '↑ Hyrje', active: 'bg-green-500/15 border-green-500/40 text-green-400' },
    { id: 'out', label: '↓ Dalje', active: 'bg-rose-500/15  border-rose-500/40  text-rose-400'  },
    { id: 'set', label: '= Cakto', active: 'bg-blue-500/15  border-blue-500/40  text-blue-400'  },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-80 animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">Rregulo stokun</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Product info */}
        <div className="px-5 pt-4 pb-0">
          <div className="flex items-center gap-2 mb-0.5">
            {product.category_icon
              ? <span className="text-lg">{product.category_icon}</span>
              : <Utensils size={14} className="text-muted-foreground/60 flex-shrink-0" />
            }
            <span className="text-sm font-semibold text-foreground">{product.name}</span>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Stoku aktual:{' '}
            <span className="font-semibold text-foreground">
              {isUnlimited
                ? '∞ (pa limit)'
                : product.serve_ml
                  ? `${currentStock}ml (≈ ${Math.floor(currentStock / product.serve_ml)} gota)`
                  : `${currentStock} njësi`
              }
            </span>
          </p>
        </div>

        <div className="px-5 pb-0 space-y-3.5">
          {/* Type tabs */}
          <div>
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Lloji i lëvizjes</p>
            <div className="grid grid-cols-3 gap-1.5">
              {TYPES.map(t => (
                <button
                  key={t.id}
                  onClick={() => { setType(t.id); setQty(''); if (t.id !== 'in') setBoxMode(false) }}
                  className={cn(
                    'py-2 rounded-lg border text-xs font-semibold transition-all',
                    type === t.id
                      ? t.active
                      : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Copë / Arkë tabs — only for 'in' */}
          {type === 'in' && (
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Mënyra e hyrjes
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => { setBoxMode(false); setBoxes('') }}
                  className={cn(
                    'py-2 rounded-lg border text-xs font-semibold transition-all',
                    !boxMode
                      ? 'bg-green-500/15 border-green-500/40 text-green-400'
                      : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                  )}
                >
                  # Copë
                </button>
                <button
                  onClick={() => { setBoxMode(true); setBoxes('') }}
                  className={cn(
                    'py-2 rounded-lg border text-xs font-semibold transition-all',
                    boxMode
                      ? 'bg-green-500/15 border-green-500/40 text-green-400'
                      : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                  )}
                >
                  {product.serve_ml != null ? '🍾 Shishe' : '📦 Arkë/Kuti'}
                </button>
              </div>
            </div>
          )}

          {/* Quantity */}
          {boxMode ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{product.serve_ml != null ? 'ml/shishe' : 'Copë/kuti'}</p>
                  <input
                    type="number" min="1" step="1"
                    value={boxSize}
                    onChange={e => setBoxSize(e.target.value)}
                    className={inputCls}
                    placeholder="24"
                    autoFocus
                  />
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{product.serve_ml != null ? 'Nr. shishesh' : 'Nr. kutish'}</p>
                  <input
                    type="number" min="1" step="1"
                    value={boxes}
                    onChange={e => setBoxes(e.target.value)}
                    className={inputCls}
                    placeholder="1"
                  />
                </div>
              </div>
              {boxCalcQty > 0 && (
                <div className="flex items-center gap-1.5 bg-primary/8 border border-primary/20 rounded-lg px-3 py-2">
                  <span className="text-xs text-muted-foreground">=</span>
                  <span className="text-sm font-bold text-primary">{boxCalcQty}</span>
                  <span className="text-xs text-muted-foreground">
                    {product.serve_ml != null ? 'ml gjithsej' : 'copë gjithsej'}
                  </span>
                  {product.serve_ml != null && (
                    <span className="text-xs text-muted-foreground/60 ml-1">
                      (≈ {Math.floor(boxCalcQty / product.serve_ml)} gota)
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                {type === 'set'
                  ? (product.serve_ml ? 'Sasia e re (ml)' : 'Sasia e re')
                  : (product.serve_ml ? 'Sasia (ml)' : 'Sasia')}
              </p>
              <input
                type="number" min="0" step="1"
                value={qty}
                onChange={e => setQty(e.target.value)}
                className={inputCls}
                placeholder={type === 'set' ? String(currentStock) : '0'}
                autoFocus
              />
            </div>
          )}

          {/* Preview */}
          {((!boxMode && qty !== '') || (boxMode && boxCalcQty > 0)) && (
            <div className="flex items-center gap-2 bg-secondary/40 rounded-lg px-3 py-2">
              <span className="text-xs text-muted-foreground">
                {isUnlimited && type !== 'set' ? '∞' : currentStock}{product.serve_ml ? 'ml' : ''}
              </span>
              <span className="text-xs text-muted-foreground">→</span>
              <span className={cn(
                'text-sm font-bold',
                previewStatus === 'out'  ? 'text-rose-400'
                : previewStatus === 'low'  ? 'text-amber-400'
                : 'text-green-400'
              )}>
                {previewAfter}
              </span>
              <span className="text-xs text-muted-foreground">{product.serve_ml ? 'ml' : 'njësi'}</span>
              {product.serve_ml && previewAfter > 0 && (
                <span className="text-xs text-muted-foreground/50">≈{Math.floor(previewAfter / product.serve_ml)}g</span>
              )}
              <span className={cn(
                'ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-full',
                STATUS_LABELS[previewStatus].cls
              )}>
                {STATUS_LABELS[previewStatus].label}
              </span>
            </div>
          )}

          {/* Notes */}
          <div>
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Shënim (opsional)
            </p>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className={inputCls}
              placeholder="p.sh. Porosi e re, Dëmtim..."
            />
          </div>

          {/* Unlimited notice */}
          {isUnlimited && (
            <div className="flex items-start gap-2 text-[11px] text-blue-400/80 bg-blue-500/8 border border-blue-500/20 rounded-lg px-3 py-2.5">
              <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
              Caktimi i sasisë do të aktivizojë ndjekjen e stokut.
            </div>
          )}

          {error && (
            <p className="text-xs text-destructive">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 mt-3.5 border-t border-border/50">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button onClick={handleSave} disabled={!isValid || isBusy} className="flex-1" size="sm">
            {isBusy && <Loader2 size={13} className="mr-1.5 animate-spin" />}
            Ruaj
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Movement history panel ───────────────────────────────────────
function MovementPanel({ product, movements, isLoading, onClose, onOpenAdjust }) {
  const status = stockStatus(product.stock, product.serve_ml)
  const stockColorCls =
    status === 'out' ? 'text-rose-400' :
    status === 'low' ? 'text-amber-400' :
    status === 'unlimited' ? 'text-muted-foreground' : 'text-foreground'

  return (
    <aside className="relative flex flex-col w-72 bg-card border-l border-border/50 flex-shrink-0 animate-slide-up">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {product.category_icon
            ? <span className="text-base flex-shrink-0">{product.category_icon}</span>
            : <Utensils size={14} className="text-muted-foreground/60 flex-shrink-0" />
          }
          <span className="text-sm font-semibold text-foreground truncate">{product.name}</span>
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-secondary/60 transition-colors flex-shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {/* Current stock summary */}
      <div className="px-4 py-3 border-b border-border/50 flex-shrink-0">
        <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-1">
          Stoku aktual
        </p>
        <div className="flex items-end gap-2 flex-wrap">
          <span className={cn('text-3xl font-bold tabular-nums', stockColorCls)}>
            {product.stock === null ? '∞' : product.stock}
          </span>
          {product.stock !== null && (
            <span className="text-xs text-muted-foreground pb-1">
              {product.serve_ml ? 'ml' : 'njësi'}
            </span>
          )}
          {product.serve_ml && product.stock != null && product.stock > 0 && (
            <span className="text-xs text-muted-foreground/60 pb-1">
              ≈ {Math.floor(product.stock / product.serve_ml)} gota
            </span>
          )}
        </div>
        <span className={cn(
          'inline-block mt-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full',
          STATUS_LABELS[status].cls
        )}>
          {STATUS_LABELS[status].label}
        </span>
      </div>

      {/* Adjust button */}
      <div className="px-4 py-2.5 border-b border-border/50 flex-shrink-0">
        <Button size="sm" className="w-full gap-1.5" onClick={onOpenAdjust}>
          <SlidersHorizontal size={12} />
          Rregulo stokun
        </Button>
      </div>

      {/* Movement list */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 py-2.5 border-b border-border/20 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Historiku
          </p>
          {movements.length > 0 && (
            <span className="text-[10px] text-muted-foreground/50">{movements.length} hyrje</span>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={18} className="animate-spin text-primary/50" />
          </div>
        ) : movements.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Package size={28} className="text-muted-foreground/20 mb-2" />
            <p className="text-xs text-muted-foreground/50">Asnjë lëvizje e regjistruar</p>
          </div>
        ) : (
          <div>
            {movements.map(m => {
              const meta = TYPE_META[m.type] ?? TYPE_META.set
              return (
                <div
                  key={m.id}
                  className="flex items-start gap-2.5 px-4 py-2.5 border-b border-border/10 hover:bg-secondary/20 transition-colors"
                >
                  {/* Icon */}
                  <div className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[11px] font-bold mt-0.5',
                    meta.cls
                  )}>
                    {meta.icon}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-foreground">
                        {m.qty_change > 0 ? '+' : ''}{m.qty_change}{product.serve_ml ? 'ml' : ' njësi'}
                      </span>
                      <span className="text-[10px] text-muted-foreground/50 flex-shrink-0">
                        {relativeTime(m.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground/60 mt-0.5">
                      <span>{m.qty_before}</span>
                      <span>→</span>
                      <span className="font-medium text-foreground/60">{m.qty_after}</span>
                    </div>
                    {m.notes && (
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">{m.notes}</p>
                    )}
                    {m.user_name && (
                      <p className="text-[10px] text-muted-foreground/40">{m.user_name}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </aside>
  )
}

// ─── Product table row ────────────────────────────────────────────
function ProductRow({ product, maxStock, isSelected, onSelect, onOpenAdjust, onQuickAdjust, canEdit }) {
  const status     = stockStatus(product.stock, product.serve_ml)
  const isUnlimited = status === 'unlimited'
  const barPct     = isUnlimited ? 0 : Math.min(100, ((product.stock ?? 0) / Math.max(maxStock, 1)) * 100)

  const barCls =
    status === 'out' ? 'bg-rose-400' :
    status === 'low' ? 'bg-amber-400' : 'bg-green-400'

  const stockNumCls =
    status === 'out' ? 'text-rose-400' :
    status === 'low' ? 'text-amber-400' : 'text-foreground'

  return (
    <div
      onClick={onSelect}
      className={cn(
        'flex items-center gap-4 px-4 py-3 border-b border-border/20 cursor-pointer transition-colors hover:bg-secondary/20',
        isSelected && 'bg-primary/8 border-l-2 border-l-primary/60 pl-[calc(1rem-2px)]'
      )}
    >
      {/* Name + category */}
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <span className="flex-shrink-0 w-7 flex items-center justify-center">
          {product.category_icon
            ? <span className="text-lg">{product.category_icon}</span>
            : <Utensils size={14} className="text-muted-foreground/50" />
          }
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{product.name}</p>
          <p className="text-[11px] text-muted-foreground/70 truncate">
            {product.category_name ?? 'Pa kategori'}
          </p>
        </div>
      </div>

      {/* Stock bar */}
      <div className="w-36 flex-shrink-0 hidden md:block">
        {isUnlimited ? (
          <span className="text-lg font-mono text-muted-foreground/40">∞</span>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-1">
                <span className={cn('text-sm font-bold tabular-nums', stockNumCls)}>
                  {product.stock}
                </span>
                <span className="text-[10px] text-muted-foreground/40">
                  {product.serve_ml ? 'ml' : 'njësi'}
                </span>
              </div>
              {product.serve_ml && (product.stock ?? 0) > 0 && (
                <span className="text-[10px] text-muted-foreground/50">
                  ≈{Math.floor((product.stock ?? 0) / product.serve_ml)}g
                </span>
              )}
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', barCls)}
                style={{ width: `${barPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Status badge */}
      <div className="w-20 flex-shrink-0">
        <span className={cn(
          'inline-block text-[10px] font-medium px-2 py-0.5 rounded-full',
          STATUS_LABELS[status].cls
        )}>
          {STATUS_LABELS[status].label}
        </span>
      </div>

      {/* Actions */}
      {canEdit && (
        <div className="flex items-center gap-1 flex-shrink-0">
          {!isUnlimited && (
            <>
              <button
                onClick={e => { e.stopPropagation(); onQuickAdjust('out') }}
                title="Hiq 1 njësi"
                className="w-6 h-6 rounded border border-border/40 flex items-center justify-center text-muted-foreground hover:text-rose-400 hover:border-rose-500/40 transition-colors text-sm font-bold"
              >
                −
              </button>
              <button
                onClick={e => { e.stopPropagation(); onQuickAdjust('in') }}
                title="Shto 1 njësi"
                className="w-6 h-6 rounded border border-border/40 flex items-center justify-center text-muted-foreground hover:text-green-400 hover:border-green-500/40 transition-colors text-sm font-bold"
              >
                +
              </button>
            </>
          )}
          <button
            onClick={e => { e.stopPropagation(); onOpenAdjust() }}
            className="h-6 px-2 text-xs rounded border border-border/40 text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors whitespace-nowrap"
          >
            Rregulo
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────────
function TableSkeleton() {
  return (
    <div>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-border/20">
          <div className="w-7 h-7 rounded-lg bg-secondary/60 animate-pulse flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 bg-secondary/60 animate-pulse rounded w-1/3" />
            <div className="h-2.5 bg-secondary/40 animate-pulse rounded w-1/5" />
          </div>
          <div className="w-36 h-6 bg-secondary/40 animate-pulse rounded hidden md:block" />
          <div className="w-16 h-5 bg-secondary/30 animate-pulse rounded-full" />
        </div>
      ))}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Inventory() {
  const {
    products, movements, selectedId,
    isLoading, isLoadingMov,
    fetchProducts, selectProduct, adjust,
  } = useInventoryStore()
  const { user, hasRole } = useAuthStore()

  const [search,       setSearch]       = useState('')
  const [catFilter,    setCatFilter]    = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [adjustTarget, setAdjustTarget] = useState(null) // product to adjust

  useEffect(() => { fetchProducts() }, [])

  const canEdit = hasRole('cashier')

  // Stats
  const stats = useMemo(() => ({
    ok:        products.filter(p => stockStatus(p.stock, p.serve_ml) === 'ok').length,
    low:       products.filter(p => stockStatus(p.stock, p.serve_ml) === 'low').length,
    out:       products.filter(p => stockStatus(p.stock, p.serve_ml) === 'out').length,
    unlimited: products.filter(p => stockStatus(p.stock, p.serve_ml) === 'unlimited').length,
  }), [products])

  // Category list derived from products
  const categories = useMemo(() => {
    const seen = new Set()
    return products.reduce((acc, p) => {
      if (p.category_id && !seen.has(p.category_id)) {
        seen.add(p.category_id)
        acc.push({ id: p.category_id, name: p.category_name, icon: p.category_icon })
      }
      return acc
    }, [])
  }, [products])

  // Filtered list
  const filtered = useMemo(() => {
    let list = products
    if (catFilter !== 'all')
      list = list.filter(p => p.category_id === catFilter)
    if (statusFilter !== 'all')
      list = list.filter(p => stockStatus(p.stock, p.serve_ml) === statusFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(q))
    }
    return list
  }, [products, catFilter, statusFilter, search])

  // Max tracked stock for bar scaling
  const maxStock = useMemo(() => {
    const nums = products.filter(p => p.stock !== null).map(p => p.stock ?? 0)
    return Math.max(...nums, 1)
  }, [products])

  const selectedProduct = products.find(p => p.id === selectedId) ?? null

  async function quickAdjust(product, type) {
    await adjust({ product_id: product.id, type, qty: 1, notes: '', user_id: user?.id })
  }

  const STATUS_FILTERS = [
    { id: 'all',       label: 'Të gjitha'  },
    { id: 'ok',        label: `OK (${stats.ok})`               },
    { id: 'low',       label: `Të ulëta (${stats.low})`        },
    { id: 'out',       label: `Pa stok (${stats.out})`         },
    { id: 'unlimited', label: `Pa limit (${stats.unlimited})`  },
  ]

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Main area ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/50 flex-shrink-0 flex-wrap gap-y-2">
          {/* Search */}
          <div className="relative w-52">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Kërko produkt..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-border/50 bg-secondary/50 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50"
            />
          </div>

          {/* Category filter */}
          <select
            value={catFilter}
            onChange={e => setCatFilter(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
            className="h-8 rounded-lg border border-border/50 bg-secondary/50 text-xs text-foreground px-2 focus:outline-none focus:border-primary/50 [color-scheme:dark]"
          >
            <option value="all">Të gjitha kategoritë</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>

          {/* Status filter */}
          <div className="flex items-center gap-0.5 bg-secondary/50 rounded-lg p-0.5 border border-border/50">
            {STATUS_FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                  statusFilter === f.id
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span className="ml-auto text-xs text-muted-foreground/50">{filtered.length} produkte</span>
        </div>

        {/* Stats pills */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border/30 flex-shrink-0">
          {[
            { label: 'OK',        val: stats.ok,        cls: 'border-green-500/25  bg-green-500/8   text-green-400'  },
            { label: 'Të ulëta',  val: stats.low,       cls: 'border-amber-500/25  bg-amber-500/8   text-amber-400'  },
            { label: 'Pa stok',   val: stats.out,       cls: 'border-rose-500/25   bg-rose-500/8    text-rose-400'   },
            { label: 'Pa limit',  val: stats.unlimited, cls: 'border-border/40     bg-secondary/60  text-muted-foreground' },
          ].map(s => (
            <div key={s.label} className={cn('flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border', s.cls)}>
              <span>{s.label}</span>
              <span className="font-bold">{s.val}</span>
            </div>
          ))}
        </div>

        {/* Table header */}
        <div className="flex items-center gap-4 px-4 py-2 border-b border-border/30 bg-secondary/20 flex-shrink-0">
          <div className="flex-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Produkti</div>
          <div className="w-36 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider hidden md:block">Stoku</div>
          <div className="w-20 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Statusi</div>
          {canEdit && <div className="w-28 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Veprime</div>}
        </div>

        {/* Product rows */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <TableSkeleton />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-20 text-center">
              <Package size={36} className="text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">Asnjë produkt i gjetur</p>
            </div>
          ) : (
            filtered.map(product => (
              <ProductRow
                key={product.id}
                product={product}
                maxStock={maxStock}
                isSelected={product.id === selectedId}
                canEdit={canEdit}
                onSelect={() => selectProduct(product.id === selectedId ? null : product.id)}
                onOpenAdjust={() => setAdjustTarget(product)}
                onQuickAdjust={type => quickAdjust(product, type)}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Movement history panel ───────────────────────────── */}
      {selectedProduct && (
        <MovementPanel
          product={selectedProduct}
          movements={movements}
          isLoading={isLoadingMov}
          onClose={() => selectProduct(null)}
          onOpenAdjust={() => setAdjustTarget(selectedProduct)}
        />
      )}

      {/* ── Adjust modal ─────────────────────────────────────── */}
      {adjustTarget && (
        <AdjustModal
          product={adjustTarget}
          userId={user?.id}
          onAdjust={adjust}
          onClose={() => setAdjustTarget(null)}
        />
      )}
    </div>
  )
}
