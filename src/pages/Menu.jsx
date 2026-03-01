import { useEffect, useState, useMemo } from 'react'
import {
  Plus, Search, Pencil, Eye, EyeOff,
  X, Loader2, ToggleLeft, ToggleRight, Trash2, AlertTriangle, Utensils,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useMenuStore  from '@/store/menuStore'
import useAuthStore  from '@/store/authStore'

// ─── Colour presets for categories ───────────────────────────────
const CAT_COLORS = [
  '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#8b5cf6',
  '#3b82f6', '#06b6d4', '#f97316', '#84cc16', '#6366f1',
]

// ─── Input helper ─────────────────────────────────────────────────
function Field({ label, children }) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {label}
      </p>
      {children}
    </div>
  )
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

// ─── Product modal ────────────────────────────────────────────────
function ProductModal({ open, product, categories, onSave, onClose }) {
  const blank = { name: '', price: '', description: '', category_id: '', is_active: 1, sort_order: 0, box_size: '', serve_ml: '', bottle_ml: '' }
  const [form, setForm]   = useState(blank)
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(product ? {
      name:        product.name,
      price:       product.price,
      description: product.description ?? '',
      category_id: product.category_id ?? '',
      is_active:   product.is_active,
      sort_order:  product.sort_order ?? 0,
      box_size:    product.box_size  ?? '',
      serve_ml:    product.serve_ml  ?? '',
      bottle_ml:   product.bottle_ml ?? '',
    } : blank)
  }, [open, product])

  if (!open) return null

  const isValid = form.name.trim() !== '' && form.price !== '' && parseFloat(form.price) >= 0

  async function handleSave() {
    setIsBusy(true)
    await onSave({
      ...(product?.id ? { id: product.id } : {}),
      name:        form.name.trim(),
      price:       parseFloat(form.price) || 0,
      description: form.description.trim(),
      category_id: form.category_id ? parseInt(form.category_id) : null,
      is_active:   form.is_active ? 1 : 0,
      sort_order:  parseInt(form.sort_order) || 0,
      box_size:    form.box_size  !== '' ? parseInt(form.box_size)   : null,
      serve_ml:    form.serve_ml  !== '' ? parseFloat(form.serve_ml)  : null,
      bottle_ml:   form.bottle_ml !== '' ? parseFloat(form.bottle_ml) : null,
    })
    setIsBusy(false)
    onClose()
  }

  const upd = (key, val) => setForm(f => ({ ...f, [key]: val }))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-96 animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">
            {product ? 'Ndrysho produktin' : 'Produkt i ri'}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
          <Field label="Emri *">
            <input
              className={inputCls}
              placeholder="p.sh. Birrë Korca"
              value={form.name}
              onChange={e => upd('name', e.target.value)}
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Çmimi (L) *">
              <input
                type="number"
                min="0"
                step="10"
                className={inputCls}
                placeholder="0"
                value={form.price}
                onChange={e => upd('price', e.target.value)}
              />
            </Field>
            <Field label="Renditja">
              <input
                type="number"
                min="0"
                className={inputCls}
                placeholder="0"
                value={form.sort_order}
                onChange={e => upd('sort_order', e.target.value)}
              />
            </Field>
          </div>

          <Field label="Kategoria">
            <select
              className={cn(inputCls, 'cursor-pointer [color-scheme:dark]')}
              value={form.category_id}
              onChange={e => upd('category_id', e.target.value)}
            >
              <option value="">Pa kategori</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </Field>

          <Field label="Përshkrim (opsional)">
            <textarea
              className={cn(inputCls, 'resize-none')}
              placeholder="Përshkrim i shkurtër..."
              rows={2}
              value={form.description}
              onChange={e => upd('description', e.target.value)}
            />
          </Field>

          <Field label="Copë për kuti/arkë (opsional)">
            <div className="relative">
              <input
                type="number" min="1" step="1"
                className={inputCls}
                placeholder="p.sh. 24  (lini bosh nëse nuk aplikohet)"
                value={form.box_size}
                onChange={e => upd('box_size', e.target.value)}
              />
              {form.box_size && parseInt(form.box_size) > 0 && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
                  copë/kuti
                </span>
              )}
            </div>
          </Field>

          {/* ml tracking — for drinks sold by the glass */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sasi/shërbim (ml)">
              <div className="relative">
                <input
                  type="number" min="1" step="1"
                  className={inputCls}
                  placeholder="p.sh. 40"
                  value={form.serve_ml}
                  onChange={e => upd('serve_ml', e.target.value)}
                />
                {form.serve_ml && parseFloat(form.serve_ml) > 0 && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">ml</span>
                )}
              </div>
            </Field>
            <Field label="ml/shishe (opsional)">
              <div className="relative">
                <input
                  type="number" min="1" step="1"
                  className={inputCls}
                  placeholder="p.sh. 700"
                  value={form.bottle_ml}
                  onChange={e => upd('bottle_ml', e.target.value)}
                />
                {form.bottle_ml && parseFloat(form.bottle_ml) > 0 && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">ml</span>
                )}
              </div>
            </Field>
          </div>
          {(form.serve_ml || form.bottle_ml) && (
            <div className="text-[11px] text-blue-400/80 bg-blue-500/8 border border-blue-500/20 rounded-lg px-3 py-2 space-y-0.5">
              <p>Stoku mbahet në <strong>ml</strong>. Çdo shitje zbret <strong>{form.serve_ml || '?'}ml</strong> automatikisht.</p>
              {form.serve_ml && form.bottle_ml && parseFloat(form.serve_ml) > 0 && (
                <p>1 shishe ({form.bottle_ml}ml) = <strong>{Math.floor(parseFloat(form.bottle_ml) / parseFloat(form.serve_ml))} gota</strong></p>
              )}
            </div>
          )}

          {/* Active toggle */}
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-foreground">Aktiv në meny</span>
            <button
              onClick={() => upd('is_active', form.is_active ? 0 : 1)}
              className="transition-colors"
            >
              {form.is_active
                ? <ToggleRight size={28} className="text-primary" />
                : <ToggleLeft  size={28} className="text-muted-foreground/40" />
              }
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 border-t border-border/50">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button
            onClick={handleSave}
            disabled={!isValid || isBusy}
            className="flex-1" size="sm"
          >
            {isBusy && <Loader2 size={13} className="mr-1.5 animate-spin" />}
            Ruaj
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Category modal ───────────────────────────────────────────────
function CategoryModal({ open, category, productCount, onSave, onDelete, onClose }) {
  const blank = { name: '', icon: '', color: '#3b82f6', sort_order: 0 }
  const [form,    setForm]    = useState(blank)
  const [isBusy,  setIsBusy]  = useState(false)
  const [delError, setDelError] = useState('')

  useEffect(() => {
    if (!open) return
    setDelError('')
    setForm(category ? {
      name:       category.name,
      icon:       category.icon  ?? '',
      color:      category.color ?? '#3b82f6',
      sort_order: category.sort_order ?? 0,
    } : blank)
  }, [open, category])

  if (!open) return null

  const isValid = form.name.trim() !== ''
  const upd = (key, val) => setForm(f => ({ ...f, [key]: val }))

  async function handleSave() {
    setIsBusy(true)
    await onSave({
      ...(category?.id ? { id: category.id } : {}),
      name:       form.name.trim(),
      icon:       form.icon.trim() || '',
      color:      form.color,
      sort_order: parseInt(form.sort_order) || 0,
    })
    setIsBusy(false)
    onClose()
  }

  async function handleDelete() {
    setIsBusy(true)
    const r = await onDelete(category.id)
    setIsBusy(false)
    if (r.success) { onClose() } else { setDelError(r.error) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-80 animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">
            {category ? 'Ndrysho kategorinë' : 'Kategori e re'}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5">
          <div className="flex gap-3">
            {/* Emoji */}
            <Field label="Ikona">
              <input
                className={cn(inputCls, 'w-14 text-center text-lg')}
                maxLength={2}
                value={form.icon}
                onChange={e => upd('icon', e.target.value)}
              />
            </Field>
            {/* Name */}
            <div className="flex-1">
              <Field label="Emri *">
                <input
                  className={inputCls}
                  placeholder="p.sh. Pijet"
                  value={form.name}
                  autoFocus
                  onChange={e => upd('name', e.target.value)}
                />
              </Field>
            </div>
          </div>

          {/* Colour swatches */}
          <Field label="Ngjyra">
            <div className="flex flex-wrap gap-2 pt-1">
              {CAT_COLORS.map(col => (
                <button
                  key={col}
                  onClick={() => upd('color', col)}
                  className={cn(
                    'w-6 h-6 rounded-full border-2 transition-transform hover:scale-110',
                    form.color === col ? 'border-foreground scale-110' : 'border-transparent'
                  )}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </Field>

          <Field label="Renditja">
            <input
              type="number" min="0"
              className={inputCls}
              placeholder="0"
              value={form.sort_order}
              onChange={e => upd('sort_order', e.target.value)}
            />
          </Field>

          {/* Delete error */}
          {delError && (
            <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/25 rounded-lg px-3 py-2.5">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              {delError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border/50 space-y-2">
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
            <Button onClick={handleSave} disabled={!isValid || isBusy} className="flex-1" size="sm">
              {isBusy && <Loader2 size={13} className="mr-1.5 animate-spin" />}
              Ruaj
            </Button>
          </div>
          {category && (
            <button
              onClick={handleDelete}
              disabled={isBusy || (productCount ?? 0) > 0}
              className={cn(
                'w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-md transition-colors',
                (productCount ?? 0) > 0
                  ? 'text-muted-foreground/30 cursor-not-allowed'
                  : 'text-muted-foreground hover:text-destructive hover:bg-destructive/10'
              )}
            >
              <Trash2 size={12} />
              {(productCount ?? 0) > 0
                ? `Ka ${productCount} produkte — nuk mund të fshihet`
                : 'Fshi kategorinë'
              }
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Category sidebar item ────────────────────────────────────────
function CategorySideItem({ category, count, active, onClick, onEdit }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all text-left',
        active
          ? 'bg-primary/15 text-primary border border-primary/20'
          : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
      )}
    >
      {/* Color dot or emoji */}
      {category.icon ? (
        <span className="text-base flex-shrink-0 w-5 text-center leading-none">{category.icon}</span>
      ) : (
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: category.color ?? '#3b82f6' }}
        />
      )}

      <span className="flex-1 truncate">{category.name}</span>

      {/* Count badge */}
      <span className={cn(
        'text-[10px] rounded-full px-1.5 py-0.5 font-bold flex-shrink-0 transition-colors',
        active ? 'bg-primary/25 text-primary' : 'bg-secondary text-muted-foreground'
      )}>
        {count}
      </span>

      {/* Edit button (visible on hover) */}
      {onEdit && (
        <span
          onClick={e => { e.stopPropagation(); onEdit() }}
          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-secondary/80"
        >
          <Pencil size={11} className="text-muted-foreground" />
        </span>
      )}
    </button>
  )
}

// ─── Product card ─────────────────────────────────────────────────
function ProductCard({ product, onEdit, onToggle }) {
  const bgHex   = product.category_color ?? '#3b82f6'
  const iconBg  = bgHex + '22' // 13% opacity

  return (
    <div className={cn(
      'relative group flex flex-col p-3.5 rounded-xl border transition-all',
      product.is_active
        ? 'bg-card border-border/40 hover:border-border'
        : 'bg-secondary/20 border-border/20 opacity-50'
    )}>
      {/* Category icon pill */}
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center mb-2.5 flex-shrink-0"
        style={{ backgroundColor: iconBg }}
      >
        {product.category_icon
          ? <span className="text-base">{product.category_icon}</span>
          : <Utensils size={14} className="text-white/80" />
        }
      </div>

      {/* Name */}
      <p className="text-sm font-semibold text-foreground leading-snug mb-1 flex-1 line-clamp-2">
        {product.name}
      </p>

      {/* Category */}
      <p className="text-[11px] text-muted-foreground/70 mb-2">
        {product.category_name ?? 'Pa kategori'}
      </p>

      {/* Price + inactive badge */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-primary">{formatCurrency(product.price)}</span>
        {!product.is_active && (
          <span className="text-[10px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded-full">
            Joaktiv
          </span>
        )}
      </div>

      {/* Hover actions overlay */}
      {(onEdit || onToggle) && (
        <div className="absolute inset-0 rounded-xl bg-background/85 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          {onEdit && (
            <button
              onClick={onEdit}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-secondary border border-border text-xs font-medium text-foreground hover:bg-primary/15 hover:text-primary hover:border-primary/30 transition-colors"
            >
              <Pencil size={12} />
              Ndrysho
            </button>
          )}
          {onToggle && (
            <button
              onClick={onToggle}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors',
                product.is_active
                  ? 'bg-secondary border-border text-foreground hover:bg-rose-500/15 hover:text-rose-400 hover:border-rose-500/30'
                  : 'bg-secondary border-border text-foreground hover:bg-green-500/15 hover:text-green-400 hover:border-green-500/30'
              )}
            >
              {product.is_active ? <EyeOff size={12} /> : <Eye size={12} />}
              {product.is_active ? 'Çaktivizo' : 'Aktivo'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Skeletons ────────────────────────────────────────────────────
function GridSkeleton() {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))' }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="h-36 rounded-xl bg-secondary/40 animate-pulse" />
      ))}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────
function EmptyState({ search }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center py-20">
      <div className="w-14 h-14 rounded-2xl bg-secondary/60 flex items-center justify-center mb-3">
        <Search size={24} className="text-muted-foreground/40" />
      </div>
      <p className="text-sm text-muted-foreground">
        {search ? `Asnjë produkt për "${search}"` : 'Asnjë produkt'}
      </p>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Menu() {
  const { products, categories, isLoading, fetchAll, saveProduct, toggleProduct, saveCategory, deleteCategory } = useMenuStore()
  const { hasRole } = useAuthStore()

  const [activeCatId,   setActiveCatId]   = useState('all')
  const [search,        setSearch]        = useState('')
  const [showInactive,  setShowInactive]  = useState(true)
  const [productModal,  setProductModal]  = useState(null) // null | 'new' | product
  const [catModal,      setCatModal]      = useState(null) // null | 'new' | category

  useEffect(() => { fetchAll() }, [])

  const canEdit = hasRole('manager')

  // Products count per category (all, not filtered by active)
  const countByCat = useMemo(() => {
    const map = {}
    for (const p of products) {
      const cid = p.category_id ?? 0
      map[cid] = (map[cid] ?? 0) + 1
    }
    return map
  }, [products])

  // Filtered product list
  const filtered = useMemo(() => {
    let list = products
    if (!showInactive) list = list.filter(p => p.is_active)
    if (activeCatId !== 'all') list = list.filter(p => (p.category_id ?? 0) === activeCatId)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(q))
    }
    return list
  }, [products, activeCatId, search, showInactive])

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Category sidebar ─────────────────────────────────── */}
      <aside className="w-52 flex flex-col bg-card border-r border-border/50 flex-shrink-0">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/50">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Kategoritë
          </span>
          {canEdit && (
            <button
              onClick={() => setCatModal('new')}
              className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            >
              <Plus size={14} />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          <CategorySideItem
            category={{ icon: null, color: '#6366f1', name: 'Të gjitha' }}
            count={products.length}
            active={activeCatId === 'all'}
            onClick={() => setActiveCatId('all')}
          />
          {categories.map(cat => (
            <CategorySideItem
              key={cat.id}
              category={cat}
              count={countByCat[cat.id] ?? 0}
              active={activeCatId === cat.id}
              onClick={() => setActiveCatId(cat.id)}
              onEdit={canEdit ? () => setCatModal(cat) : undefined}
            />
          ))}
        </nav>
      </aside>

      {/* ── Products area ────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/50 flex-shrink-0">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Kërko produkt..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-border/50 bg-secondary/50 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50"
            />
          </div>

          {/* Show/hide inactive */}
          <button
            onClick={() => setShowInactive(v => !v)}
            className={cn(
              'flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors',
              showInactive
                ? 'border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                : 'border-primary/30 bg-primary/10 text-primary'
            )}
          >
            {showInactive ? <Eye size={13} /> : <EyeOff size={13} />}
            <span className="hidden sm:inline">
              {showInactive ? 'Joaktivët e fshehur' : 'Joaktivët e fshehur'}
            </span>
          </button>

          {/* Stats */}
          <span className="text-xs text-muted-foreground/60 hidden md:block">
            {filtered.length} produkte
          </span>

          <div className="ml-auto flex items-center gap-1.5">
            {canEdit && (
              <Button size="sm" onClick={() => setProductModal('new')} className="h-8 px-2.5 gap-1.5">
                <Plus size={13} />
                <span className="text-xs">Shto produkt</span>
              </Button>
            )}
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <GridSkeleton />
          ) : filtered.length === 0 ? (
            <EmptyState search={search} />
          ) : (
            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))' }}
            >
              {filtered.map(p => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onEdit={canEdit ? () => setProductModal(p) : undefined}
                  onToggle={canEdit ? () => toggleProduct(p.id) : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────── */}
      <ProductModal
        open={!!productModal}
        product={productModal === 'new' ? null : productModal}
        categories={categories}
        onSave={saveProduct}
        onClose={() => setProductModal(null)}
      />
      <CategoryModal
        open={!!catModal}
        category={catModal === 'new' ? null : catModal}
        productCount={catModal && catModal !== 'new' ? (countByCat[catModal.id] ?? 0) : 0}
        onSave={saveCategory}
        onDelete={deleteCategory}
        onClose={() => setCatModal(null)}
      />
    </div>
  )
}
