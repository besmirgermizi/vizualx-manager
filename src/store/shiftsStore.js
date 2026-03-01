import { create } from 'zustand'

const useShiftsStore = create((set, get) => ({
  shifts:      [],
  activeShift: null,
  isLoading:   false,

  async fetchAll() {
    set({ isLoading: true })
    try {
      const shifts = await window.api.shifts.list()
      set({ shifts })
    } catch (err) {
      console.error('[Shifts] fetchAll error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  async fetchActive() {
    try {
      const active = await window.api.shifts.getActive()
      set({ activeShift: active })
      return active
    } catch (err) {
      console.error('[Shifts] fetchActive error:', err)
      return null
    }
  },

  async openShift(userId) {
    const result = await window.api.shifts.open({ user_id: userId })
    await get().fetchActive()
    await get().fetchAll()
    return result
  },

  async closeShift({ id, cashAmount, notes }) {
    const result = await window.api.shifts.close({ id, cash_amount: cashAmount, notes })
    if (result.success) {
      set({ activeShift: null })
      await get().fetchAll()
      await get().fetchActive()
    }
    return result
  },

  async getSummary(shiftId) {
    return await window.api.shifts.getSummary({ shift_id: shiftId })
  },
}))

export default useShiftsStore
