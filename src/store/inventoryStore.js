import { create } from 'zustand'

const useInventoryStore = create((set, get) => ({
  products:     [],
  movements:    [],
  selectedId:   null,
  isLoading:    false,
  isLoadingMov: false,

  async fetchProducts() {
    set({ isLoading: true })
    try {
      const products = await window.api.inventory.getProducts()
      set({ products })
    } catch (err) {
      console.error('[Inventory] fetchProducts error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  async selectProduct(id) {
    set({ selectedId: id })
    if (!id) { set({ movements: [] }); return }
    set({ isLoadingMov: true })
    try {
      const movements = await window.api.inventory.getMovements({ product_id: id })
      set({ movements })
    } catch (err) {
      console.error('[Inventory] getMovements error:', err)
    } finally {
      set({ isLoadingMov: false })
    }
  },

  async adjust({ product_id, type, qty, notes, user_id }) {
    const result = await window.api.inventory.adjust({ product_id, type, qty, notes, user_id })
    if (result.success) {
      // Optimistic update on the product list
      set(s => ({
        products: s.products.map(p =>
          p.id === product_id ? { ...p, stock: result.qty_after } : p
        ),
      }))
      // Reload movements if this product is open in the panel
      if (get().selectedId === product_id) {
        const movements = await window.api.inventory.getMovements({ product_id })
        set({ movements })
      }
    }
    return result
  },
}))

export default useInventoryStore
