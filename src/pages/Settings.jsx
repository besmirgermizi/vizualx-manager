import { useEffect, useState, useCallback } from 'react'
import {
  Building2, FileText, Coins, Percent, Printer,
  CheckCircle, Loader2, Palette, Upload, Trash2,
  BookOpen, ChevronDown, ChevronUp, Pencil, X,
  Mail, KeyRound, Eye, EyeOff, AlertTriangle,
  Package, Phone, Receipt, SlidersHorizontal,
  Monitor, LayoutDashboard, Table2, Plus, ShieldAlert,
  RotateCcw,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useSettingsStore  from '@/store/settingsStore'
import useTemplatesStore from '@/store/templatesStore'
import useAuthStore      from '@/store/authStore'
import ReceiptPreview    from '@/components/ReceiptPreview'

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground ' +
  'placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

const CURRENCIES = [
  { value: 'L', label: 'Lek (L)'    },
  { value: '€', label: 'Euro (€)'   },
  { value: '$', label: 'Dollar ($)' },
]

function Section({ icon: Icon, title, children }) {
  return (
    <div className="bg-card border border-border/40 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-border/40 bg-secondary/20">
        <Icon size={15} className="text-primary/70" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <div className="px-5 py-4 space-y-4">
        {children}
      </div>
    </div>
  )
}

function Field({ label, children, half }) {
  return (
    <div className={half ? 'flex-1 min-w-0' : ''}>
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {label}
      </p>
      {children}
    </div>
  )
}

function Row({ children }) {
  return <div className="flex gap-3">{children}</div>
}

// ─── Logo preview box ─────────────────────────────────────────────
function LogoPreview({ url }) {
  if (url) {
    return (
      <div className="w-32 h-32 rounded-xl border border-border/50 bg-secondary/30 flex items-center justify-center overflow-hidden flex-shrink-0">
        <img
          src={url}
          alt="Logo biznesi"
          className="w-full h-full object-contain p-3"
          onError={e => { e.currentTarget.style.display = 'none' }}
        />
      </div>
    )
  }
  return (
    <div className="w-32 h-32 rounded-xl border-2 border-dashed border-border/40 bg-secondary/20 flex flex-col items-center justify-center gap-1.5 flex-shrink-0">
      <div className="w-10 h-10 rounded-lg bg-secondary/60 flex items-center justify-center">
        <Palette size={18} className="text-muted-foreground/30" />
      </div>
      <p className="text-[10px] text-muted-foreground/40 text-center leading-tight px-2">
        Asnjë logo
      </p>
    </div>
  )
}

// ─── Placeholder reference list ───────────────────────────────────
const PLACEHOLDERS = [
  { key: '{{business_name}}',         desc: 'Emri i biznesit' },
  { key: '{{business_address}}',      desc: 'Adresa e biznesit' },
  { key: '{{business_phone}}',        desc: 'Telefoni i biznesit' },
  { key: '{{business_nipt}}',         desc: 'NIPT i biznesit' },
  { key: '{{employee_full_name}}',    desc: 'Emri i plotë i punonjësit' },
  { key: '{{employee_position}}',     desc: 'Pozicioni i punonjësit' },
  { key: '{{employee_salary}}',       desc: 'Rroga mujore' },
  { key: '{{contract_date}}',         desc: 'Data e gjenerimit' },
  { key: '{{employment_start_date}}', desc: 'Data e fillimit të punës (hire_date)' },
  { key: '{{employment_end_date}}',   desc: 'Data e mbarimit (— nëse e pa-vendosur)' },
  { key: '{{employment_end_reason}}', desc: 'Arsyeja e largimit — zgjidhni gjatë gjenerimit (vetëm referencë)' },
]

// ─── Document Templates section ───────────────────────────────────
function DocumentTemplates() {
  const { templates, isLoading, isSaving, fetchAll, saveTemplate } = useTemplatesStore()

  const [activeType,   setActiveType]   = useState('contract')
  const [isEditing,    setIsEditing]    = useState(false)
  const [draftTitle,   setDraftTitle]   = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [saved,        setSaved]        = useState(false)
  const [saveErr,      setSaveErr]      = useState('')
  const [showPhKeys,   setShowPhKeys]   = useState(false)

  useEffect(() => { fetchAll() }, [])

  const current = templates.find(t => t.type === activeType)

  function startEdit() {
    if (!current) return
    setDraftTitle(current.title)
    setDraftContent(current.content)
    setIsEditing(true)
    setSaved(false); setSaveErr('')
  }

  function cancelEdit() {
    setIsEditing(false)
    setSaved(false); setSaveErr('')
  }

  function switchTab(type) {
    setActiveType(type)
    setIsEditing(false)
    setSaved(false); setSaveErr('')
  }

  async function handleSave() {
    if (!current) return
    setSaved(false); setSaveErr('')
    const result = await saveTemplate(current.id, { title: draftTitle, content: draftContent })
    if (result.success) {
      setSaved(true)
      setIsEditing(false)
      setTimeout(() => setSaved(false), 3000)
    } else {
      setSaveErr(result.error ?? 'Gabim gjatë ruajtjes')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 size={18} className="animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-3">

      {/* Tab switcher */}
      <div className="flex gap-1 bg-secondary/50 rounded-lg p-0.5 border border-border/40">
        {[
          { type: 'contract',  label: 'Kontratë Pune' },
          { type: 'reference', label: 'Referencë Pune' },
        ].map(tab => (
          <button
            key={tab.type}
            onClick={() => switchTab(tab.type)}
            className={cn(
              'flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors',
              activeType === tab.type
                ? 'bg-card text-foreground shadow-sm border border-border/30'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {current && !isEditing && (
        /* ── Preview mode ── */
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-foreground">{current.title}</p>
            <div className="flex items-center gap-2">
              {saved && (
                <span className="flex items-center gap-1 text-xs text-green-400">
                  <CheckCircle size={11} /> Ruajtur
                </span>
              )}
              <Button
                size="sm" variant="outline"
                onClick={startEdit}
                className="h-7 px-2.5 gap-1.5 text-xs"
              >
                <Pencil size={11} /> Ndrysho
              </Button>
            </div>
          </div>

          {/* Content preview — truncated */}
          <div className="relative bg-secondary/20 border border-border/30 rounded-lg px-3 py-2.5 max-h-28 overflow-hidden">
            <pre className="text-[11px] font-mono text-muted-foreground/70 leading-relaxed whitespace-pre-wrap">
              {current.content.slice(0, 320)}{current.content.length > 320 ? '…' : ''}
            </pre>
            <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-secondary/50 to-transparent pointer-events-none rounded-b-lg" />
          </div>
        </div>
      )}

      {current && isEditing && (
        /* ── Edit mode ── */
        <>
          <Field label="Titulli i dokumentit">
            <input
              className={inputCls}
              value={draftTitle}
              onChange={e => setDraftTitle(e.target.value)}
              placeholder="Titulli..."
              autoFocus
            />
          </Field>

          <Field label="Përmbajtja">
            <textarea
              className={cn(inputCls, 'font-mono text-xs leading-relaxed resize-none')}
              rows={18}
              value={draftContent}
              onChange={e => setDraftContent(e.target.value)}
              spellCheck={false}
            />
          </Field>

          <div className="flex items-center gap-2">
            <Button
              size="sm" variant="outline"
              onClick={cancelEdit}
              className="h-8 px-3 gap-1.5 text-xs"
            >
              <X size={12} /> Anulo
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="h-8 px-3.5 gap-1.5"
            >
              {isSaving
                ? <Loader2 size={13} className="animate-spin" />
                : <CheckCircle size={13} />
              }
              Ruaj
            </Button>
            {saveErr && <span className="text-xs text-destructive">{saveErr}</span>}
          </div>
        </>
      )}

      {/* Placeholder reference — collapsible */}
      <div className="border border-border/30 rounded-lg overflow-hidden">
        <button
          onClick={() => setShowPhKeys(v => !v)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
        >
          <span className="font-semibold">Placeholder-t e disponueshëm</span>
          {showPhKeys ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
        {showPhKeys && (
          <div className="px-3 pb-3 pt-1 space-y-1.5 bg-secondary/10">
            {PLACEHOLDERS.map(p => (
              <div key={p.key} className="flex items-baseline gap-2 text-[11px]">
                <code className="font-mono text-primary/80 bg-primary/5 px-1.5 py-0.5 rounded flex-shrink-0 whitespace-nowrap">{p.key}</code>
                <span className="text-muted-foreground">{p.desc}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Password change section ──────────────────────────────────────
function PasswordChange() {
  const { user } = useAuthStore()

  const [oldPw,   setOldPw]   = useState('')
  const [newPw,   setNewPw]   = useState('')
  const [confPw,  setConfPw]  = useState('')
  const [showOld, setShowOld] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [isBusy,  setIsBusy]  = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState(false)

  const mismatch = confPw && newPw !== confPw
  const canSave  = oldPw && newPw.length >= 6 && newPw === confPw && !isBusy

  async function handleChange() {
    setIsBusy(true); setError(''); setSuccess(false)
    const result = await window.api.auth.changePassword({
      id: user.id,
      old_password: oldPw,
      new_password: newPw,
    })
    setIsBusy(false)
    if (result.success) {
      setSuccess(true)
      setOldPw(''); setNewPw(''); setConfPw('')
      setTimeout(() => setSuccess(false), 4000)
    } else {
      setError(result.error ?? 'Gabim gjatë ndërrimit')
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Ndërroni fjalëkalimin e llogarisë tuaj aktuale.
      </p>

      <Field label="Fjalëkalimi aktual">
        <div className="relative">
          <input
            type={showOld ? 'text' : 'password'}
            className={inputCls + ' pr-10'}
            value={oldPw}
            placeholder="Fjalëkalimi aktual"
            onChange={e => setOldPw(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowOld(v => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showOld ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
      </Field>

      <Row>
        <Field label="Fjalëkalimi i ri (min 6 karaktere)" half>
          <div className="relative">
            <input
              type={showNew ? 'text' : 'password'}
              className={inputCls + ' pr-10'}
              value={newPw}
              placeholder="Fjalëkalimi i ri"
              onChange={e => setNewPw(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowNew(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </Field>
        <Field label="Konfirmo fjalëkalimin" half>
          <input
            type={showNew ? 'text' : 'password'}
            className={cn(inputCls, mismatch && 'border-destructive/50')}
            value={confPw}
            placeholder="Rifut fjalëkalimin"
            onChange={e => setConfPw(e.target.value)}
          />
          {mismatch && (
            <p className="text-[11px] text-destructive mt-1">Fjalëkalimet nuk përputhen</p>
          )}
        </Field>
      </Row>

      <div className="flex items-center gap-3">
        <Button
          size="sm"
          onClick={handleChange}
          disabled={!canSave}
          className="h-8 px-4 gap-1.5"
        >
          {isBusy
            ? <Loader2 size={13} className="animate-spin" />
            : <KeyRound size={13} />
          }
          Ndrysho fjalëkalimin
        </Button>

        {success && (
          <span className="flex items-center gap-1.5 text-xs text-green-400">
            <CheckCircle size={13} /> Fjalëkalimi u ndryshua me sukses
          </span>
        )}
        {error && (
          <span className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertTriangle size={13} /> {error}
          </span>
        )}
      </div>
    </div>
  )
}

// ─── Theme picker ─────────────────────────────────────────────────
const THEMES = [
  { id: '',             label: 'Dark Blue',   bg: '#1c2742', accent: '#3b82f6' },
  { id: 'theme-black',  label: 'Pure Black',  bg: '#0d0d0d', accent: '#3b82f6' },
  { id: 'theme-green',  label: 'Dark Green',  bg: '#0d1a15', accent: '#22c55e' },
  { id: 'theme-purple', label: 'Dark Purple', bg: '#130d1a', accent: '#a855f7' },
]
const THEME_CLASSES = ['theme-black', 'theme-green', 'theme-purple']

function ThemePicker() {
  const [active, setActive] = useState(() => localStorage.getItem('vizualx-theme') ?? '')

  function pick(id) {
    setActive(id)
    localStorage.setItem('vizualx-theme', id)
    const html = document.documentElement
    html.classList.remove(...THEME_CLASSES)
    if (id) html.classList.add(id)
  }

  return (
    <div className="flex gap-3 flex-wrap">
      {THEMES.map(t => (
        <button
          key={t.id}
          onClick={() => pick(t.id)}
          className={cn(
            'flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all',
            active === t.id
              ? 'border-primary scale-105 shadow-lg shadow-primary/10'
              : 'border-border/40 hover:border-border'
          )}
        >
          {/* Mini theme preview */}
          <div
            className="w-16 h-10 rounded-lg flex items-end p-1.5 gap-1 overflow-hidden"
            style={{ backgroundColor: t.bg }}
          >
            <div className="h-1.5 rounded flex-1 opacity-25" style={{ backgroundColor: t.accent }} />
            <div className="h-3 w-2 rounded" style={{ backgroundColor: t.accent }} />
          </div>
          <p className="text-[11px] font-medium text-foreground">{t.label}</p>
          {active === t.id && <CheckCircle size={12} className="text-primary" />}
        </button>
      ))}
    </div>
  )
}

// ─── POS layout picker ────────────────────────────────────────────
const POS_LAYOUTS = [
  {
    id:    'classic',
    label: 'Classic',
    desc:  'Lista e porosive në të majtë, produkte + kart djathtas',
    preview: (
      <div className="w-full h-12 rounded-lg bg-secondary/80 flex gap-1 p-1.5 overflow-hidden">
        {/* sidebar */}
        <div className="w-1/4 rounded bg-background/60 flex flex-col gap-0.5 p-1">
          {[1,2,3].map(i => <div key={i} className="h-1.5 rounded bg-muted-foreground/20 w-full" />)}
        </div>
        {/* grid + cart */}
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex gap-0.5">
            {[1,2,3,4].map(i => <div key={i} className="h-1.5 flex-1 rounded bg-primary/25" />)}
          </div>
          <div className="flex gap-1 flex-1">
            <div className="flex-1 grid grid-cols-3 gap-0.5">
              {[1,2,3,4,5,6].map(i => <div key={i} className="rounded bg-card border border-border/30" />)}
            </div>
            <div className="w-1/4 rounded bg-background/60" />
          </div>
        </div>
      </div>
    ),
  },
  {
    id:    'square',
    label: 'Square',
    desc:  'Grid i madh me produkte + kart djathtas, ideal për touch',
    preview: (
      <div className="w-full h-12 rounded-lg bg-secondary/80 flex gap-1 p-1.5 overflow-hidden">
        {/* big grid */}
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex gap-0.5">
            {[1,2,3].map(i => <div key={i} className="h-2 flex-1 rounded bg-primary/25" />)}
          </div>
          <div className="flex-1 grid grid-cols-4 gap-0.5">
            {[1,2,3,4,5,6,7,8].map(i => (
              <div key={i} className="rounded-md bg-card border border-border/30 flex flex-col items-center justify-center gap-0.5 p-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/40" />
                <div className="h-0.5 w-3 rounded bg-muted-foreground/20" />
              </div>
            ))}
          </div>
        </div>
        {/* cart */}
        <div className="w-1/4 rounded bg-background/60 flex flex-col justify-end p-1 gap-0.5">
          {[1,2].map(i => <div key={i} className="h-1.5 rounded bg-muted-foreground/15 w-full" />)}
          <div className="h-2.5 rounded bg-primary/60 w-full mt-0.5" />
        </div>
      </div>
    ),
  },
]

function LayoutPicker() {
  const [active, setActive] = useState(
    () => localStorage.getItem('vizualx-pos-layout') ?? 'classic'
  )

  function pick(id) {
    setActive(id)
    localStorage.setItem('vizualx-pos-layout', id)
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {POS_LAYOUTS.map(l => (
        <button
          key={l.id}
          onClick={() => pick(l.id)}
          className={cn(
            'flex flex-col gap-2.5 p-3 rounded-xl border-2 text-left transition-all',
            active === l.id
              ? 'border-primary shadow-lg shadow-primary/10 bg-primary/5'
              : 'border-border/40 hover:border-border'
          )}
        >
          {l.preview}
          <div>
            <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              {l.label}
              {active === l.id && <CheckCircle size={12} className="text-primary" />}
            </p>
            <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{l.desc}</p>
          </div>
        </button>
      ))}
    </div>
  )
}

// ─── Tables management section ────────────────────────────────────
function TablesManager() {
  const [tables,    setTables]    = useState([])
  const [loading,   setLoading]   = useState(true)
  const [adding,    setAdding]    = useState(false)
  const [newLabel,  setNewLabel]  = useState('')
  const [isBusy,    setIsBusy]    = useState(false)
  const [error,     setError]     = useState('')
  const [editId,    setEditId]    = useState(null)
  const [editLabel, setEditLabel] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const rows = await window.api.tables.list()
    setTables(rows)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleAdd() {
    if (!newLabel.trim()) return
    setIsBusy(true); setError('')
    // table_number auto-assigned by backend, label as name
    const result = await window.api.tables.create({ name: newLabel.trim() })
    setIsBusy(false)
    if (result.success) {
      setNewLabel(''); setAdding(false)
      load()
    } else {
      setError(result.error ?? 'Gabim gjatë shtimit')
    }
  }

  async function handleDelete(id) {
    setIsBusy(true); setError('')
    const result = await window.api.tables.delete(id)
    setIsBusy(false)
    if (result.success) {
      load()
    } else {
      setError(result.error ?? 'Gabim gjatë fshirjes')
    }
  }

  async function handleRename(id) {
    if (!editLabel.trim()) return
    setIsBusy(true); setError('')
    const result = await window.api.tables.update({ id, name: editLabel.trim() })
    setIsBusy(false)
    if (result.success !== false) {
      setEditId(null); setEditLabel('')
      load()
    } else {
      setError(result.error ?? 'Gabim gjatë riemërtimit')
    }
  }

  if (loading) {
    return <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground"><Loader2 size={14} className="animate-spin" /> Duke ngarkuar...</div>
  }

  return (
    <div className="space-y-3">
      {/* Table list */}
      <div className="divide-y divide-border/20 rounded-lg border border-border/30 overflow-hidden">
        {tables.length === 0 && (
          <div className="py-4 text-center text-xs text-muted-foreground/50">Asnjë tavolinë e regjistruar</div>
        )}
        {tables.map(t => (
          <div key={t.id} className="flex items-center gap-2 px-3 py-2 bg-secondary/10 hover:bg-secondary/20 transition-colors">
            <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-[11px] font-bold text-primary">{t.table_number}</span>
            </div>
            {editId === t.id ? (
              <>
                <input
                  className={inputCls + ' h-7 py-0 flex-1 text-xs'}
                  value={editLabel}
                  onChange={e => setEditLabel(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleRename(t.id); if (e.key === 'Escape') setEditId(null) }}
                  autoFocus
                />
                <button onClick={() => handleRename(t.id)} disabled={isBusy}
                  className="p-1 rounded hover:bg-green-500/10 text-green-400 hover:text-green-300 transition-colors">
                  <CheckCircle size={14} />
                </button>
                <button onClick={() => setEditId(null)}
                  className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <X size={14} />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-xs text-foreground">{t.name || `Tavolina ${t.table_number}`}</span>
                <span className={cn(
                  'text-[10px] px-1.5 py-0.5 rounded font-medium',
                  t.status === 'free'
                    ? 'bg-green-500/10 text-green-400'
                    : t.status === 'occupied'
                    ? 'bg-amber-500/10 text-amber-400'
                    : 'bg-secondary text-muted-foreground'
                )}>
                  {t.status === 'free' ? 'Lirë' : t.status === 'occupied' ? 'Zënë' : t.status}
                </span>
                <button onClick={() => { setEditId(t.id); setEditLabel(t.name || '') }} disabled={isBusy}
                  className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <Pencil size={13} />
                </button>
                <button onClick={() => handleDelete(t.id)} disabled={isBusy}
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Add table */}
      {adding ? (
        <div className="flex items-center gap-2">
          <input
            className={inputCls + ' flex-1'}
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Emri i tavolinës (opsional)"
            onKeyDown={e => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') { setAdding(false); setNewLabel('') } }}
            autoFocus
          />
          <Button size="sm" onClick={handleAdd} disabled={isBusy} className="h-8 px-3 gap-1.5">
            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
            Shto
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setAdding(false); setNewLabel('') }} className="h-8 px-3">
            <X size={13} />
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)} className="h-8 gap-1.5">
          <Plus size={13} /> Shto tavolinë
        </Button>
      )}

      {error && (
        <p className="text-xs text-destructive flex items-center gap-1.5">
          <AlertTriangle size={12} /> {error}
        </p>
      )}

      <p className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
        Numri i tavolinës caktohet automatikisht. Tavolinat me porosi aktive <strong className="text-foreground/60">nuk mund të fshihen</strong>.
      </p>
    </div>
  )
}

// ─── Admin danger zone ────────────────────────────────────────────
function AdminDangerZone() {
  const [confirm, setConfirm] = useState(false)
  const [busy,    setBusy]    = useState(false)
  const [done,    setDone]    = useState(false)
  const [err,     setErr]     = useState('')

  async function handleReset() {
    setBusy(true); setErr('')
    const result = await window.api.admin.resetData()
    setBusy(false)
    if (result.success) {
      setDone(true)
      setConfirm(false)
      setTimeout(() => setDone(false), 5000)
    } else {
      setErr(result.error ?? 'Gabim gjatë pastrimit')
    }
  }

  return (
    <div className="space-y-3">
      <div className="bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-3 space-y-2">
        <div className="flex items-start gap-2">
          <AlertTriangle size={14} className="text-destructive/70 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-muted-foreground leading-relaxed">
            <p className="font-semibold text-destructive/80 mb-1">Kjo veprim është e pakthyeshme!</p>
            <p>Do të fshihen të gjitha:</p>
            <ul className="mt-1 space-y-0.5 text-muted-foreground/70">
              <li>• Porositë dhe artikujt e porosive</li>
              <li>• Faturat dhe pagesat</li>
              <li>• Turnet e punës</li>
              <li>• Shpenzimet dhe pagesat e stafit</li>
              <li>• Lëvizjet e inventarit</li>
            </ul>
            <p className="mt-1.5 text-foreground/60">Ruhen: cilësimet, stafi, menuja, tavolinat.</p>
          </div>
        </div>
      </div>

      {!confirm ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setConfirm(true)}
          className="h-8 gap-1.5 border-destructive/30 text-destructive/70 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/50"
        >
          <RotateCcw size={13} /> Pastro të gjitha të dhënat
        </Button>
      ) : (
        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-lg p-3">
          <div className="flex-1">
            <p className="text-xs font-semibold text-destructive">Jeni i sigurt?</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Të gjitha të dhënat operative do të fshihen përgjithmonë.</p>
          </div>
          <Button
            size="sm"
            onClick={handleReset}
            disabled={busy}
            className="h-8 px-3 gap-1.5 bg-destructive hover:bg-destructive/90 text-white"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
            Po, pastro
          </Button>
          <Button
            size="sm" variant="outline"
            onClick={() => setConfirm(false)}
            className="h-8 px-3"
          >
            <X size={13} />
          </Button>
        </div>
      )}

      {done && (
        <p className="text-xs text-green-400 flex items-center gap-1.5">
          <CheckCircle size={12} /> Të dhënat u pastruan me sukses. Programi është rivendosur.
        </p>
      )}
      {err && (
        <p className="text-xs text-destructive flex items-center gap-1.5">
          <AlertTriangle size={12} /> {err}
        </p>
      )}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────
export default function Settings() {
  const {
    settings, logoUrl, isLoading, isSaving,
    fetchSettings, saveSettings, uploadLogo, removeLogo,
  } = useSettingsStore()

  const [tab,        setTab]        = useState('config') // 'config' | 'receipt'
  const [form,       setForm]       = useState(null)
  const [saved,      setSaved]      = useState(false)
  const [saveError,  setSaveError]  = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // Receipt preview controls (not persisted — visual only)
  const [receiptWidthMm, setReceiptWidthMm] = useState(80)  // 50–120 mm (80mm = standard thermal)
  const [receiptZoom,    setReceiptZoom]    = useState(1.0) // 0.75–1.4
  const [logoMaxHeight,  setLogoMaxHeight]  = useState(56)  // 24–112 px

  useEffect(() => { fetchSettings() }, [])

  useEffect(() => {
    if (settings) setForm(f => ({ ...settings, ...(f ?? {}) }))
  }, [settings])

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={22} className="animate-spin text-muted-foreground" />
      </div>
    )
  }

  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSave() {
    setSaved(false); setSaveError('')
    const { business_logo, ...rest } = form
    const result = await saveSettings(rest)
    if (result?.success) {
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } else {
      setSaveError(result?.error ?? 'Gabim gjatë ruajtjes')
    }
  }

  async function handleUpload() {
    setIsUploading(true); setUploadError('')
    const result = await uploadLogo()
    setIsUploading(false)
    if (!result.success && !result.canceled) {
      setUploadError(result.error ?? 'Gabim gjatë ngarkimit')
    }
  }

  async function handleRemove() {
    setUploadError('')
    await removeLogo()
  }

  // ── Tab definitions ───────────────────────────────────────────
  const TABS = [
    { id: 'config',  label: 'Konfigurimi',  icon: Building2 },
    { id: 'receipt', label: 'Kupon — Preview', icon: Receipt  },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between px-5 py-2.5 border-b border-border/50 flex-shrink-0">
        {/* Tab switcher */}
        <div className="flex items-center gap-0.5">
          {TABS.map(t => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors',
                  tab === t.id
                    ? 'bg-primary/15 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <Icon size={13} />
                {t.label}
              </button>
            )
          })}
        </div>

        {/* Save button */}
        <div className="flex items-center gap-2">
          {saved && (
            <span className="flex items-center gap-1.5 text-xs text-green-400">
              <CheckCircle size={13} /> Ruajtur
            </span>
          )}
          {saveError && (
            <span className="text-xs text-destructive">{saveError}</span>
          )}
          <Button size="sm" onClick={handleSave} disabled={isSaving} className="h-8 px-3.5 gap-1.5">
            {isSaving
              ? <Loader2 size={13} className="animate-spin" />
              : <CheckCircle size={13} />
            }
            Ruaj cilësimet
          </Button>
        </div>
      </div>

      {/* ── TAB: Konfigurimi ── */}
      {tab === 'config' && (
        <div className="flex-1 overflow-y-auto p-5">
          <div className="max-w-2xl mx-auto space-y-4">

            {/* Business info */}
            <Section icon={Building2} title="Informacioni i biznesit">
              <Field label="Emri i biznesit">
                <input
                  className={inputCls}
                  value={form.business_name}
                  placeholder="p.sh. Bar & Restorant Kuçedra"
                  onChange={e => upd('business_name', e.target.value)}
                />
              </Field>
              <Row>
                <Field label="Nr. Telefoni" half>
                  <div className="relative">
                    <Phone size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none" />
                    <input
                      className={inputCls + ' pl-8'}
                      value={form.business_phone}
                      placeholder="+355 69 XXX XXXX"
                      onChange={e => upd('business_phone', e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="NIPT" half>
                  <input
                    className={inputCls}
                    value={form.tax_id}
                    placeholder="p.sh. L91234567A"
                    onChange={e => upd('tax_id', e.target.value)}
                  />
                </Field>
              </Row>
              <Row>
                <Field label="Email biznesi" half>
                  <div className="relative">
                    <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none" />
                    <input
                      className={inputCls + ' pl-8'}
                      type="email"
                      value={form.business_email}
                      placeholder="kontakt@biznesi.al"
                      onChange={e => upd('business_email', e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Adresa" half>
                  <input
                    className={inputCls}
                    value={form.business_address}
                    placeholder="Rruga, Nr., Qyteti"
                    onChange={e => upd('business_address', e.target.value)}
                  />
                </Field>
              </Row>
            </Section>

            {/* Branding */}
            <Section icon={Palette} title="Branding & Logoja">
              <div className="flex items-start gap-5">
                <LogoPreview url={logoUrl} />
                <div className="flex-1 min-w-0 space-y-3">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Logoja shfaqet në <strong className="text-foreground/70">kupona</strong>,{' '}
                    <strong className="text-foreground/70">kontrata</strong> dhe{' '}
                    <strong className="text-foreground/70">referenca</strong>.
                    Formatet: <span className="font-mono text-foreground/60">PNG · JPG · SVG · WebP</span>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={handleUpload} disabled={isUploading} className="h-8 gap-1.5">
                      {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      {logoUrl ? 'Ndrysho logon' : 'Ngarko logon'}
                    </Button>
                    {logoUrl && (
                      <Button size="sm" variant="outline" onClick={handleRemove}
                        className="h-8 gap-1.5 border-destructive/30 text-destructive/70 hover:bg-destructive/10 hover:text-destructive">
                        <Trash2 size={13} /> Hiq logon
                      </Button>
                    )}
                  </div>
                  {logoUrl && !uploadError && (
                    <p className="text-[11px] text-green-400 flex items-center gap-1.5">
                      <CheckCircle size={11} /> Logoja është ngarkuar
                    </p>
                  )}
                  {uploadError && <p className="text-[11px] text-destructive">{uploadError}</p>}
                  <div className="text-[10px] text-muted-foreground/50 bg-secondary/30 rounded-lg px-3 py-2 leading-relaxed border border-border/20">
                    <p>Rezolucioni i rekomanduar: <span className="font-mono">512×512 px</span></p>
                    <p>SVG preferohet — sfond transparent jep rezultat më të mirë</p>
                  </div>
                </div>
              </div>
            </Section>

            {/* Document Templates */}
            <Section icon={BookOpen} title="Dokumente & Kontrata">
              <DocumentTemplates />
            </Section>

            {/* Financial */}
            <Section icon={Coins} title="Konfigurimi financiar">
              <Row>
                <Field label="Monedha" half>
                  <select className={inputCls} value={form.currency}
                    onChange={e => upd('currency', e.target.value)}>
                    {CURRENCIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Norma e TVSH-së (%)" half>
                  <div className="relative">
                    <input type="number" min="0" max="100" step="1"
                      className={inputCls + ' pr-8'} value={form.vat_rate} placeholder="0"
                      onChange={e => upd('vat_rate', e.target.value)} />
                    <Percent size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  </div>
                </Field>
              </Row>
              <div className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                TVSH-ja shfaqet vetëm në raporte. Nëse nuk aplikohet, lini 0.
              </div>
            </Section>

            {/* Receipt footer */}
            <Section icon={Printer} title="Fatura & printimi">
              <Field label="Tekst në fundin e faturës">
                <textarea className={cn(inputCls, 'resize-none')} rows={3}
                  value={form.receipt_footer} placeholder="Faleminderit për vizitën!"
                  onChange={e => upd('receipt_footer', e.target.value)} />
              </Field>
              <div className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                Ky tekst shfaqet në fund të çdo fature. Shikoni pamjen live në skedën <strong className="text-foreground/60">Kupon — Preview</strong>.
              </div>
            </Section>

            {/* Inventory */}
            <Section icon={Package} title="Inventari & Paralajmërime">
              <Row>
                <Field label="Kufi i stokut të ulët (njësi)" half>
                  <input type="number" min="0" step="1" className={inputCls}
                    value={form.low_stock_threshold} placeholder="5"
                    onChange={e => upd('low_stock_threshold', e.target.value)} />
                </Field>
              </Row>
              <div className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                Produktet me stok nën këtë kufi shënojnë paralajmërim{' '}
                <span className="text-amber-400 font-semibold">Stok i ulët</span>.
              </div>
            </Section>

            {/* Theme */}
            <Section icon={Monitor} title="Tema e aplikacionit">
              <ThemePicker />
              <p className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                Tema aplikohet menjëherë dhe ruhet edhe pas rindezjes.
              </p>
            </Section>

            {/* POS Layout */}
            <Section icon={LayoutDashboard} title="Paraqitja e POS">
              <LayoutPicker />
              <p className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                Paraqitja zbatohet herën tjetër që hapni faqen e Porosive. <strong className="text-foreground/60">Square</strong> është ideal për ekrane touch.
              </p>
            </Section>

            {/* Password */}
            <Section icon={KeyRound} title="Ndërrimi i fjalëkalimit">
              <PasswordChange />
            </Section>

            {/* App info */}
            <Section icon={FileText} title="Informacion i aplikacionit">
              <div className="divide-y divide-border/20">
                {[
                  ['Versioni',                '1.0.0'],
                  ['Platforma',               typeof process !== 'undefined' ? process.platform : 'web'],
                  ['Framework',               'Electron + React + SQLite'],
                  ['Gjenerimi i dokumenteve', 'pdf-lib + Calibri'],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between py-2 text-xs text-muted-foreground">
                    <span>{label}</span>
                    <span className="font-mono text-foreground/70">{val}</span>
                  </div>
                ))}
              </div>
            </Section>

          </div>
        </div>
      )}

      {/* ── TAB: Kupon — Preview ── */}
      {tab === 'receipt' && (
        <div className="flex-1 overflow-hidden flex">

          {/* Left — receipt config form */}
          <div className="w-80 flex-shrink-0 border-r border-border/50 overflow-y-auto p-5 space-y-4">
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Ndryshimet shfaqen menjëherë në preview. Klikoni{' '}
              <strong className="text-foreground/60">Ruaj cilësimet</strong> kur jeni gati.
            </p>

            {/* ── Logo ──────────────────────────────────────── */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Logo</p>
              <div className="flex items-center gap-3">
                <LogoPreview url={logoUrl} />
                <div className="space-y-2 flex-1 min-w-0">
                  <Button size="sm" variant="outline" onClick={handleUpload} disabled={isUploading}
                    className="h-7 px-2.5 gap-1.5 text-xs w-full">
                    {isUploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
                    {logoUrl ? 'Ndrysho' : 'Ngarko'}
                  </Button>
                  {logoUrl && (
                    <Button size="sm" variant="outline" onClick={handleRemove}
                      className="h-7 px-2.5 gap-1.5 text-xs w-full border-destructive/30 text-destructive/70 hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 size={11} /> Hiq logon
                    </Button>
                  )}
                </div>
              </div>

              {/* Logo size slider */}
              {logoUrl && (
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] text-muted-foreground/70">Madhësia e logos</p>
                    <span className="text-[10px] font-mono text-foreground/60">{logoMaxHeight}px</span>
                  </div>
                  <input
                    type="range" min="24" max="112" step="4"
                    value={logoMaxHeight}
                    onChange={e => setLogoMaxHeight(Number(e.target.value))}
                    className="w-full accent-primary h-1.5 cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                    <span>S</span><span>L</span>
                  </div>
                </div>
              )}
            </div>

            <Field label="Emri i lokalit">
              <input className={inputCls} value={form.business_name}
                placeholder="p.sh. Bar Kuçedra"
                onChange={e => upd('business_name', e.target.value)} />
            </Field>

            <Field label="Adresa">
              <input className={inputCls} value={form.business_address}
                placeholder="Rruga, Nr., Qyteti"
                onChange={e => upd('business_address', e.target.value)} />
            </Field>

            <Field label="Telefon">
              <input className={inputCls} value={form.business_phone}
                placeholder="+355 69 XXX XXXX"
                onChange={e => upd('business_phone', e.target.value)} />
            </Field>

            <Field label="NIPT">
              <input className={inputCls} value={form.tax_id}
                placeholder="L91234567A"
                onChange={e => upd('tax_id', e.target.value)} />
            </Field>

            <Row>
              <Field label="Monedha" half>
                <select className={inputCls} value={form.currency}
                  onChange={e => upd('currency', e.target.value)}>
                  {CURRENCIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="TVSH (%)" half>
                <div className="relative">
                  <input type="number" min="0" max="100"
                    className={inputCls + ' pr-7'} value={form.vat_rate} placeholder="0"
                    onChange={e => upd('vat_rate', e.target.value)} />
                  <Percent size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none" />
                </div>
              </Field>
            </Row>

            <Field label="Footer faturë">
              <textarea className={cn(inputCls, 'resize-none text-xs')} rows={3}
                value={form.receipt_footer}
                placeholder="Faleminderit për vizitën!"
                onChange={e => upd('receipt_footer', e.target.value)} />
            </Field>

            {/* ── Dimensionet e kuponit ──────────────────────── */}
            <div className="border-t border-border/30 pt-4 space-y-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                <SlidersHorizontal size={11} />
                <span>Dimensionet e kuponit</span>
              </div>

              {/* Width */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] text-muted-foreground/70">Gjerësia</p>
                  <span className="text-[10px] font-mono text-foreground/60">{receiptWidthMm}mm</span>
                </div>
                <input
                  type="range" min="50" max="120" step="2"
                  value={receiptWidthMm}
                  onChange={e => setReceiptWidthMm(Number(e.target.value))}
                  className="w-full accent-primary h-1.5 cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                  <span>50mm</span><span>58mm</span><span>80mm</span><span>120mm</span>
                </div>
              </div>

              {/* Zoom (height perception) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] text-muted-foreground/70">Zoom / Lartësia</p>
                  <span className="text-[10px] font-mono text-foreground/60">{Math.round(receiptZoom * 100)}%</span>
                </div>
                <input
                  type="range" min="0.75" max="1.4" step="0.05"
                  value={receiptZoom}
                  onChange={e => setReceiptZoom(Number(e.target.value))}
                  className="w-full accent-primary h-1.5 cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                  <span>75%</span><span>140%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right — live receipt preview */}
          <div className="flex-1 overflow-y-auto bg-secondary/20 flex flex-col items-center py-8 px-4 gap-4">

            {/* Preview label */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground/60 self-start ml-2">
              <Receipt size={13} />
              <span className="font-semibold uppercase tracking-wider">Pamja e kuponit — Live</span>
              <span className="bg-primary/15 text-primary text-[10px] px-2 py-0.5 rounded-full font-semibold ml-1">
                Shembull
              </span>
            </div>

            {/* Paper shadow wrapper — zoom applied here */}
            <div
              className="shadow-2xl rounded-sm overflow-visible origin-top"
              style={{
                boxShadow: '0 4px 32px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.08)',
                transform: `scale(${receiptZoom})`,
                transformOrigin: 'top center',
                marginBottom: `${Math.round((receiptZoom - 1) * 300)}px`,
              }}
            >
              <ReceiptPreview
                businessName={form.business_name}
                businessPhone={form.business_phone}
                businessAddress={form.business_address}
                taxId={form.tax_id}
                vatRate={Number(form.vat_rate) || 0}
                currency={form.currency || 'L'}
                receiptFooter={form.receipt_footer}
                logoUrl={logoUrl}
                receiptWidth={Math.round(receiptWidthMm * 3.7795)}
                logoMaxHeight={logoMaxHeight}
              />
            </div>

            {/* Disclaimer */}
            <p className="text-[10px] text-muted-foreground/35 text-center max-w-xs leading-relaxed mt-2">
              Ky është vetëm simulim. Produktet dhe vlerat janë shembull.
              Pamja finale varet nga printeri termik.
            </p>
          </div>
        </div>
      )}

    </div>
  )
}
