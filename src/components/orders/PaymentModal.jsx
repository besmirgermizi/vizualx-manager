import { useState, useEffect, useRef } from 'react'
import { X, Loader2, CheckCircle2, Banknote, CreditCard, AlertCircle, Printer, WashingMachine } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useOrdersStore from '@/store/ordersStore'

const METHODS = [
  { id: 'cash', icon: Banknote,   label: 'Cash',  color: 'text-green-400 border-green-500/30 bg-green-500/10' },
  { id: 'card', icon: CreditCard, label: 'Kartë', color: 'text-blue-400  border-blue-500/30  bg-blue-500/10'  },
]

const QUICK_CASH = [500, 1000, 2000, 5000]

export default function PaymentModal({ open, onClose }) {
  const { activeOrder, payOrder } = useOrdersStore()

  const [method,      setMethod]      = useState('cash')
  const [cashInput,   setCashInput]   = useState('')
  const [isBusy,      setIsBusy]      = useState(false)
  const [busyLabel,   setBusyLabel]   = useState('')
  const [result,      setResult]      = useState(null)
  const [error,       setError]       = useState('')
  const [printError,  setPrintError]  = useState('')
  const [paidTableId, setPaidTableId] = useState(null)
  const cashRef = useRef(null)

  const total = activeOrder?.total ?? 0

  useEffect(() => {
    if (open && method === 'cash') setTimeout(() => cashRef.current?.focus(), 50)
  }, [open, method])

  useEffect(() => {
    if (open) {
      setMethod('cash'); setCashInput(''); setResult(null)
      setError(''); setPrintError(''); setIsBusy(false); setBusyLabel('')
    }
  }, [open])

  if (!open || !activeOrder) return null

  const cashGiven = parseFloat(cashInput) || 0
  const change    = method === 'cash' ? Math.max(0, cashGiven - total) : 0
  const canPay    = method === 'card' || cashGiven >= total

  // ── Pay + auto-print in one step ──────────────────────────────────
  async function handleConfirm() {
    setIsBusy(true)
    setError('')
    setPrintError('')

    const tableId = activeOrder?.table_id  // capture before payOrder clears activeOrder

    // Step 1 — payment
    setBusyLabel('Duke procesuar pagesën...')
    const res = await payOrder({ payment_method: method, cash_given: method === 'cash' ? cashGiven : 0 })
    if (!res.success) {
      setError(res.error ?? 'Gabim gjatë pagesës')
      setIsBusy(false)
      setBusyLabel('')
      return
    }

    // Step 2 — print immediately
    setBusyLabel('Duke printuar faturën...')
    const printRes = await window.api.receipts.print({ invoice_id: res.invoice_id })
    if (!printRes.success) {
      setPrintError(printRes.error ?? 'Printimi dështoi')
    }

    setIsBusy(false)
    setBusyLabel('')
    setPaidTableId(tableId ?? null)
    setResult(res)
  }

  // ── Success screen ────────────────────────────────────────────────
  if (result) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
        <div className="bg-card border border-green-500/30 rounded-2xl shadow-2xl p-6 w-72 text-center animate-slide-up">
          <div className="w-14 h-14 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 size={28} className="text-green-400" />
          </div>
          <h3 className="text-base font-bold text-foreground mb-0.5">Pagesa u krye!</h3>
          <p className="text-xs text-muted-foreground mb-4">{result.invoice_number}</p>

          {/* Change — only show if applicable */}
          {result.change > 0 && (
            <div className="flex justify-between items-center px-4 py-3 rounded-xl bg-green-500/10 border border-green-500/20 mb-4">
              <span className="text-sm text-green-400 font-medium">Kusur</span>
              <span className="text-xl font-bold text-green-400">{formatCurrency(result.change)}</span>
            </div>
          )}

          {/* Print error — allow manual retry */}
          {printError && (
            <div className="mb-3 space-y-2">
              <p className="text-xs text-destructive">{printError}</p>
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-1.5"
                onClick={async () => {
                  setPrintError('')
                  const r = await window.api.receipts.print({ invoice_id: result.invoice_id })
                  if (!r.success) setPrintError(r.error ?? 'Printimi dështoi')
                }}
              >
                <Printer size={13} /> Riprovo Printimin
              </Button>
            </div>
          )}

          {/* Table status after payment */}
          {paidTableId && (
            <div className="mb-3">
              <p className="text-[11px] text-muted-foreground mb-2">Çfarë bëjmë me tavolinën?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm" variant="outline"
                  className="gap-1.5 border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                  onClick={async () => {
                    await window.api.tables.setStatus({ id: paidTableId, status: 'cleaning' })
                    onClose()
                  }}
                >
                  <WashingMachine size={13} /> Pastrim
                </Button>
                <Button
                  size="sm" variant="outline"
                  className="gap-1.5 border-green-500/30 text-green-400 hover:bg-green-500/10"
                  onClick={async () => {
                    await window.api.tables.setStatus({ id: paidTableId, status: 'free' })
                    onClose()
                  }}
                >
                  <CheckCircle2 size={13} /> Liro
                </Button>
              </div>
            </div>
          )}

          <Button variant="outline" className="w-full" onClick={onClose}>Mbyll</Button>
        </div>
      </div>
    )
  }

  // ── Payment form ──────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-96 animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <div>
            <h3 className="font-bold text-foreground">Kryej pagesën</h3>
            {activeOrder.table_number && (
              <p className="text-xs text-muted-foreground">Tavolina {activeOrder.table_number}</p>
            )}
          </div>
          <button
            onClick={onClose}
            disabled={isBusy}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-secondary/60 disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Total */}
          <div className="flex justify-between items-center py-3 px-4 rounded-xl bg-secondary/40">
            <span className="text-sm text-muted-foreground font-medium">Total</span>
            <span className="text-2xl font-bold text-foreground">{formatCurrency(total)}</span>
          </div>

          {/* Payment method */}
          <div>
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">
              Mënyra e pagesës
            </p>
            <div className="grid grid-cols-2 gap-2">
              {METHODS.map(m => {
                const Icon = m.icon
                return (
                  <button
                    key={m.id}
                    onClick={() => { setMethod(m.id); setCashInput('') }}
                    disabled={isBusy}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all disabled:opacity-50',
                      method === m.id ? m.color : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                    )}
                  >
                    <Icon size={16} />
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Cash input */}
          {method === 'cash' && (
            <div className="space-y-2">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                Cash i dhënë
              </p>
              <input
                ref={cashRef}
                type="number"
                min="0"
                placeholder={`Min. ${formatCurrency(total)}`}
                value={cashInput}
                disabled={isBusy}
                onChange={e => setCashInput(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-input bg-input text-lg font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
              />

              {/* Exact + quick amounts */}
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={() => setCashInput(String(total))}
                  disabled={isBusy}
                  className={cn(
                    'col-span-4 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40',
                    cashInput === String(total)
                      ? 'bg-green-500/20 border-green-500/40 text-green-400'
                      : 'border-green-500/25 text-green-400/80 hover:bg-green-500/15 hover:border-green-500/40'
                  )}
                >
                  Shumë Ekzakte — {formatCurrency(total)}
                </button>
                {QUICK_CASH.filter(v => v >= total).slice(0, 4).concat(
                  QUICK_CASH.filter(v => v < total)
                ).slice(0, 4).map(v => (
                  <button
                    key={v}
                    onClick={() => setCashInput(String(v))}
                    disabled={isBusy}
                    className={cn(
                      'py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40',
                      cashInput === String(v)
                        ? 'bg-primary/15 border-primary/30 text-primary'
                        : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                    )}
                  >
                    {v / 1000}k
                  </button>
                ))}
              </div>

              {/* Change preview */}
              {cashGiven >= total && cashGiven > 0 && (
                <div className="flex justify-between items-center px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <span className="text-xs text-green-400 font-medium">Kusur</span>
                  <span className="text-base font-bold text-green-400">{formatCurrency(change)}</span>
                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          {/* Confirm + print button */}
          <Button
            className="w-full h-11 text-base font-bold gap-2"
            disabled={!canPay || isBusy}
            onClick={handleConfirm}
          >
            {isBusy ? (
              <><Loader2 size={16} className="animate-spin" /> {busyLabel}</>
            ) : (
              <><Printer size={16} /> Konfirmo & Printo {formatCurrency(total)}</>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
