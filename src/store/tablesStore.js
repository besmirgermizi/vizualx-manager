import { create } from 'zustand'

const POLL_MS = 15_000 // refresh every 15 s

const useTablesStore = create((set, get) => ({
  // ── State ──────────────────────────────────────────────────────
  tables:          [],
  selectedTableId: null,
  activeOrder:     null,       // full order + items for selected table
  isLoading:       false,
  isLoadingOrder:  false,
  lastUpdated:     null,
  _pollTimer:      null,

  // ── Fetch all tables with order summaries ──────────────────────
  fetch: async () => {
    set({ isLoading: true })
    try {
      const tables = await window.api.tables.getWithOrders()
      set({ tables, isLoading: false, lastUpdated: new Date() })
    } catch (err) {
      console.error('[Tables] fetch error:', err)
      set({ isLoading: false })
    }
  },

  // ── Polling (start / stop) ─────────────────────────────────────
  startPolling: () => {
    const { fetch, stopPolling } = get()
    stopPolling()
    fetch()
    const timer = setInterval(fetch, POLL_MS)
    set({ _pollTimer: timer })
  },

  stopPolling: () => {
    const { _pollTimer } = get()
    if (_pollTimer) { clearInterval(_pollTimer); set({ _pollTimer: null }) }
  },

  // ── Select table & load its active order ──────────────────────
  selectTable: async (tableId) => {
    if (get().selectedTableId === tableId) {
      set({ selectedTableId: null, activeOrder: null })
      return
    }
    set({ selectedTableId: tableId, activeOrder: null, isLoadingOrder: !!tableId })
    if (!tableId) return
    try {
      const order = await window.api.tables.getActiveOrder(tableId)
      set({ activeOrder: order, isLoadingOrder: false })
    } catch {
      set({ isLoadingOrder: false })
    }
  },

  // Refresh just the active order (called after order mutations)
  refreshActiveOrder: async () => {
    const { selectedTableId } = get()
    if (!selectedTableId) return
    try {
      const order = await window.api.tables.getActiveOrder(selectedTableId)
      set({ activeOrder: order })
    } catch { /* ignore */ }
  },

  // ── Status change (optimistic + server sync) ──────────────────
  setTableStatus: async (tableId, status) => {
    set(s => ({
      tables: s.tables.map(t => t.id === tableId ? { ...t, status } : t),
    }))
    try {
      await window.api.tables.setStatus({ id: tableId, status })
    } catch (err) {
      console.error('[Tables] setStatus error:', err)
    }
    // Always re-fetch for accurate order totals
    get().fetch()
    if (get().selectedTableId === tableId) get().refreshActiveOrder()
  },

  // ── Floor-plan layout ─────────────────────────────────────────
  saveLayout: async (id, pos_x, pos_y, pos_w, pos_h) => {
    // Optimistic: update local table record immediately
    set(s => ({
      tables: s.tables.map(t =>
        t.id === id ? { ...t, pos_x, pos_y, pos_w, pos_h } : t
      ),
    }))
    try {
      await window.api.tables.saveLayout({ id, pos_x, pos_y, pos_w, pos_h })
    } catch (err) {
      console.error('[Tables] saveLayout error:', err)
    }
  },

  // ── CRUD ──────────────────────────────────────────────────────
  createTable: async (data) => {
    const result = await window.api.tables.create(data)
    get().fetch()
    return result
  },

  deleteTable: async (id) => {
    const result = await window.api.tables.delete(id)
    if (result.success) {
      if (get().selectedTableId === id) set({ selectedTableId: null, activeOrder: null })
      get().fetch()
    }
    return result
  },
}))

export default useTablesStore
