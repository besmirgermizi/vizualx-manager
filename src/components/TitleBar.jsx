import { useState, useEffect } from 'react'
import { Minus, Square, X, Maximize2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    const checkMax = async () => {
      if (window.api) {
        const max = await window.api.window.isMaximized()
        setIsMaximized(max)
      }
    }
    checkMax()
  }, [])

  const handleMinimize = () => window.api?.window.minimize()
  const handleMaximize = async () => {
    await window.api?.window.maximize()
    const max = await window.api?.window.isMaximized()
    setIsMaximized(max)
  }
  const handleClose = () => window.api?.window.close()

  return (
    <div className="drag-region flex items-center justify-between h-9 bg-background/95 border-b border-border/50 px-4 select-none flex-shrink-0">
      {/* App name / logo */}
      <div className="flex items-center gap-2 no-drag">
        <div className="w-5 h-5 rounded bg-primary flex items-center justify-center">
          <span className="text-primary-foreground text-xs font-bold">V</span>
        </div>
        <span className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">
          VizualX Manager
        </span>
      </div>

      {/* Window controls */}
      <div className="flex items-center no-drag">
        <button
          onClick={handleMinimize}
          className={cn(
            'flex items-center justify-center w-9 h-9',
            'text-muted-foreground hover:text-foreground hover:bg-secondary/80',
            'transition-colors'
          )}
        >
          <Minus size={14} />
        </button>
        <button
          onClick={handleMaximize}
          className={cn(
            'flex items-center justify-center w-9 h-9',
            'text-muted-foreground hover:text-foreground hover:bg-secondary/80',
            'transition-colors'
          )}
        >
          {isMaximized ? <Square size={12} /> : <Maximize2 size={12} />}
        </button>
        <button
          onClick={handleClose}
          className={cn(
            'flex items-center justify-center w-9 h-9',
            'text-muted-foreground hover:text-white hover:bg-destructive',
            'transition-colors'
          )}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
