import { create } from 'zustand'

const DEFAULTS = {
  business_name:       'VizualX Bar & Restaurant',
  business_address:    '',
  business_phone:      '',
  business_email:      '',
  tax_id:              '',
  currency:            'L',
  vat_rate:            '0',
  receipt_footer:      'Faleminderit për vizitën!',
  business_logo:       '',
  low_stock_threshold: '5',
}

const useSettingsStore = create((set, get) => ({
  settings:  { ...DEFAULTS },
  logoUrl:   null,   // file:// URL ready for <img src>
  isLoading: false,
  isSaving:  false,

  // Load all settings + resolve the logo file:// URL in one go
  async fetchSettings() {
    set({ isLoading: true })
    try {
      const [data, logoResult] = await Promise.all([
        window.api.settings.get(),
        window.api.branding.getLogoUrl(),
      ])
      set({
        settings: { ...DEFAULTS, ...data },
        logoUrl:  logoResult.url,
      })
    } catch (err) {
      console.error('[Settings] fetchSettings error:', err)
    } finally {
      set({ isLoading: false })
    }
  },

  // Persist a partial settings object
  async saveSettings(data) {
    set({ isSaving: true })
    try {
      const result = await window.api.settings.set(data)
      if (result.success) {
        set(s => ({ settings: { ...s.settings, ...data } }))
      }
      return result
    } catch (err) {
      console.error('[Settings] saveSettings error:', err)
      return { success: false, error: err.message }
    } finally {
      set({ isSaving: false })
    }
  },

  // Open native file-picker, copy file, update DB + local state
  async uploadLogo() {
    try {
      const result = await window.api.branding.uploadLogo()
      if (result.success) {
        set(s => ({
          logoUrl:  result.url,
          settings: { ...s.settings, business_logo: result.path },
        }))
      }
      return result
    } catch (err) {
      console.error('[Settings] uploadLogo error:', err)
      return { success: false, error: err.message }
    }
  },

  // Delete logo file + clear from DB + local state
  async removeLogo() {
    try {
      const result = await window.api.branding.removeLogo()
      if (result.success) {
        set(s => ({
          logoUrl:  null,
          settings: { ...s.settings, business_logo: '' },
        }))
      }
      return result
    } catch (err) {
      console.error('[Settings] removeLogo error:', err)
      return { success: false, error: err.message }
    }
  },
}))

export default useSettingsStore
