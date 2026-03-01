import { useEffect, useState, useMemo } from 'react'
import {
  Plus, X, Loader2, Pencil, Trash2, AlertTriangle,
  Receipt, TrendingDown, ChevronDown, CheckCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useAuthStore from '@/store/authStore'

// ─── Config ───────────────────────────────────────────────────────
const EXPENSE_CATS = {
  rent:        { label: 'Qira',              color: 'text-blue-400',         bg: 'bg-blue-500/10',    border: 'border-blue-500/20'    },
  electricity: { label: 'Energji Elektrike', color: 'text-yellow-400',       bg: 'bg-yellow-500/10',  border: 'border-yellow-500/20'  },
  water:       { label: 'Ujësjellës',        color: 'text-sky-400',          bg: 'bg-sky-500/10',     border: 'border-sky-500/20'     },
  supplies:    { label: 'Furnizime',         color: 'text-amber-400',        bg: 'bg-amber-500/10',   border: 'border-amber-500/20'   },
  salary:      { label: 'Pagë/Rroga',        color: 'text-green-400',        bg: 'bg-green-500/10',   border: 'border-green-500/20'   },
  maintenance: { label: 'Mirëmbajtje',       color: 'text-orange-400',       bg: 'bg-orange-500/10',  border: 'border-orange-500/20'  },
  other:       { label: 'Tjetër',            color: 'text-muted-foreground', bg: 'bg-secondary/50',   border: 'border-border/40'      },
  utilities:   { label: 'Rrymë/Ujë',         color: 'text-cyan-400',         bg: 'bg-cyan-500/10',    border: 'border-cyan-500/20'    },
}

const ROLE_CFG_SIMPLE = {
  admin: 'Administrator', manager: 'Menaxher', cashier: 'Arketar',
  waiter: 'Kamerier', bartender: 'Banakier', cleaner: 'Pastrues',
}

function fmt(n) {
  return Number(n ?? 0).toLocaleString('sq-AL', { minimumFractionDigits: 0 })
}

function fmtDate(str) {
  if (!str) return '—'
  const [y, m, d] = str.split('-')
  return `${d}/${m}/${y}`
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function monthStart() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

// ─── Category badge ───────────────────────────────────────────────
function CatBadge({ category }) {
  const cfg = EXPENSE_CATS[category] ?? EXPENSE_CATS.other
  return (
    <span className={cn(
      'text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0',
      cfg.color, cfg.bg, cfg.border
    )}>
      {cfg.label}
    </span>
  )
}

// ─── Salary batch list ────────────────────────────────────────────
function SalaryStaffList({ staffList, date, userId, onPaid, onClose }) {
  const [rows, setRows] = useState(() =>
    staffList.map(s => ({ ...s, amount: s.salary != null ? String(s.salary) : '', paid: false, busy: false }))
  )
  const [paidCount, setPaidCount] = useState(0)

  async function pay(idx) {
    const row = rows[idx]
    if (!row.amount || parseFloat(row.amount) <= 0) return
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, busy: true } : r))
    await window.api.expenses.create({
      date,
      category: 'salary',
      amount: parseFloat(row.amount),
      description: `Pagë — ${row.full_name}`,
      staff_id: row.id,
      user_id: userId,
    })
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, busy: false, paid: true } : r))
    const newCount = paidCount + 1
    setPaidCount(newCount)
    onPaid(newCount)
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
        Stafi aktiv ({rows.length}){paidCount > 0 && <span className="text-green-400 normal-case"> · {paidCount} pagesa të kryera</span>}
      </p>
      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
        {rows.map((row, idx) => (
          <div key={row.id} className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors',
            row.paid
              ? 'border-green-500/20 bg-green-500/5 opacity-60'
              : 'border-border/40 bg-secondary/30 hover:bg-secondary/50'
          )}>
            <div className="flex-1 min-w-0">
              <p className={cn('text-xs font-medium truncate', row.paid ? 'line-through text-muted-foreground' : 'text-foreground')}>
                {row.full_name}
              </p>
              <p className="text-[10px] text-muted-foreground">{ROLE_CFG_SIMPLE[row.role] ?? row.role}</p>
            </div>
            <input
              type="number" min="0" step="100"
              value={row.amount}
              disabled={row.paid}
              onChange={e => setRows(prev => prev.map((r, i) => i === idx ? { ...r, amount: e.target.value } : r))}
              className="w-24 px-2 py-1 text-xs rounded-md border border-border/60 bg-secondary/50 text-foreground disabled:opacity-40 focus:outline-none focus:border-primary/50"
              placeholder="0 L"
            />
            <button
              onClick={() => pay(idx)}
              disabled={row.paid || row.busy || !row.amount}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex-shrink-0',
                row.paid
                  ? 'text-green-400 bg-green-500/10'
                  : 'text-primary-foreground bg-primary hover:bg-primary/80 disabled:opacity-40'
              )}
            >
              {row.busy ? <Loader2 size={11} className="animate-spin" /> : row.paid ? <CheckCircle size={11} /> : 'Paguaj'}
            </button>
          </div>
        ))}
      </div>
      <div className="pt-2 border-t border-border/30 flex justify-between items-center">
        <p className="text-[11px] text-muted-foreground">
          Data: <span className="font-medium text-foreground">{date}</span>
        </p>
        <Button size="sm" variant="outline" onClick={onClose}>Mbyll</Button>
      </div>
    </div>
  )
}

// ─── Expense modal (add / edit) ───────────────────────────────────
function ExpenseModal({ open, expense, onSave, onClose, staffList }) {
  const { user } = useAuthStore()

  const blank = {
    date: today(), category: 'other', amount: '',
    description: '', reference: '', staff_id: '',
  }
  const [form,   setForm]   = useState(blank)
  const [isBusy, setIsBusy] = useState(false)
  const [error,  setError]  = useState('')

  const isEdit = !!expense

  useEffect(() => {
    if (!open) return
    setError('')
    setForm(expense ? {
      date:        expense.date        ?? today(),
      category:    expense.category    ?? 'other',
      amount:      expense.amount != null ? String(expense.amount) : '',
      description: expense.description ?? '',
      reference:   expense.reference   ?? '',
      staff_id:    expense.staff_id != null ? String(expense.staff_id) : '',
    } : blank)
  }, [open, expense])

  if (!open) return null

  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSave() {
    if (!form.amount || parseFloat(form.amount) <= 0) {
      setError('Shuma duhet të jetë pozitive')
      return
    }
    setIsBusy(true); setError('')
    const payload = {
      ...(isEdit ? { id: expense.id } : {}),
      date:        form.date,
      category:    form.category,
      amount:      parseFloat(form.amount),
      description: form.description.trim(),
      reference:   form.reference.trim(),
      staff_id:    form.staff_id ? parseInt(form.staff_id) : null,
      user_id:     user?.id ?? null,
    }
    const result = isEdit
      ? await window.api.expenses.update(payload)
      : await window.api.expenses.create(payload)
    setIsBusy(false)
    if (result?.error) { setError(result.error); return }
    onSave()
    onClose()
  }

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground ' +
    'placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

  const isSalaryBatch = form.category === 'salary' && !isEdit

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className={cn(
        'bg-card border border-border rounded-2xl shadow-2xl animate-slide-up overflow-hidden',
        isSalaryBatch ? 'w-[500px]' : 'w-[440px]'
      )}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">
            {isEdit ? 'Ndrysho shpenzimin' : isSalaryBatch ? 'Pagesa e Pagave' : 'Shpenzim i ri'}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {isSalaryBatch ? (
          /* ── Salary batch mode ── */
          <div className="px-5 py-4 space-y-3">
            {/* Date selector for salary batch */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Data e pagesës</p>
              <input type="date" className={inputCls} value={form.date}
                onChange={e => upd('date', e.target.value)} />
            </div>
            <SalaryStaffList
              staffList={staffList}
              date={form.date}
              userId={user?.id ?? null}
              onPaid={() => onSave()}
              onClose={onClose}
            />
          </div>
        ) : (
          /* ── Normal mode ── */
          <>
            <div className="px-5 py-4 space-y-3.5">
              {/* Date + Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Data</p>
                  <input type="date" className={inputCls} value={form.date}
                    onChange={e => upd('date', e.target.value)} />
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Kategoria</p>
                  <select className={inputCls} value={form.category}
                    onChange={e => upd('category', e.target.value)}>
                    {Object.entries(EXPENSE_CATS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Amount */}
              <div>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Shuma (L) *</p>
                <input type="number" min="0" step="100" className={inputCls}
                  placeholder="0" value={form.amount} autoFocus
                  onChange={e => upd('amount', e.target.value)} />
              </div>

              {/* Description */}
              <div>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Përshkrimi</p>
                <input type="text" className={inputCls} placeholder="p.sh. Qiraja e muajit Mars"
                  value={form.description} onChange={e => upd('description', e.target.value)} />
              </div>

              {/* Reference */}
              <div>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Referenca (opsionale)
                </p>
                <input type="text" className={inputCls} placeholder="Nr. fature, kontrate, etj."
                  value={form.reference} onChange={e => upd('reference', e.target.value)} />
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
                  <AlertTriangle size={14} className="flex-shrink-0" />
                  {error}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex gap-2 px-5 py-4 border-t border-border/50">
              <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
              <Button onClick={handleSave} disabled={isBusy} className="flex-1 gap-1.5" size="sm">
                {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                {isEdit ? 'Ruaj ndryshimet' : 'Shto shpenzimin'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ─── Delete confirm ───────────────────────────────────────────────
function DeleteConfirm({ onConfirm, onCancel }) {
  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <span className="text-xs text-muted-foreground">Fshi?</span>
      <button onClick={onConfirm}
        className="text-xs text-destructive border border-destructive/30 px-2 py-1 rounded-md hover:bg-destructive/10 transition-colors">
        Po
      </button>
      <button onClick={onCancel}
        className="text-xs text-muted-foreground px-2 py-1 rounded-md hover:bg-secondary/60 transition-colors">
        Jo
      </button>
    </div>
  )
}

// ─── Expense row ──────────────────────────────────────────────────
function ExpenseRow({ expense, onEdit, onDelete, canDelete }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border/20 hover:bg-secondary/10 transition-colors group">
      {/* Date */}
      <span className="text-xs text-muted-foreground w-20 flex-shrink-0 tabular-nums">
        {fmtDate(expense.date)}
      </span>

      {/* Category badge */}
      <CatBadge category={expense.category} />

      {/* Description */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground truncate">
          {expense.description || <span className="text-muted-foreground/50 italic">pa përshkrim</span>}
        </p>
        {expense.staff_name && (
          <p className="text-[11px] text-muted-foreground/60 truncate">{expense.staff_name}</p>
        )}
        {expense.reference && (
          <p className="text-[10px] text-muted-foreground/50 truncate">Ref: {expense.reference}</p>
        )}
      </div>

      {/* Amount */}
      <span className="text-sm font-bold text-foreground tabular-nums flex-shrink-0 w-24 text-right">
        {fmt(expense.amount)} L
      </span>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {confirming ? (
          <DeleteConfirm
            onConfirm={() => { onDelete(expense.id); setConfirming(false) }}
            onCancel={() => setConfirming(false)}
          />
        ) : (
          <>
            <button onClick={() => onEdit(expense)}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors">
              <Pencil size={12} />
            </button>
            {canDelete && (
              <button onClick={() => setConfirming(true)}
                className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                <Trash2 size={12} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Expenses() {
  const { user, hasRole } = useAuthStore()
  const canDelete = hasRole('admin')

  const [expenses,   setExpenses]   = useState([])
  const [grandTotal, setGrandTotal] = useState(0)
  const [isLoading,  setIsLoading]  = useState(false)
  const [dateFrom,   setDateFrom]   = useState(monthStart())
  const [dateTo,     setDateTo]     = useState(today())
  const [catFilter,  setCatFilter]  = useState('all')
  const [showModal,  setShowModal]  = useState(false)
  const [editing,    setEditing]    = useState(null)
  const [staffList,  setStaffList]  = useState([])

  async function load() {
    setIsLoading(true)
    try {
      const params = { from: dateFrom, to: dateTo, limit: 200, offset: 0 }
      if (catFilter !== 'all') params.category = catFilter
      const res = await window.api.expenses.list(params)
      setExpenses(res.rows)
      setGrandTotal(res.grand_total)
    } catch (err) {
      console.error('[Expenses] load error:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [dateFrom, dateTo, catFilter])

  useEffect(() => {
    window.api.staff.list()
      .then(rows => setStaffList(rows.filter(s => s.is_active)))
      .catch(() => {})
  }, [])

  async function handleDelete(id) {
    await window.api.expenses.delete({ id })
    load()
  }

  // Summary by category from current list
  const summary = useMemo(() => {
    const map = {}
    for (const e of expenses) {
      map[e.category] = (map[e.category] ?? 0) + (e.amount ?? 0)
    }
    return map
  }, [expenses])

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Toolbar ─────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border/50 flex-shrink-0 flex-wrap">
        {/* Date range */}
        <div className="flex items-center gap-1.5">
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
            className="h-8 px-2 rounded-lg border border-border/60 bg-secondary/50 text-xs text-foreground focus:outline-none focus:border-primary/50" />
          <span className="text-muted-foreground text-xs">—</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
            className="h-8 px-2 rounded-lg border border-border/60 bg-secondary/50 text-xs text-foreground focus:outline-none focus:border-primary/50" />
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-0.5 bg-secondary/50 rounded-lg p-0.5 border border-border/50">
          {[{ id: 'all', label: 'Të gjitha' }, ...Object.entries(EXPENSE_CATS).map(([k, v]) => ({ id: k, label: v.label }))].map(f => (
            <button
              key={f.id}
              onClick={() => setCatFilter(f.id)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                catFilter === f.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="ml-auto">
          <Button size="sm" onClick={() => { setEditing(null); setShowModal(true) }} className="h-8 gap-1.5">
            <Plus size={13} />
            Shpenzim i ri
          </Button>
        </div>
      </div>

      {/* ── Summary bar ─────────────────────────────────────── */}
      {expenses.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border/30 bg-secondary/10 flex-shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-destructive/30 bg-destructive/10 text-destructive">
            <TrendingDown size={11} />
            <span>Gjithsej: {fmt(grandTotal)} L</span>
          </div>
          {Object.entries(summary).map(([cat, total]) => {
            const cfg = EXPENSE_CATS[cat]
            return (
              <div key={cat} className={cn(
                'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border',
                cfg?.color, cfg?.bg, cfg?.border
              )}>
                {cfg?.label}: {fmt(total)} L
              </div>
            )
          })}
        </div>
      )}

      {/* ── Column headers ──────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-border/30 bg-secondary/20 flex-shrink-0 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
        <span className="w-20 flex-shrink-0">Data</span>
        <span className="w-24 flex-shrink-0">Kategoria</span>
        <span className="flex-1">Përshkrimi / Stafi</span>
        <span className="w-24 text-right flex-shrink-0">Shuma</span>
        <span className="w-16 flex-shrink-0" />
      </div>

      {/* ── List ────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 size={20} className="animate-spin text-muted-foreground" />
          </div>
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-20 text-center">
            <Receipt size={36} className="text-muted-foreground/20 mb-3" />
            <p className="text-sm text-muted-foreground">Asnjë shpenzim i regjistruar</p>
            <p className="text-xs text-muted-foreground/50 mt-1">Shtoni shpenzimin e parë me butonin sipër</p>
          </div>
        ) : (
          expenses.map(e => (
            <ExpenseRow
              key={e.id}
              expense={e}
              canDelete={canDelete}
              onEdit={(exp) => { setEditing(exp); setShowModal(true) }}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* ── Modal ───────────────────────────────────────────── */}
      <ExpenseModal
        open={showModal}
        expense={editing}
        staffList={staffList}
        onSave={load}
        onClose={() => { setShowModal(false); setEditing(null) }}
      />
    </div>
  )
}
