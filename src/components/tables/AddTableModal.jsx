import { useState } from 'react'
import { X, Plus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import useTablesStore from '@/store/tablesStore'

const SECTIONS = ['Salla Kryesore', 'Terraca', 'VIP', 'Bar', 'Kati i Dytë']

export default function AddTableModal({ open, onClose }) {
  const { createTable } = useTablesStore()
  const [form, setForm]     = useState({ name: '', capacity: '4', section: 'Salla Kryesore' })
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError]   = useState('')

  if (!open) return null

  function set(field, value) { setForm(f => ({ ...f, [field]: value })); setError('') }

  async function handleSubmit(e) {
    e.preventDefault()
    const capacity = parseInt(form.capacity)
    if (!capacity || capacity < 1) { setError('Kapaciteti duhet të jetë të paktën 1'); return }

    setIsBusy(true)
    try {
      await createTable({
        name:     form.name.trim() || undefined,
        capacity,
        section:  form.section,
      })
      onClose()
      setForm({ name: '', capacity: '4', section: 'Salla Kryesore' })
    } catch {
      setError('Gabim gjatë krijimit. Provoni sërisht.')
    }
    setIsBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm mx-4 animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <h3 className="font-semibold text-foreground">Shto tavolinë të re</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded hover:bg-secondary/60">
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tname">Emri (opsional)</Label>
            <Input
              id="tname"
              placeholder="p.sh. Tavolina e Gjelbër"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              disabled={isBusy}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tcap">Kapaciteti</Label>
              <Input
                id="tcap"
                type="number"
                min="1"
                max="30"
                value={form.capacity}
                onChange={e => set('capacity', e.target.value)}
                disabled={isBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tsec">Salla</Label>
              <select
                id="tsec"
                value={form.section}
                onChange={e => set('section', e.target.value)}
                disabled={isBusy}
                className="flex h-10 w-full rounded-md border border-input bg-input px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={isBusy}>
              Anulo
            </Button>
            <Button type="submit" className="flex-1" disabled={isBusy}>
              {isBusy
                ? <><Loader2 size={14} className="mr-2 animate-spin" /> Duke shtuar...</>
                : <><Plus size={14} className="mr-2" /> Shto</>
              }
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
