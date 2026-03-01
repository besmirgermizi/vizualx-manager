import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (username, password) => {
        set({ isLoading: true, error: null })
        try {
          const result = await window.api.auth.login({ username, password })
          if (result.success) {
            set({
              user: result.user,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            })
            return { success: true }
          } else {
            set({ isLoading: false, error: result.error })
            return { success: false, error: result.error }
          }
        } catch (err) {
          const msg = 'Gabim i papritur. Provoni sërisht.'
          set({ isLoading: false, error: msg })
          return { success: false, error: msg }
        }
      },

      logout: () => {
        set({ user: null, isAuthenticated: false, error: null })
      },

      clearError: () => set({ error: null }),

      hasRole: (role) => {
        const { user } = get()
        if (!user) return false
        const hierarchy = { admin: 4, manager: 3, cashier: 2, waiter: 1, bartender: 0, cleaner: 0 }
        return (hierarchy[user.role] ?? 0) >= (hierarchy[role] ?? 0)
      },
    }),
    {
      name: 'vizualx-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
)

export default useAuthStore
