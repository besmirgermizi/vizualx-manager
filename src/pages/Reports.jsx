import { useEffect, useState } from 'react'
import {
  TrendingUp, FileText, ShoppingBag, CreditCard,
  Banknote, RefreshCw, Loader2, Download, CheckCircle2,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useReportsStore from '@/store/reportsStore'

// ─── Date presets ─────────────────────────────────────────────────
const PRESETS = [
  { id: 'today',      label: 'Sot'          },
  { id: 'yesterday',  label: 'Dje'          },
  { id: 'week',       label: '7 ditët'      },
  { id: 'month',      label: 'Ky muaj'      },
  { id: 'last_month', label: 'Muaji kaluar' },
]

// ─── KPI card ─────────────────────────────────────────────────────
function KpiCard({ icon: Icon, title, value, sub, colorClass, bgClass }) {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-4">
      <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{}}>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', bgClass)}>
          <Icon size={16} className={colorClass} />
        </div>
      </div>
      <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{title}</p>
      {sub && <p className="text-[11px] text-muted-foreground/60 mt-1">{sub}</p>}
    </div>
  )
}

// ─── Payment split card ───────────────────────────────────────────
function PaymentSplitCard({ byPayment }) {
  const cash  = byPayment.find(p => p.payment_method === 'cash')?.amount ?? 0
  const card  = byPayment.find(p => p.payment_method === 'card')?.amount ?? 0
  const total = cash + card
  const cashPct = total > 0 ? Math.round((cash / total) * 100) : 50
  const cardPct = 100 - cashPct

  return (
    <div className="bg-card border border-border/50 rounded-xl p-4">
      <div className="w-9 h-9 rounded-lg bg-purple-500/10 flex items-center justify-center mb-3">
        <CreditCard size={16} className="text-purple-400" />
      </div>
      <p className="text-xs text-muted-foreground mb-2">Mënyra e pagesës</p>
      <div className="flex h-2 rounded-full overflow-hidden bg-secondary mb-2">
        <div className="bg-green-400 transition-all duration-500" style={{ width: `${cashPct}%` }} />
        <div className="bg-blue-400  transition-all duration-500" style={{ width: `${cardPct}%` }} />
      </div>
      <div className="flex justify-between text-[11px]">
        <span className="flex items-center gap-1 text-green-400">
          <Banknote size={10} /> Cash {cashPct}%
        </span>
        <span className="flex items-center gap-1 text-blue-400">
          <CreditCard size={10} /> Kartë {cardPct}%
        </span>
      </div>
    </div>
  )
}

// ─── Daily bar chart ──────────────────────────────────────────────
function DailyChart({ data }) {
  if (!data?.length) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground/40">
        Nuk ka të dhëna për këtë periudhë
      </div>
    )
  }

  const max = Math.max(...data.map(d => d.revenue), 1)

  return (
    <div>
      <div className="flex items-end gap-1" style={{ height: 120 }}>
        {data.map((item, i) => {
          const pct = (item.revenue / max) * 100
          return (
            <div key={i} className="flex-1 group relative flex flex-col items-center">
              {/* Hover tooltip */}
              <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center z-10 pointer-events-none">
                <div className="bg-popover border border-border rounded-lg px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-xl">
                  <p className="text-muted-foreground">{item.date}</p>
                  <p className="font-semibold text-foreground">{formatCurrency(item.revenue)}</p>
                  <p className="text-muted-foreground/60">{item.cnt} fatura</p>
                </div>
              </div>
              <div
                className="w-full rounded-t-sm bg-primary/60 hover:bg-primary/80 transition-colors cursor-default"
                style={{ height: `${Math.max(pct, 0.8)}%` }}
              />
            </div>
          )
        })}
      </div>
      {/* X-axis labels (only if ≤ 15 bars) */}
      {data.length <= 15 && (
        <div className="flex gap-1 mt-1.5">
          {data.map((item, i) => (
            <div key={i} className="flex-1 text-center text-[9px] text-muted-foreground/40 truncate">
              {item.date?.slice(5)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Hourly distribution chart ────────────────────────────────────
function HourlyChart({ data }) {
  const hours = Array.from({ length: 24 }, (_, h) => {
    const found = data?.find(d => d.hour === h)
    return { hour: h, revenue: found?.revenue ?? 0, cnt: found?.cnt ?? 0 }
  })
  const max      = Math.max(...hours.map(h => h.revenue), 1)
  const peakHour = hours.reduce((a, b) => a.revenue > b.revenue ? a : b)

  return (
    <div>
      <div className="flex items-end gap-px" style={{ height: 80 }}>
        {hours.map(({ hour, revenue, cnt }) => {
          const pct    = (revenue / max) * 100
          const isPeak = hour === peakHour.hour && peakHour.revenue > 0
          return (
            <div key={hour} className="flex-1 group relative flex flex-col items-center">
              {revenue > 0 && (
                <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center z-10 pointer-events-none">
                  <div className="bg-popover border border-border rounded-lg px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-xl">
                    <p className="text-muted-foreground">{String(hour).padStart(2, '0')}:00</p>
                    <p className="font-semibold text-foreground">{formatCurrency(revenue)}</p>
                    <p className="text-muted-foreground/60">{cnt} fatura</p>
                  </div>
                </div>
              )}
              <div
                className={cn(
                  'w-full rounded-t-sm transition-colors cursor-default',
                  isPeak
                    ? 'bg-amber-400/80 hover:bg-amber-400'
                    : 'bg-primary/50 hover:bg-primary/70',
                  pct < 0.5 && 'opacity-10'
                )}
                style={{ height: `${Math.max(pct, 0.5)}%` }}
              />
            </div>
          )
        })}
      </div>
      {/* X-axis: every 4 hours */}
      <div className="flex mt-1">
        {hours.map(({ hour }) => (
          <div key={hour} className="flex-1 text-center text-[8px] text-muted-foreground/40">
            {hour % 4 === 0 ? String(hour).padStart(2, '0') : ''}
          </div>
        ))}
      </div>
      {peakHour.revenue > 0 && (
        <p className="text-[11px] text-muted-foreground/60 mt-2">
          Ora e pikut: <span className="text-amber-400 font-medium">
            {String(peakHour.hour).padStart(2, '0')}:00
          </span> — {formatCurrency(peakHour.revenue)}
        </p>
      )}
    </div>
  )
}

// ─── Top products list ────────────────────────────────────────────
function TopProducts({ data }) {
  if (!data?.length) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground/40">
        Nuk ka të dhëna
      </div>
    )
  }
  const maxRev = data[0]?.revenue ?? 1
  return (
    <div className="space-y-2.5">
      {data.map((p, i) => (
        <div key={p.id} className="flex items-center gap-2">
          <span className={cn(
            'w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold flex-shrink-0',
            i === 0 ? 'bg-amber-500/20 text-amber-400'
            : i === 1 ? 'bg-slate-400/15 text-slate-300'
            : i === 2 ? 'bg-orange-600/15 text-orange-400'
            : 'bg-secondary text-muted-foreground'
          )}>
            {i + 1}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-foreground truncate">{p.name}</p>
            <div className="h-1 bg-secondary rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-primary/60 rounded-full transition-all duration-500"
                style={{ width: `${(p.revenue / maxRev) * 100}%` }}
              />
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-semibold text-foreground">{formatCurrency(p.revenue)}</p>
            <p className="text-[10px] text-muted-foreground">{p.qty_sold}×</p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Invoices table ───────────────────────────────────────────────
function InvoicesTable({ invoices, invoiceFilter, onFilterChange }) {
  const { rows = [], total = 0 } = invoices ?? {}

  return (
    <div>
      {/* Table header bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <FileText size={14} className="text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">Faturat</span>
          <span className="text-xs text-muted-foreground/50">({total})</span>
        </div>
        {/* Method filter */}
        <div className="flex items-center gap-0.5 bg-secondary/50 rounded-lg p-0.5 border border-border/50">
          {[['all', 'Të gjitha'], ['cash', 'Cash'], ['card', 'Kartë']].map(([val, lbl]) => (
            <button
              key={val}
              onClick={() => onFilterChange(val)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                invoiceFilter === val
                  ? 'bg-primary/20 text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Rows */}
      {rows.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-xs text-muted-foreground/40">
          Asnjë faturë në këtë periudhë
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/30">
                {['Nr. Faturës', 'Tavolina', 'Kamerier', 'Ora', 'Metoda', 'Total'].map(h => (
                  <th
                    key={h}
                    className="px-4 py-2.5 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(inv => (
                <tr
                  key={inv.id}
                  className="border-b border-border/20 hover:bg-secondary/30 transition-colors"
                >
                  <td className="px-4 py-2.5 font-mono text-xs text-primary/80">
                    {inv.invoice_number}
                  </td>
                  <td className="px-4 py-2.5 text-foreground">
                    {inv.table_number ? `Tavolina ${inv.table_number}` : 'Walk-in'}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {inv.waiter_name ?? '—'}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {new Date(inv.issued_at).toLocaleTimeString('sq-AL', {
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-[10px] font-medium',
                      inv.payment_method === 'cash'
                        ? 'bg-green-500/15 text-green-400'
                        : 'bg-blue-500/15 text-blue-400'
                    )}>
                      {inv.payment_method === 'cash' ? 'Cash' : 'Kartë'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-foreground">
                    {formatCurrency(inv.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Skeleton loader ──────────────────────────────────────────────
function ChartSkeleton({ height = 32 }) {
  return (
    <div
      className="rounded-lg bg-secondary/40 animate-pulse"
      style={{ height }}
    />
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Reports() {
  const {
    summary, salesByDay, hourlySales, topProducts, invoices,
    isLoading, preset, dateRange, invoiceFilter,
    setPreset, setDateRange, setInvoiceFilter, fetchAll,
  } = useReportsStore()

  const [isExporting, setIsExporting] = useState(false)
  const [exportDone,  setExportDone]  = useState(false)

  useEffect(() => { fetchAll() }, [])

  async function handleExport() {
    setIsExporting(true)
    setExportDone(false)
    try {
      // Fetch ALL invoices for the selected period (no limit)
      const allInvoices = await window.api.reports.getInvoices({
        ...dateRange, limit: 99999, offset: 0, method: 'all',
      })
      const rows = allInvoices.rows ?? []

      // Build CSV rows
      const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`
      const lines = [
        // Header
        ['Data', 'Nr. Faturës', 'Tavolina', 'Kamerier', 'Metoda', 'Subtotal', 'Zbritje', 'Total', 'Cash i dhënë', 'Kusur'].join(';'),
        // Data rows
        ...rows.map(inv => [
          escape(new Date(inv.issued_at).toLocaleString('sq-AL')),
          escape(inv.invoice_number),
          escape(inv.table_number ? `Tavolina ${inv.table_number}` : 'Walk-in'),
          escape(inv.waiter_name ?? ''),
          escape(inv.payment_method === 'cash' ? 'Cash' : 'Kartë'),
          String(inv.subtotal ?? 0).replace('.', ','),
          String(inv.discount ?? 0).replace('.', ','),
          String(inv.total ?? 0).replace('.', ','),
          String(inv.cash_given ?? 0).replace('.', ','),
          String(inv.change_given ?? 0).replace('.', ','),
        ].join(';')),
        '',
        // Summary
        ['TOTALI', '', '', '', '', '', '', String(summary?.total_revenue ?? 0).replace('.', ','), '', ''].join(';'),
        [`Periudha: ${dateRange.from} - ${dateRange.to}`, '', '', '', '', '', '', `Fatura: ${rows.length}`, '', ''].join(';'),
      ]

      const filename = `Raport_${dateRange.from}_${dateRange.to}.csv`
      const result   = await window.api.reports.exportCsv({ filename, content: lines.join('\r\n') })
      if (result.success) {
        setExportDone(true)
        setTimeout(() => setExportDone(false), 3000)
      }
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Toolbar ──────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/50 flex-shrink-0 flex-wrap">
        {/* Presets */}
        <div className="flex items-center gap-1">
          {PRESETS.map(p => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap',
                preset === p.id
                  ? 'bg-primary/15 text-primary border border-primary/25'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="w-px h-4 bg-border/60 mx-1" />

        {/* Custom date range */}
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateRange.from}
            onChange={e => setDateRange({ ...dateRange, from: e.target.value })}
            className="bg-secondary/50 border border-border/50 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:border-primary/50 [color-scheme:dark]"
          />
          <span className="text-muted-foreground text-xs">—</span>
          <input
            type="date"
            value={dateRange.to}
            onChange={e => setDateRange({ ...dateRange, to: e.target.value })}
            className="bg-secondary/50 border border-border/50 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:border-primary/50 [color-scheme:dark]"
          />
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            size="sm" variant="outline"
            onClick={fetchAll}
            disabled={isLoading}
            className="h-8 px-2.5 gap-1.5"
          >
            <RefreshCw size={12} className={cn(isLoading && 'animate-spin')} />
            <span className="text-xs">Rifresko</span>
          </Button>
          <Button
            size="sm"
            onClick={handleExport}
            disabled={isLoading || isExporting}
            className={cn(
              'h-8 px-2.5 gap-1.5',
              exportDone
                ? 'bg-green-600 hover:bg-green-500 text-white border-0'
                : 'bg-primary hover:bg-primary/90'
            )}
          >
            {isExporting ? (
              <><Loader2 size={12} className="animate-spin" /><span className="text-xs">Duke eksportuar...</span></>
            ) : exportDone ? (
              <><CheckCircle2 size={12} /><span className="text-xs">U ruajt!</span></>
            ) : (
              <><Download size={12} /><span className="text-xs">Eksporto Excel</span></>
            )}
          </Button>
        </div>
      </div>

      {/* ── Scrollable content ───────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">

        {/* KPI row */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <KpiCard
            icon={TrendingUp}
            title="Të ardhura totale"
            value={formatCurrency(summary?.total_revenue ?? 0)}
            sub={`${summary?.invoices_count ?? 0} fatura`}
            colorClass="text-green-400"
            bgClass="bg-green-500/10"
          />
          <KpiCard
            icon={FileText}
            title="Numri i faturave"
            value={summary?.invoices_count ?? 0}
            colorClass="text-amber-400"
            bgClass="bg-amber-500/10"
          />
          <KpiCard
            icon={ShoppingBag}
            title="Vlera mesatare"
            value={formatCurrency(summary?.avg_order_value ?? 0)}
            colorClass="text-blue-400"
            bgClass="bg-blue-500/10"
          />
          <PaymentSplitCard byPayment={summary?.by_payment ?? []} />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-5 gap-3">
          {/* Daily sales chart */}
          <div className="col-span-3 bg-card border border-border/50 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Shitjet sipas ditës
            </p>
            {isLoading
              ? <ChartSkeleton height={136} />
              : <DailyChart data={salesByDay} />
            }
          </div>

          {/* Top products */}
          <div className="col-span-2 bg-card border border-border/50 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Produktet kryesore
            </p>
            {isLoading
              ? <div className="space-y-2">{Array.from({length:5}).map((_,i)=>(
                  <div key={i} className="h-8 rounded-lg bg-secondary/40 animate-pulse" />
                ))}</div>
              : <TopProducts data={topProducts} />
            }
          </div>
        </div>

        {/* Hourly distribution */}
        <div className="bg-card border border-border/50 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Shpërndarja sipas orës
          </p>
          {isLoading
            ? <ChartSkeleton height={96} />
            : <HourlyChart data={hourlySales} />
          }
        </div>

        {/* Invoices table */}
        <div className="bg-card border border-border/50 rounded-xl">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={20} className="animate-spin text-primary/50" />
            </div>
          ) : (
            <InvoicesTable
              invoices={invoices}
              invoiceFilter={invoiceFilter}
              onFilterChange={setInvoiceFilter}
            />
          )}
        </div>

      </div>
    </div>
  )
}
