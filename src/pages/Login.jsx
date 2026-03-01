import { useState, useEffect, useRef } from 'react'
import { Eye, EyeOff, LogIn, Loader2, AlertCircle, ChefHat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import useAuthStore from '@/store/authStore'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState('')
  const [adminReady, setAdminReady] = useState(false)
  const usernameRef = useRef(null)

  const { login, isLoading, error, clearError } = useAuthStore()

  // Ensure default admin account exists on first launch
  useEffect(() => {
    const init = async () => {
      if (window.api) {
        await window.api.auth.createDefaultAdmin()
      }
      setAdminReady(true)
      usernameRef.current?.focus()
    }
    init()
  }, [])

  // Sync store error to local
  useEffect(() => {
    if (error) setLocalError(error)
  }, [error])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLocalError('')
    clearError()

    if (!username.trim()) {
      setLocalError('Shkruani emrin e përdoruesit')
      return
    }
    if (!password) {
      setLocalError('Shkruani fjalëkalimin')
      return
    }

    await login(username.trim(), password)
  }

  const handleChange = () => {
    if (localError) { setLocalError(''); clearError() }
  }

  return (
    <div className="flex flex-col h-full bg-background animate-fade-in">
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'linear-gradient(#3b82f6 1px, transparent 1px), linear-gradient(90deg, #3b82f6 1px, transparent 1px)',
          backgroundSize: '50px 50px',
        }}
      />

      {/* Glow orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-blue-700/10 rounded-full blur-3xl pointer-events-none" />

      {/* Login card */}
      <div className="flex flex-1 items-center justify-center relative z-10">
        <div className="w-full max-w-sm animate-slide-up">
          {/* Logo / Brand */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-500/30 mb-4">
              <ChefHat size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              VizualX Manager
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Sistemi POS për bare & restorante
            </p>
          </div>

          {/* Form card */}
          <div className="glass rounded-xl p-8 shadow-xl">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div className="space-y-1.5">
                <Label htmlFor="username">Emri i përdoruesit</Label>
                <Input
                  id="username"
                  ref={usernameRef}
                  type="text"
                  placeholder="admin"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); handleChange() }}
                  autoComplete="username"
                  disabled={isLoading || !adminReady}
                  className="h-11"
                />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password">Fjalëkalimi</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); handleChange() }}
                    autoComplete="current-password"
                    disabled={isLoading || !adminReady}
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Error message */}
              {localError && (
                <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2 text-destructive text-sm animate-fade-in">
                  <AlertCircle size={15} className="flex-shrink-0" />
                  <span>{localError}</span>
                </div>
              )}

              {/* Submit */}
              <Button
                type="submit"
                className="w-full h-11 text-sm font-semibold"
                disabled={isLoading || !adminReady}
              >
                {isLoading ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Duke u kyçur...
                  </>
                ) : !adminReady ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Duke u ngarkuar...
                  </>
                ) : (
                  <>
                    <LogIn size={16} className="mr-2" />
                    Hyr
                  </>
                )}
              </Button>
            </form>

            {/* Default credentials hint */}
            <div className="mt-5 pt-5 border-t border-border/50">
              <p className="text-xs text-center text-muted-foreground">
                Kreditencialet fillestare:{' '}
                <span className="text-foreground/70 font-mono">admin</span>
                {' / '}
                <span className="text-foreground/70 font-mono">admin123</span>
              </p>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-muted-foreground/50 mt-6">
            VizualX Manager v1.0 · © {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  )
}
