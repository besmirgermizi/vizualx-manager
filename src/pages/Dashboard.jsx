import { useEffect, useState, useCallback } from 'react'
import {
  LayoutGrid, ShoppingCart, Users, TrendingUp,
  Clock, ChefHat, LogOut, Settings, Package, ClipboardList,
  Headset, Receipt, Zap, Loader2, AlertTriangle, Printer, X,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import useAuthStore    from '@/store/authStore'
import useShiftsStore  from '@/store/shiftsStore'
import useSettingsStore from '@/store/settingsStore'
import POS       from './POS'
import Orders    from './Orders'
import Reports   from './Reports'
import Menu      from './Menu'
import Inventory from './Inventory'
import Staff     from './Staff'
import Shifts    from './Shifts'
import Expenses  from './Expenses'
import SettingsPage from './Settings'
import Contact   from './Contact'

const NAV_ITEMS = [
  { id: 'pos',       label: 'POS',       icon: Zap           },
  { id: 'orders',    label: 'Porositë',  icon: ShoppingCart  },
  { id: 'menu',      label: 'Menuja',    icon: ChefHat       },
  { id: 'inventory', label: 'Inventari', icon: Package       },
  { id: 'reports',   label: 'Raportet',  icon: TrendingUp    },
  { id: 'expenses',  label: 'Shpenzime', icon: Receipt       },
  { id: 'staff',     label: 'Stafi',     icon: Users         },
  { id: 'shifts',    label: 'Turnet',    icon: ClipboardList },
]

const ROLE_LABELS = {
  admin:     'Administrator',
  manager:   'Menaxher',
  cashier:   'Arketar',
  waiter:    'Kamerier',
  bartender: 'Banakier',
  cleaner:   'Pastrues',
}

export default function Dashboard() {
  const { user, logout, hasRole } = useAuthStore()
  const { activeShift, fetchActive } = useShiftsStore()
  const { logoUrl, settings: appSettings } = useSettingsStore()
  const [currentTime,        setCurrentTime]        = useState(new Date())
  const [activeTab,          setActiveTab]          = useState('pos')
  const [showShiftDialog,    setShowShiftDialog]    = useState(false)
  const [openingShift,       setOpeningShift]       = useState(false)
  const [pendingPrints,      setPendingPrints]      = useState([])
  const [showPrintPanel,     setShowPrintPanel]     = useState(false)
  const [printingId,         setPrintingId]         = useState(null)

  const refreshPending = useCallback(() => {
    window.api.receipts.getPending().then(setPendingPrints).catch(() => {})
  }, [])

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    fetchActive().then((shift) => {
      if (!shift && hasRole('cashier')) {
        setShowShiftDialog(true)
      }
    })
  }, [])

  // Poll for pending prints every 30 seconds
  useEffect(() => {
    refreshPending()
    const t = setInterval(refreshPending, 30_000)
    return () => clearInterval(t)
  }, [refreshPending])

  // Also refresh when panel is opened
  useEffect(() => {
    if (showPrintPanel) refreshPending()
  }, [showPrintPanel, refreshPending])

  async function retryPrint(invoice) {
    setPrintingId(invoice.id)
    const res = await window.api.receipts.print({ invoice_id: invoice.id })
    setPrintingId(null)
    if (res.success) refreshPending()
  }

  const filteredNav = NAV_ITEMS.filter(item => {
    if (item.id === 'staff')     return hasRole('manager')
    if (item.id === 'reports')   return hasRole('cashier')
    if (item.id === 'inventory') return hasRole('cashier')
    if (item.id === 'expenses')  return hasRole('cashier')
    if (item.id === 'shifts')    return hasRole('cashier')
    return true
  })

  return (
    <div className="flex flex-1 overflow-hidden">

      {/* ── Sidebar ────────────────────────────────────────────── */}
      <aside className="w-52 flex flex-col bg-card border-r border-border/50 flex-shrink-0">

        {/* Business logo */}
        {(logoUrl || appSettings?.business_name) && (
          <div className="flex items-center justify-center px-4 py-3 border-b border-border/50">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={appSettings?.business_name || 'Logo'}
                className="max-h-10 max-w-[160px] object-contain"
                onError={e => { e.currentTarget.style.display = 'none' }}
              />
            ) : (
              <p className="text-sm font-bold text-foreground truncate">{appSettings.business_name}</p>
            )}
          </div>
        )}

        {/* User card */}
        <div className="p-3 border-b border-border/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center flex-shrink-0">
              <span className="text-primary font-bold text-xs">
                {user?.full_name?.[0]?.toUpperCase() ?? 'U'}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate leading-tight">
                {user?.full_name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {ROLE_LABELS[user?.role] ?? user?.role}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {filteredNav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors',
                activeTab === id
                  ? 'bg-primary/15 text-primary border border-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              )}
            >
              <Icon size={16} className="flex-shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div className="p-2 border-t border-border/50 space-y-0.5">
          {hasRole('admin') && (
            <button
              onClick={() => setActiveTab('settings')}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors',
                activeTab === 'settings'
                  ? 'bg-primary/15 text-primary border border-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              )}
            >
              <Settings size={16} />
              Cilësimet
            </button>
          )}
          <button
            onClick={() => setActiveTab('contact')}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors',
              activeTab === 'contact'
                ? 'bg-primary/15 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
            )}
          >
            <Headset size={16} />
            Suport
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut size={16} />
            Dilni
          </button>
        </div>
      </aside>

      {/* ── Main content ───────────────────────────────────────── */}
      <main className="flex-1 flex flex-col overflow-hidden">

        {/* Top bar */}
        <header className="h-11 flex items-center justify-between px-4 border-b border-border/50 bg-card/50 flex-shrink-0">
          <h2 className="text-sm font-semibold text-foreground">
            {activeTab === 'settings'
              ? 'Cilësimet'
              : activeTab === 'contact'
              ? 'Suport & Kontakt'
              : activeTab === 'pos'
              ? 'POS — Sistemi i Porosive'
              : NAV_ITEMS.find(n => n.id === activeTab)?.label ?? 'Dashboard'}
          </h2>
          <div className="flex items-center gap-3">
            {/* Pending prints badge */}
            {pendingPrints.length > 0 && (
              <button
                onClick={() => setShowPrintPanel(true)}
                className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
              >
                <Printer size={11} className="text-amber-400" />
                <span className="text-[11px] font-bold text-amber-400">{pendingPrints.length}</span>
              </button>
            )}
            {/* Shift status chip — visible to ALL roles */}
            {activeShift ? (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-green-500/10 border border-green-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-[11px] font-medium text-green-400">Turn aktiv</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span className="text-[11px] font-medium text-amber-400">Pa turn</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock size={12} />
              <span className="font-mono tabular-nums">
                {currentTime.toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
              <span className="text-border mx-1">·</span>
              <span>
                {currentTime.toLocaleDateString('sq-AL', { weekday: 'short', day: '2-digit', month: 'short' })}
              </span>
            </div>
          </div>
        </header>

        {/* Page content — full height, no extra padding */}
        <div className="flex-1 overflow-hidden">
          <PageContent tab={activeTab} setActiveTab={setActiveTab} />
        </div>
      </main>

      {/* ── Pending prints panel ───────────────────────────── */}
      {showPrintPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-96 animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Printer size={16} className="text-amber-400" />
                <h3 className="font-bold text-foreground">Fatura të paprinted</h3>
                <span className="text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded-full">
                  {pendingPrints.length}
                </span>
              </div>
              <button
                onClick={() => setShowPrintPanel(false)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-secondary/60"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
              {pendingPrints.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Asnjë faturë e paprintuar</p>
              ) : pendingPrints.map(inv => (
                <div key={inv.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-secondary/40 border border-border/40">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{inv.invoice_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {inv.table_number ? `Tavolina ${inv.table_number} · ` : ''}{formatCurrency(inv.total)}
                    </p>
                  </div>
                  <button
                    disabled={printingId === inv.id}
                    onClick={() => retryPrint(inv)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-semibold hover:bg-primary/20 transition-colors disabled:opacity-50 flex-shrink-0 ml-2"
                  >
                    {printingId === inv.id
                      ? <><Loader2 size={11} className="animate-spin" /> Duke printuar...</>
                      : <><Printer size={11} /> Printo</>
                    }
                  </button>
                </div>
              ))}
            </div>
            <div className="px-5 py-3 border-t border-border/50">
              <button
                onClick={() => setShowPrintPanel(false)}
                className="w-full py-2 rounded-xl border border-border/50 text-sm text-muted-foreground hover:bg-secondary/60 transition-colors"
              >
                Mbyll
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Auto-shift dialog ──────────────────────────────── */}
      {showShiftDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl shadow-2xl p-6 w-80 animate-slide-up text-center">
            <div className="w-12 h-12 rounded-full bg-amber-500/15 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={22} className="text-amber-400" />
            </div>
            <h3 className="font-bold text-foreground mb-1">Nuk ka turn aktiv</h3>
            <p className="text-sm text-muted-foreground mb-5">
              A dëshiron të hapësh turn të ri tani?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowShiftDialog(false)}
                className="flex-1 py-2 rounded-xl border border-border/50 text-sm text-muted-foreground hover:bg-secondary/60 transition-colors"
              >
                Më vonë
              </button>
              <button
                disabled={openingShift}
                onClick={async () => {
                  setOpeningShift(true)
                  await useShiftsStore.getState().openShift(user?.id)
                  setOpeningShift(false)
                  setShowShiftDialog(false)
                }}
                className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {openingShift
                  ? <><Loader2 size={14} className="animate-spin" /> Duke hapur...</>
                  : 'Hap Turn'
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Page router ─────────────────────────────────────────────────
function PageContent({ tab, setActiveTab }) {
  if (tab === 'pos') {
    return <POS />
  }
  if (tab === 'orders') {
    return <Orders />
  }
  if (tab === 'reports') {
    return <Reports />
  }
  if (tab === 'menu') {
    return <Menu />
  }
  if (tab === 'inventory') {
    return <Inventory />
  }
  if (tab === 'staff') {
    return <Staff />
  }
  if (tab === 'shifts') {
    return <Shifts />
  }
  if (tab === 'expenses') {
    return <Expenses />
  }
  if (tab === 'settings') {
    return <SettingsPage />
  }
  if (tab === 'contact') {
    return <Contact />
  }
  return <ComingSoon tab={tab} />
}

function ComingSoon({ tab }) {
  const meta = {
    orders:  { icon: ShoppingCart, label: 'Porositë Aktive',       color: 'text-amber-400',  bg: 'bg-amber-500/10'  },
    menu:    { icon: ChefHat,      label: 'Menuja & Produktet',     color: 'text-green-400',  bg: 'bg-green-500/10'  },
    reports: { icon: TrendingUp,   label: 'Raportet & Statistikat', color: 'text-purple-400', bg: 'bg-purple-500/10' },
    staff:   { icon: Users,        label: 'Menaxhimi i Stafit',     color: 'text-rose-400',   bg: 'bg-rose-500/10'   },
  }[tab] ?? { icon: LayoutGrid, label: tab, color: 'text-blue-400', bg: 'bg-blue-500/10' }

  const Icon = meta.icon
  return (
    <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
      <div className={cn('w-20 h-20 rounded-2xl flex items-center justify-center mb-5', meta.bg)}>
        <Icon size={36} className={meta.color} />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1">{meta.label}</h3>
      <p className="text-xs text-muted-foreground/60 bg-secondary/40 px-3 py-1.5 rounded-full mt-2">
        Duke u ndërtuar...
      </p>
    </div>
  )
}
