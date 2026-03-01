import { useEffect } from 'react'
import TitleBar from '@/components/TitleBar'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import useAuthStore from '@/store/authStore'

const THEME_CLASSES = ['theme-black', 'theme-green', 'theme-purple']

export default function App() {
  const { isAuthenticated, user } = useAuthStore()

  // Apply persisted theme on startup
  useEffect(() => {
    const saved = localStorage.getItem('vizualx-theme') ?? ''
    const html = document.documentElement
    html.classList.remove(...THEME_CLASSES)
    if (saved) html.classList.add(saved)
  }, [])

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        {isAuthenticated && user ? <Dashboard /> : <Login />}
      </div>
    </div>
  )
}
