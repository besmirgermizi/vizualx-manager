import { useState, useEffect } from 'react'
import { X, Loader2, LayoutGrid, User, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useOrdersStore from '@/store/ordersStore'
import useAuthStore   from '@/store/authStore'
import useShiftsStore from '@/store/shiftsStore'

export default function NewOrderModal({ open, onClose, defaultTableId }) {
  const { user }        = useAuthStore()
  const { openOrder }   = useOrdersStore()
  const { activeShift } = useShiftsStore()

  const [tables,    setTables]    = useState([])
  const [tableId,   setTableId]   = useState(defaultTableId ?? null)
  const [isWalkIn,  setIsWalkIn]  = useState(!defaultTableId)
  const [isLoading, setIsLoading] = useState(false)
  const [isBusy,    setIsBusy]    = useState(false)
  const [error,     setError]     = useState('')

  useEffect(() => {
    if (!open) return
    setTableId(defaultTableId ?? null)
    setIsWalkIn(!defaultTableId)
    setError('')

    setIsLoading(true)
    window.api.tables.list()
      .then(ts => setTables(ts.filter(t => t.status === 'free' || t.id === defaultTableId)))
      .catch(() => setTables([]))
      .finally(() => setIsLoading(false))
  }, [open, defaultTableId])

  if (!open) return null

  async function handleCreate() {
    if (!activeShift) { setError('Nuk ka turn aktiv. Hapni turnin fillimisht.'); return }
    setIsBusy(true)
    setError('')
    const result = await openOrder({ table_id: isWalkIn ? null : tableId, user_id: user?.id })
    setIsBusy(false)
    if (result?.success === false) {
      setError(result.error ?? 'Gabim gjatë hapjes së porosisë')
      return
    }
    onClose()
  }

  const canCreate = isWalkIn || !!tableId

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-96 animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-bold text-foreground">Porosi e re</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Walk-in / Table toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setIsWalkIn(false)}
              className={cn(
                'flex flex-col items-center gap-1.5 py-3 rounded-xl border text-sm font-medium transition-all',
                !isWalkIn
                  ? 'bg-primary/15 border-primary/30 text-primary'
                  : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
              )}
            >
              <LayoutGrid size={18} />
              Tavolinë
            </button>
            <button
              onClick={() => { setIsWalkIn(true); setTableId(null) }}
              className={cn(
                'flex flex-col items-center gap-1.5 py-3 rounded-xl border text-sm font-medium transition-all',
                isWalkIn
                  ? 'bg-primary/15 border-primary/30 text-primary'
                  : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
              )}
            >
              <User size={18} />
              Walk-in
            </button>
          </div>

          {/* Table selector */}
          {!isWalkIn && (
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">
                Zgjidh tavolinën
              </p>
              {isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 size={20} className="animate-spin text-primary" />
                </div>
              ) : tables.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Asnjë tavolinë e lirë
                </p>
              ) : (
                <div className="grid grid-cols-5 gap-1.5 max-h-40 overflow-y-auto">
                  {tables.map(t => (
                    <button
                      key={t.id}
                      onClick={() => setTableId(t.id)}
                      className={cn(
                        'py-2.5 rounded-lg text-sm font-bold border transition-all',
                        tableId === t.id
                          ? 'bg-primary/15 border-primary/40 text-primary'
                          : 'border-border/40 text-muted-foreground hover:border-border hover:bg-secondary/40'
                      )}
                    >
                      {t.table_number}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle size={14} className="flex-shrink-0" />
              {error}
            </div>
          )}

          <Button
            className="w-full h-10"
            disabled={!canCreate || isBusy}
            onClick={handleCreate}
          >
            {isBusy
              ? <><Loader2 size={14} className="mr-2 animate-spin" />Duke hapur...</>
              : 'Hap porosinë'
            }
          </Button>
        </div>
      </div>
    </div>
  )
}
