import { create } from 'zustand'

const POLL_MS = 10_000

// ─── Compute totals from order fields ────────────────────────────
function calcTotals(items, discount, discount_type) {
  const subtotal    = items.reduce((s, i) => s + i.quantity * i.unit_price, 0)
  const discountAmt = discount_type === 'percent'
    ? subtotal * (discount ?? 0) / 100
    : (discount ?? 0)
  const total = Math.max(0, subtotal - discountAmt)
  return { subtotal, discount_amount: discountAmt, total }
}

const useOrdersStore = create((set, get) => ({
  // ── State ──────────────────────────────────────────────────────
  openOrders:       [],
  selectedOrderId:  null,
  activeOrder:      null,
  products:         [],
  categories:       [],
  waiterStats:      null,
  isLoadingOrders:  false,
  isLoadingOrder:   false,
  isLoadingCatalog: false,
  _pollTimer:       null,

  // ── Catalog ───────────────────────────────────────────────────
  fetchCatalog: async () => {
    if (get().products.length > 0) return          // already loaded
    set({ isLoadingCatalog: true })
    try {
      const [products, categories] = await Promise.all([
        window.api.products.list(),
        window.api.categories.list(),
      ])
      set({ products, categories, isLoadingCatalog: false })
    } catch (err) {
      console.error('[Orders] fetchCatalog:', err)
      set({ isLoadingCatalog: false })
    }
  },

  // ── Waiter daily stats (xhiro sot) ────────────────────────────
  fetchWaiterStats: async (userId) => {
    if (!userId) return
    try {
      const stats = await window.api.orders.getWaiterStats({ user_id: userId })
      set({ waiterStats: stats })
    } catch { /* ignore */ }
  },

  // ── Open orders list ──────────────────────────────────────────
  fetchOpenOrders: async () => {
    set({ isLoadingOrders: true })
    try {
      const openOrders = await window.api.orders.getOpen()
      set({ openOrders, isLoadingOrders: false })
    } catch (err) {
      console.error('[Orders] fetchOpenOrders:', err)
      set({ isLoadingOrders: false })
    }
  },

  // ── Polling ───────────────────────────────────────────────────
  startPolling: () => {
    const { fetchOpenOrders, stopPolling } = get()
    stopPolling()
    fetchOpenOrders()
    const timer = setInterval(fetchOpenOrders, POLL_MS)
    set({ _pollTimer: timer })
  },

  stopPolling: () => {
    const { _pollTimer } = get()
    if (_pollTimer) { clearInterval(_pollTimer); set({ _pollTimer: null }) }
  },

  // ── Select / deselect order ───────────────────────────────────
  selectOrder: async (orderId) => {
    if (!orderId) { set({ selectedOrderId: null, activeOrder: null }); return }
    set({ selectedOrderId: orderId, isLoadingOrder: true, activeOrder: null })
    try {
      const order = await window.api.orders.getDetail(orderId)
      set({ activeOrder: order, isLoadingOrder: false })
    } catch (err) {
      console.error('[Orders] selectOrder:', err)
      set({ isLoadingOrder: false })
    }
  },

  // Sync order from server after a mutation
  _syncOrder: async () => {
    const id = get().selectedOrderId
    if (!id) return
    try {
      const order = await window.api.orders.getDetail(id)
      set({ activeOrder: order })
    } catch { /* ignore */ }
  },

  // ── Open or find order (table / walk-in) ──────────────────────
  openOrder: async ({ table_id, user_id }) => {
    const result = await window.api.orders.open({ table_id, user_id })
    if (result.success === false) return result
    await get().fetchOpenOrders()
    await get().selectOrder(result.id)
    return result
  },

  // ── Add item — optimistic ─────────────────────────────────────
  addItem: async ({ product_id, quantity = 1, unit_price, notes }) => {
    const { selectedOrderId, products } = get()
    if (!selectedOrderId) return

    // Optimistic update
    set(s => {
      if (!s.activeOrder) return s
      const product  = products.find(p => p.id === product_id)
      const existing = s.activeOrder.items.find(i => i.product_id === product_id)
      const newItems = existing
        ? s.activeOrder.items.map(i =>
            i.product_id === product_id ? { ...i, quantity: i.quantity + quantity } : i)
        : [...s.activeOrder.items, {
            id: `tmp-${Date.now()}`, order_id: selectedOrderId,
            product_id, quantity, unit_price,
            notes: notes ?? '', product_name: product?.name ?? '', status: 'pending',
          }]
      return { activeOrder: { ...s.activeOrder, ...calcTotals(newItems, s.activeOrder.discount, s.activeOrder.discount_type), items: newItems } }
    })

    await window.api.orders.addItem({ order_id: selectedOrderId, product_id, quantity, unit_price, notes })
    get()._syncOrder()
    get().fetchOpenOrders()
  },

  // ── Update quantity — optimistic ──────────────────────────────
  updateItem: async (item_id, quantity) => {
    const { selectedOrderId } = get()
    if (!selectedOrderId) return

    set(s => {
      if (!s.activeOrder) return s
      const newItems = quantity <= 0
        ? s.activeOrder.items.filter(i => i.id !== item_id)
        : s.activeOrder.items.map(i => i.id === item_id ? { ...i, quantity } : i)
      return { activeOrder: { ...s.activeOrder, ...calcTotals(newItems, s.activeOrder.discount, s.activeOrder.discount_type), items: newItems } }
    })

    await window.api.orders.updateItem({ item_id, quantity, order_id: selectedOrderId })
    get()._syncOrder()
    get().fetchOpenOrders()
  },

  removeItem: (item_id) => get().updateItem(item_id, 0),

  // ── Discount ──────────────────────────────────────────────────
  applyDiscount: async (discount, discount_type) => {
    const { selectedOrderId } = get()
    if (!selectedOrderId) return

    // Optimistic
    set(s => {
      if (!s.activeOrder) return s
      return { activeOrder: { ...s.activeOrder, discount, discount_type, ...calcTotals(s.activeOrder.items, discount, discount_type) } }
    })

    await window.api.orders.applyDiscount({ order_id: selectedOrderId, discount, discount_type })
    get().fetchOpenOrders()
  },

  // ── Pay ───────────────────────────────────────────────────────
  payOrder: async ({ payment_method, cash_given }) => {
    const { selectedOrderId } = get()
    if (!selectedOrderId) return { success: false }
    const result = await window.api.orders.pay({ order_id: selectedOrderId, payment_method, cash_given })
    if (result.success) {
      set({ selectedOrderId: null, activeOrder: null })
      get().fetchOpenOrders()
    }
    return result
  },

  // ── Cancel ────────────────────────────────────────────────────
  cancelOrder: async (orderId) => {
    const result = await window.api.orders.cancel({ order_id: orderId })
    if (result.success) {
      if (get().selectedOrderId === orderId) set({ selectedOrderId: null, activeOrder: null })
      get().fetchOpenOrders()
    }
    return result
  },
}))

export default useOrdersStore
