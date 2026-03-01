import { create } from 'zustand'

const useStaffStore = create((set, get) => ({
  members:   [],
  isLoading: false,

  async fetchAll() {
    set({ isLoading: true })
    try {
      const members = await window.api.staff.list()
      set({ members })
    } catch (err) {
      console.error('[Staff] fetchAll error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  async createMember(data) {
    const result = await window.api.staff.create(data)
    if (result.id) await get().fetchAll()
    return result
  },

  async updateMember(data) {
    const result = await window.api.staff.update(data)
    if (result.success) await get().fetchAll()
    return result
  },

  async setPassword(id, password) {
    return await window.api.staff.setPassword({ id, password })
  },

  async toggleActive(id) {
    // Optimistic update
    set(s => ({
      members: s.members.map(m =>
        m.id === id ? { ...m, is_active: m.is_active ? 0 : 1 } : m
      ),
    }))
    await window.api.staff.toggleActive({ id })
  },

  async deleteMember(id) {
    const result = await window.api.staff.delete({ id })
    if (result.success) await get().fetchAll()
    return result
  },

  // ── File uploads ─────────────────────────────────────────────────

  async uploadPhoto(id) {
    const result = await window.api.staff.uploadPhoto({ id })
    if (result.success) {
      set(s => ({
        members: s.members.map(m =>
          m.id === id ? { ...m, photo_url: result.photo_url } : m
        ),
      }))
    }
    return result
  },

  async removePhoto(id) {
    const result = await window.api.staff.removePhoto({ id })
    if (result.success) {
      set(s => ({
        members: s.members.map(m =>
          m.id === id ? { ...m, photo_url: null } : m
        ),
      }))
    }
    return result
  },

  async uploadDocument(id) {
    const result = await window.api.staff.uploadDocument({ id })
    if (result.success) {
      set(s => ({
        members: s.members.map(m =>
          m.id === id ? { ...m, has_id_document: true } : m
        ),
      }))
    }
    return result
  },

  async removeDocument(id) {
    const result = await window.api.staff.removeDocument({ id })
    if (result.success) {
      set(s => ({
        members: s.members.map(m =>
          m.id === id ? { ...m, has_id_document: false } : m
        ),
      }))
    }
    return result
  },
}))

export default useStaffStore
