import { create } from 'zustand'

// ─── Helpers ──────────────────────────────────────────────────────
const fmt = d => d.toISOString().slice(0, 10) // 'YYYY-MM-DD'

function calcRange(preset) {
  const today = new Date()
  switch (preset) {
    case 'today':
      return { from: fmt(today), to: fmt(today) }
    case 'yesterday': {
      const y = new Date(today)
      y.setDate(y.getDate() - 1)
      return { from: fmt(y), to: fmt(y) }
    }
    case 'week': {
      const w = new Date(today)
      w.setDate(w.getDate() - 6)
      return { from: fmt(w), to: fmt(today) }
    }
    case 'month':
      return { from: fmt(today).slice(0, 7) + '-01', to: fmt(today) }
    case 'last_month': {
      const lm  = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const lme = new Date(today.getFullYear(), today.getMonth(), 0)
      return { from: fmt(lm), to: fmt(lme) }
    }
    default:
      return { from: fmt(today), to: fmt(today) }
  }
}

// ─── Store ────────────────────────────────────────────────────────
const useReportsStore = create((set, get) => ({
  preset:    'today',
  dateRange: calcRange('today'),

  summary:     null,
  salesByDay:  [],
  hourlySales: [],
  topProducts: [],
  invoices:    { rows: [], total: 0 },

  isLoading:     false,
  invoiceFilter: 'all',

  // Switch to a named preset
  setPreset(preset) {
    const dateRange = preset !== 'custom' ? calcRange(preset) : get().dateRange
    set({ preset, dateRange })
    get().fetchAll({ dateRange })
  },

  // Apply a custom date range
  setDateRange(dateRange) {
    set({ preset: 'custom', dateRange })
    get().fetchAll({ dateRange })
  },

  // Filter invoice list by payment method
  setInvoiceFilter(filter) {
    set({ invoiceFilter: filter })
    const { dateRange } = get()
    get()._fetchInvoices(dateRange, filter)
  },

  // Fetch everything in parallel
  async fetchAll(opts) {
    const range = opts?.dateRange ?? get().dateRange
    set({ isLoading: true })
    try {
      const [summary, salesByDay, hourlySales, topProducts, invoices] = await Promise.all([
        window.api.reports.getSummary(range),
        window.api.reports.getSalesByDay(range),
        window.api.reports.getHourlySales(range),
        window.api.reports.getTopProducts({ ...range, limit: 10 }),
        window.api.reports.getInvoices({ ...range, limit: 50, offset: 0, method: get().invoiceFilter }),
      ])
      set({ summary, salesByDay, hourlySales, topProducts, invoices })
    } catch (err) {
      console.error('[Reports] fetchAll error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  // Re-fetch only the invoice list (used when changing filter)
  async _fetchInvoices(range, method) {
    try {
      const invoices = await window.api.reports.getInvoices({ ...range, limit: 50, offset: 0, method })
      set({ invoices })
    } catch (err) {
      console.error('[Reports] fetchInvoices error:', err)
    }
  },
}))

export default useReportsStore
