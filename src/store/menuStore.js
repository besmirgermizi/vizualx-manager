import { create } from 'zustand'

const useMenuStore = create((set, get) => ({
  products:   [],
  categories: [],
  isLoading:  false,

  async fetchAll() {
    set({ isLoading: true })
    try {
      const [products, categories] = await Promise.all([
        window.api.products.listAll(),
        window.api.categories.list(),
      ])
      set({ products, categories })
    } catch (err) {
      console.error('[Menu] fetchAll error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  async saveProduct(data) {
    if (data.id) {
      await window.api.products.update(data)
    } else {
      await window.api.products.create(data)
    }
    await get().fetchAll()
  },

  async toggleProduct(id) {
    // Optimistic update
    set(s => ({
      products: s.products.map(p =>
        p.id === id ? { ...p, is_active: p.is_active ? 0 : 1 } : p
      ),
    }))
    await window.api.products.toggleActive({ id })
  },

  async saveCategory(data) {
    if (data.id) {
      await window.api.categories.update(data)
    } else {
      await window.api.categories.create(data)
    }
    await get().fetchAll()
  },

  async deleteCategory(id) {
    const result = await window.api.categories.delete({ id })
    if (result.success) await get().fetchAll()
    return result
  },
}))

export default useMenuStore
