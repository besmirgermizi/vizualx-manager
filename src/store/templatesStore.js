import { create } from 'zustand'

const useTemplatesStore = create((set) => ({
  templates: [],
  isLoading: false,
  isSaving:  false,

  async fetchAll() {
    set({ isLoading: true })
    try {
      const templates = await window.api.templates.list()
      set({ templates })
    } catch (err) {
      console.error('[Templates] fetchAll error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  async saveTemplate(id, { title, content }) {
    set({ isSaving: true })
    try {
      const result = await window.api.templates.update({ id, title, content })
      if (result.success) {
        set(s => ({
          templates: s.templates.map(t => t.id === id ? { ...t, title, content } : t),
        }))
      }
      return result
    } catch (err) {
      console.error('[Templates] saveTemplate error:', err)
      return { success: false, error: err.message }
    } finally {
      set({ isSaving: false })
    }
  },
}))

export default useTemplatesStore
