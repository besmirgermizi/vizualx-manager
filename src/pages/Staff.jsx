import { useEffect, useState, useMemo } from 'react'
import {
  Plus, Search, X, Loader2, Pencil,
  Phone, CreditCard, MapPin, Calendar, Briefcase,
  ShieldCheck, AlertTriangle, Trash2, Eye, EyeOff,
  ToggleLeft, ToggleRight, KeyRound, User,
  Camera, Upload, FileCheck, FileX, ExternalLink,
  FileText, DollarSign, TrendingUp, TrendingDown, Minus, FolderOpen,
  Activity, Receipt, Clock, Banknote, BarChart2, ChevronDown,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import useStaffStore from '@/store/staffStore'
import useAuthStore  from '@/store/authStore'

// ─── Config ───────────────────────────────────────────────────────
const ROLE_CFG = {
  admin:     { label: 'Administrator', bg: 'bg-purple-500/20', text: 'text-purple-400', badge: 'bg-purple-500/15 text-purple-400 border-purple-500/25' },
  manager:   { label: 'Menaxher',      bg: 'bg-blue-500/20',   text: 'text-blue-400',   badge: 'bg-blue-500/15   text-blue-400   border-blue-500/25'   },
  cashier:   { label: 'Arketar',       bg: 'bg-amber-500/20',  text: 'text-amber-400',  badge: 'bg-amber-500/15  text-amber-400  border-amber-500/25'  },
  waiter:    { label: 'Kamerier',  bg: 'bg-green-500/20',  text: 'text-green-400',  badge: 'bg-green-500/15  text-green-400  border-green-500/25'  },
  bartender: { label: 'Banakier', bg: 'bg-teal-500/20',   text: 'text-teal-400',   badge: 'bg-teal-500/15   text-teal-400   border-teal-500/25'   },
  cleaner:   { label: 'Pastrues', bg: 'bg-slate-500/20',  text: 'text-slate-400',  badge: 'bg-slate-500/15  text-slate-400  border-slate-500/25'  },
}

const CONTRACT_LABELS = {
  full_time: 'Kohë plot',
  part_time: 'Gjysmë kohe',
  seasonal:  'Sezonal',
}

const ROLES = ['admin', 'manager', 'cashier', 'waiter', 'bartender', 'cleaner']

// ─── Helpers ──────────────────────────────────────────────────────
function getInitials(m) {
  const fn = m.first_name?.trim()
  const ln = m.last_name?.trim()
  if (fn && ln)  return (fn[0] + ln[0]).toUpperCase()
  if (m.full_name) return m.full_name.slice(0, 2).toUpperCase()
  return m.username?.slice(0, 2).toUpperCase() ?? 'ST'
}

function displayName(m) {
  const fn = m.first_name?.trim()
  const ln = m.last_name?.trim()
  if (fn || ln) return [fn, ln].filter(Boolean).join(' ')
  return m.full_name || m.username
}

function fmtDate(str) {
  if (!str) return '—'
  return new Date(str).toLocaleDateString('sq-AL', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function relDate(str) {
  if (!str) return '—'
  const d = Math.floor((Date.now() - new Date(str).getTime()) / 86400000)
  if (d === 0) return 'Sot'
  if (d === 1) return 'Dje'
  if (d < 30)  return `${d} ditë`
  if (d < 365) return `${Math.floor(d/30)} muaj`
  return `${Math.floor(d/365)} vit`
}

// ─── Field label helper ───────────────────────────────────────────
function Field({ label, children }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
        {label}
      </p>
      {children}
    </div>
  )
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-border/60 bg-secondary/50 text-sm text-foreground ' +
  'placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'

const selectCls = inputCls + ' cursor-pointer [color-scheme:dark]'

// ─── Staff modal (add / edit) ─────────────────────────────────────
function StaffModal({ open, member, onSave, onClose }) {
  const blank = {
    first_name: '', last_name: '', username: '', password: '',
    role: 'waiter', is_active: 1, phone: '', id_number: '',
    birth_date: '', hire_date: '', address: '',
    emergency_contact: '', contract_type: 'full_time',
    salary: '', notes: '',
  }
  const [form, setForm]   = useState(blank)
  const [isBusy, setIsBusy] = useState(false)
  const [error,  setError]  = useState('')
  const [showPw, setShowPw] = useState(false)

  const isEdit = !!member

  useEffect(() => {
    if (!open) return
    setError(''); setShowPw(false)
    setForm(member ? {
      first_name:        member.first_name        ?? '',
      last_name:         member.last_name         ?? '',
      username:          member.username           ?? '',
      password:          '',
      role:              member.role               ?? 'waiter',
      is_active:         member.is_active          ?? 1,
      phone:             member.phone              ?? '',
      id_number:         member.id_number          ?? '',
      birth_date:        member.birth_date         ?? '',
      hire_date:         member.hire_date          ?? '',
      address:           member.address            ?? '',
      emergency_contact: member.emergency_contact  ?? '',
      contract_type:     member.contract_type      ?? 'full_time',
      salary:            member.salary != null ? String(member.salary) : '',
      notes:             member.notes              ?? '',
    } : blank)
  }, [open, member])

  if (!open) return null

  const canSave = form.first_name.trim() && form.last_name.trim() && form.username.trim()
    && (isEdit || form.password.trim().length >= 6)

  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSave() {
    setIsBusy(true); setError('')
    const payload = {
      ...(isEdit ? { id: member.id } : {}),
      first_name:        form.first_name.trim()  || null,
      last_name:         form.last_name.trim()   || null,
      username:          form.username.trim(),
      role:              form.role,
      is_active:         form.is_active,
      phone:             form.phone.trim()             || null,
      id_number:         form.id_number.trim()         || null,
      birth_date:        form.birth_date               || null,
      hire_date:         form.hire_date                || null,
      address:           form.address.trim()           || null,
      emergency_contact: form.emergency_contact.trim() || null,
      contract_type:     form.contract_type,
      salary:            form.salary !== '' ? parseFloat(form.salary) : null,
      notes:             form.notes.trim()             || null,
      ...(!isEdit ? { password: form.password } : {}),
    }
    const result = await onSave(payload)
    setIsBusy(false)
    if (result?.error) { setError(result.error); return }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-[520px] max-h-[90vh] flex flex-col animate-slide-up">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 flex-shrink-0">
          <h3 className="font-bold text-foreground">
            {isEdit ? 'Ndrysho profilin' : 'Stafer i ri'}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* ── Identiteti ── */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <User size={11} /> Identiteti
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Emri *">
                <input className={inputCls} value={form.first_name} placeholder="Emri"
                  onChange={e => upd('first_name', e.target.value)} autoFocus />
              </Field>
              <Field label="Mbiemri *">
                <input className={inputCls} value={form.last_name} placeholder="Mbiemri"
                  onChange={e => upd('last_name', e.target.value)} />
              </Field>
              <Field label="Nr. Kartës ID">
                <input className={inputCls} value={form.id_number} placeholder="p.sh. A12345678"
                  onChange={e => upd('id_number', e.target.value)} />
              </Field>
              <Field label="Datëlindja">
                <input type="date" className={inputCls + ' [color-scheme:dark]'} value={form.birth_date}
                  onChange={e => upd('birth_date', e.target.value)} />
              </Field>
            </div>
          </div>

          {/* ── Kontakti ── */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Phone size={11} /> Kontakti
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nr. Telefoni">
                <input className={inputCls} value={form.phone} placeholder="+355 69 XXX XXXX"
                  onChange={e => upd('phone', e.target.value)} />
              </Field>
              <Field label="Kontakt urgjent">
                <input className={inputCls} value={form.emergency_contact} placeholder="Emri — Tel."
                  onChange={e => upd('emergency_contact', e.target.value)} />
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Adresa">
                <input className={inputCls} value={form.address} placeholder="Rruga, qyteti..."
                  onChange={e => upd('address', e.target.value)} />
              </Field>
            </div>
          </div>

          {/* ── Punësimi ── */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Briefcase size={11} /> Punësimi
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data e punësimit">
                <input type="date" className={inputCls + ' [color-scheme:dark]'} value={form.hire_date}
                  onChange={e => upd('hire_date', e.target.value)} />
              </Field>
              <Field label="Lloji i kontratës">
                <select className={selectCls} value={form.contract_type}
                  onChange={e => upd('contract_type', e.target.value)}>
                  <option value="full_time">Kohë plot</option>
                  <option value="part_time">Gjysmë kohe</option>
                  <option value="seasonal">Sezonal</option>
                </select>
              </Field>
              <Field label="Rroga mujore (L)">
                <input type="number" min="0" step="500" className={inputCls} value={form.salary}
                  placeholder="Opsionale" onChange={e => upd('salary', e.target.value)} />
              </Field>
            </div>
          </div>

          {/* ── Llogaria ── */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <ShieldCheck size={11} /> Llogaria
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Username *">
                <input className={cn(inputCls, isEdit && 'opacity-60')} value={form.username}
                  placeholder="username" readOnly={isEdit}
                  onChange={e => !isEdit && upd('username', e.target.value)} />
              </Field>
              <Field label="Roli *">
                <select className={selectCls} value={form.role}
                  onChange={e => upd('role', e.target.value)}>
                  {ROLES.map(r => (
                    <option key={r} value={r}>{ROLE_CFG[r]?.label ?? r}</option>
                  ))}
                </select>
              </Field>

              {/* Password — only on create */}
              {!isEdit && (
                <div className="col-span-2">
                  <Field label="Fjalëkalimi * (min 6 karaktere)">
                    <div className="relative">
                      <input
                        type={showPw ? 'text' : 'password'}
                        className={inputCls + ' pr-10'}
                        value={form.password}
                        placeholder="••••••••"
                        onChange={e => upd('password', e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </Field>
                </div>
              )}
            </div>

            {/* Active toggle */}
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/30">
              <span className="text-sm text-foreground">Aktiv / mund të kyçet</span>
              <button onClick={() => upd('is_active', form.is_active ? 0 : 1)}>
                {form.is_active
                  ? <ToggleRight size={28} className="text-primary" />
                  : <ToggleLeft  size={28} className="text-muted-foreground/40" />
                }
              </button>
            </div>
          </div>

          {/* ── Shënime ── */}
          <Field label="Shënime opsionale">
            <textarea
              className={cn(inputCls, 'resize-none')}
              rows={2}
              value={form.notes}
              placeholder="Çdo shënim shtesë..."
              onChange={e => upd('notes', e.target.value)}
            />
          </Field>

          {error && (
            <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/25 rounded-lg px-3 py-2.5">
              <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-6 py-4 border-t border-border/50 flex-shrink-0">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button onClick={handleSave} disabled={!canSave || isBusy} className="flex-1" size="sm">
            {isBusy && <Loader2 size={13} className="mr-1.5 animate-spin" />}
            {isEdit ? 'Ruaj ndryshimet' : 'Krijo staferin'}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Password change modal ────────────────────────────────────────
function PasswordModal({ member, onSave, onClose }) {
  const [pw,     setPw]     = useState('')
  const [pwConf, setPwConf] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error,  setError]  = useState('')

  const isValid = pw.length >= 6 && pw === pwConf

  async function handleSave() {
    setIsBusy(true); setError('')
    const result = await onSave(member.id, pw)
    setIsBusy(false)
    if (result?.success) onClose()
    else setError(result?.error ?? 'Gabim i panjohur')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-80 animate-slide-up overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <div>
            <h3 className="font-bold text-foreground">Ndrysho fjalëkalimin</h3>
            <p className="text-xs text-muted-foreground">{displayName(member)}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <Field label="Fjalëkalimi i ri *">
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                className={inputCls + ' pr-10'}
                placeholder="Min 6 karaktere"
                value={pw}
                autoFocus
                onChange={e => setPw(e.target.value)}
              />
              <button
                onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </Field>
          <Field label="Konfirmo fjalëkalimin *">
            <input
              type={showPw ? 'text' : 'password'}
              className={cn(inputCls, pwConf && pw !== pwConf && 'border-destructive/50')}
              placeholder="Rifut fjalëkalimin"
              value={pwConf}
              onChange={e => setPwConf(e.target.value)}
            />
            {pwConf && pw !== pwConf && (
              <p className="text-[11px] text-destructive mt-1">Fjalëkalimet nuk përputhen</p>
            )}
          </Field>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-border/50">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">Anulo</Button>
          <Button onClick={handleSave} disabled={!isValid || isBusy} className="flex-1" size="sm">
            {isBusy && <Loader2 size={13} className="mr-1.5 animate-spin" />}
            Ruaj
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Detail row helper ────────────────────────────────────────────
function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5 py-2 border-b border-border/15">
      <Icon size={13} className="text-muted-foreground/60 flex-shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wide font-medium">{label}</p>
        <p className="text-xs text-foreground font-medium truncate">{value}</p>
      </div>
    </div>
  )
}

// ─── Termination reason options ───────────────────────────────────
const TERMINATION_REASONS = [
  {
    value: 'vullnet_lire',
    label: 'Me vullnet të lirë',
    text:  'Largimi i punonjësit ka ardhur me vullnet të tij/saj të lirë. Largimi nuk lidhet me ndonjë problem disiplinor.',
  },
  {
    value: 'skadim',
    label: 'Skadim i kontratës',
    text:  'Largimi ka ardhur si pasojë e skadimit natyror të kontratës së punës, pa asnjë problem disiplinor.',
  },
  {
    value: 'marreveshje',
    label: 'Marrëveshje e ndërsjellë',
    text:  'Largimi ka ardhur me marrëveshje të ndërsjellë ndërmjet punëdhënësit dhe punëmarrësit, pa asnjë problem disiplinor.',
  },
  {
    value: 'ristrukturim',
    label: 'Ristrukturim / Reduktim stafi',
    text:  'Largimi ka ardhur si pasojë e ristrukturimit organizativ dhe reduktimit të nevojave të stafit, pa asnjë problem disiplinor.',
  },
  {
    value: 'tjeter',
    label: 'Tjetër — shkruaj vetë',
    text:  '',
  },
]

// ─── Generate document modal ──────────────────────────────────────
function GenerateDocModal({ type, member, onClose, onGenerate }) {
  const isContract  = type === 'contract'
  const isReference = type === 'reference'

  const [endDate,      setEndDate]      = useState('')
  const [reasonKey,    setReasonKey]    = useState('vullnet_lire')
  const [customReason, setCustomReason] = useState('')
  const [isBusy,       setIsBusy]       = useState(false)
  const [error,        setError]        = useState('')

  const selectedReason = TERMINATION_REASONS.find(r => r.value === reasonKey)
  const reasonText     = reasonKey === 'tjeter' ? customReason.trim() : (selectedReason?.text ?? '')
  const canGenerate    = !isBusy && (isContract || (reasonKey !== 'tjeter' || customReason.trim()))

  async function handleGenerate() {
    setIsBusy(true); setError('')
    try {
      const result = await onGenerate({
        employment_end_date:   endDate || null,
        employment_end_reason: isReference ? reasonText : null,
      })
      if (result?.success) {
        onClose()
      } else if (!result?.canceled) {
        setError(result?.error ?? 'Gabim gjatë gjenerimit')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-[460px] max-h-[90vh] flex flex-col animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 flex-shrink-0">
          <div>
            <h3 className="font-bold text-foreground flex items-center gap-2">
              <FileText size={15} className="text-primary/70" />
              {isContract ? 'Gjenero Kontratë Pune' : 'Gjenero Referencë Pune'}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">{displayName(member)}</p>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

          {/* Staff summary */}
          <div className="bg-secondary/30 border border-border/20 rounded-xl px-3.5 py-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Punonjësi</span>
              <span className="font-semibold text-foreground">{displayName(member)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pozicioni</span>
              <span className="font-medium">{ROLE_CFG[member.role]?.label ?? member.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Data e punësimit</span>
              <span className="font-medium">{fmtDate(member.hire_date)}</span>
            </div>
          </div>

          {/* End date */}
          <Field label={isContract ? 'Data e mbarimit të kontratës' : 'Data e largimit'}>
            <input
              type="date"
              className={cn(inputCls, '[color-scheme:dark]')}
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
            {isContract && (
              <p className="text-[10px] text-muted-foreground/50 mt-1.5">
                Lëreni bosh për kontratë me afat të pacaktuar
              </p>
            )}
          </Field>

          {/* Termination reason — reference only */}
          {isReference && (
            <>
              <Field label="Arsyeja e largimit *">
                <select
                  className={cn(inputCls, 'cursor-pointer [color-scheme:dark]')}
                  value={reasonKey}
                  onChange={e => setReasonKey(e.target.value)}
                >
                  {TERMINATION_REASONS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </Field>

              {/* Custom reason textarea */}
              {reasonKey === 'tjeter' && (
                <Field label="Shkruaj arsyen (fjali e plotë)">
                  <textarea
                    className={cn(inputCls, 'resize-none text-xs')}
                    rows={2}
                    placeholder="p.sh. Largimi ka ardhur me vullnet të lirë..."
                    value={customReason}
                    onChange={e => setCustomReason(e.target.value)}
                    autoFocus
                  />
                </Field>
              )}

              {/* Preview sentence */}
              {reasonKey !== 'tjeter' && selectedReason?.text && (
                <div className="bg-secondary/30 border border-border/20 rounded-lg px-3 py-2.5">
                  <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wide font-semibold mb-1">
                    Teksti që do të shfaqet në dokument
                  </p>
                  <p className="text-xs text-muted-foreground/80 leading-relaxed italic">
                    "{selectedReason.text}"
                  </p>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/25 rounded-lg px-3 py-2.5">
              <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-6 py-4 border-t border-border/50 flex-shrink-0">
          <Button variant="outline" onClick={onClose} className="flex-1" size="sm">
            Anulo
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={!canGenerate}
            className="flex-1 gap-1.5"
            size="sm"
          >
            {isBusy
              ? <Loader2 size={13} className="animate-spin" />
              : <FileText size={13} />
            }
            Gjenero PDF
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Payment row ──────────────────────────────────────────────────
function PaymentRow({ payment, onDelete }) {
  const isSalary    = payment.type === 'salary'
  const isBonus     = payment.type === 'bonus'
  const METHOD_LABELS = { cash: 'Kesh', bank: 'Bankë', other: 'Tjetër' }
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 border-b border-border/10 last:border-0">
      <div className="flex items-start gap-1.5 min-w-0">
        <div className={cn('mt-0.5 flex-shrink-0', isSalary ? 'text-primary' : isBonus ? 'text-green-400' : 'text-amber-400')}>
          {isSalary ? <DollarSign size={11}/> : isBonus ? <TrendingUp size={11}/> : <TrendingDown size={11}/>}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground">
            {Number(payment.amount).toLocaleString('sq-AL')} L
            {isSalary && payment.period_month && (
              <span className="ml-1.5 text-[10px] text-muted-foreground font-normal">
                ({payment.period_month})
              </span>
            )}
          </p>
          <p className="text-[10px] text-muted-foreground truncate">
            {fmtDate(payment.payment_date)} · {METHOD_LABELS[payment.method] ?? payment.method}
            {payment.notes && ` · ${payment.notes}`}
          </p>
        </div>
      </div>
      {onDelete && (
        <button
          onClick={() => onDelete(payment.id)}
          className="flex-shrink-0 text-muted-foreground/30 hover:text-destructive transition-colors"
        >
          <X size={11}/>
        </button>
      )}
    </div>
  )
}

// ─── Payment modal ────────────────────────────────────────────────
function PaymentModal({ type, staffId, defaultAmount, currentUserId, onSave, onClose }) {
  const [amount,      setAmount]      = useState(defaultAmount ?? '')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7))
  const [method,      setMethod]      = useState('cash')
  const [notes,       setNotes]       = useState('')
  const [isBusy,      setIsBusy]      = useState(false)
  const isSalary = type === 'salary'
  const TYPE_LABELS = { salary: 'Pagesë Rroge', bonus: 'Bonus', deduction: 'Zbritje' }

  async function handleSave() {
    if (!amount || Number(amount) <= 0) return
    setIsBusy(true)
    await onSave({
      staff_id: staffId, type, amount: Number(amount),
      payment_date: paymentDate,
      period_month: isSalary ? periodMonth : null,
      method, notes,
      user_id: currentUserId,
    })
    setIsBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-xl p-5 w-80 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-semibold text-foreground">{TYPE_LABELS[type]}</p>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={15}/>
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[11px] text-muted-foreground mb-1 block">Shuma (L)</label>
            <input
              type="number" min="0" step="0.01" value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              placeholder="0.00" autoFocus
            />
          </div>
          {isSalary && (
            <div>
              <label className="text-[11px] text-muted-foreground mb-1 block">Muaji i pagës</label>
              <input
                type="month" value={periodMonth}
                onChange={e => setPeriodMonth(e.target.value)}
                className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm [color-scheme:dark]"
              />
            </div>
          )}
          <div>
            <label className="text-[11px] text-muted-foreground mb-1 block">Data e pagesës</label>
            <input
              type="date" value={paymentDate}
              onChange={e => setPaymentDate(e.target.value)}
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm [color-scheme:dark]"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground mb-1 block">Mënyra</label>
            <select
              value={method} onChange={e => setMethod(e.target.value)}
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
            >
              <option value="cash">Kesh</option>
              <option value="bank">Bankë</option>
              <option value="other">Tjetër</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground mb-1 block">Shënime (opsionale)</label>
            <input
              type="text" value={notes} onChange={e => setNotes(e.target.value)}
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              placeholder="..."
            />
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <Button size="sm" variant="outline" className="flex-1" onClick={onClose}>Anulo</Button>
          <Button size="sm" className="flex-1" onClick={handleSave} disabled={isBusy || !amount}>
            {isBusy ? <Loader2 size={13} className="animate-spin"/> : 'Regjistro'}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Activity modal ───────────────────────────────────────────────
const PERIODS = [
  { id: 'all',   label: 'Gjithë kohën', from: null, to: null },
  { id: 'month', label: 'Ky muaj',
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
    to:   new Date().toISOString().slice(0, 10) },
  { id: 'week',  label: '7 ditët e fundit',
    from: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10),
    to:   new Date().toISOString().slice(0, 10) },
  { id: 'today', label: 'Sot',
    from: new Date().toISOString().slice(0, 10),
    to:   new Date().toISOString().slice(0, 10) },
]

function fmtDateTime(str) {
  if (!str) return '—'
  return new Date(str).toLocaleString('sq-AL', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function fmtHours(h) {
  if (!h) return '0h'
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return mm ? `${hh}h ${mm}m` : `${hh}h`
}

function StatCard({ icon: Icon, label, value, sub, color = 'text-primary' }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3 rounded-xl bg-secondary/40 border border-border/40">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
        <Icon size={11} className={color} />
        {label}
      </div>
      <p className={cn('text-xl font-bold', color)}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

function ActivityModal({ member, onClose }) {
  const [periodId, setPeriodId] = useState('all')   // default: all time
  const [data,     setData]     = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(false)

  const period = PERIODS.find(p => p.id === periodId)
  const cfg    = ROLE_CFG[member.role] ?? ROLE_CFG.waiter

  useEffect(() => {
    setLoading(true)
    setError(false)
    window.api.staff.getActivity({
      staff_id: member.id,
      from: period.from,
      to:   period.to,
    })
      .then(d => { setData(d); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }, [member.id, periodId])

  const isEmpty = data &&
    data.summary.total_orders === 0 &&
    data.recentShifts.length === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-[660px] max-h-[90vh] flex flex-col animate-slide-up">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0', cfg.bg, cfg.text)}>
              {getInitials(member)}
            </div>
            <div>
              <p className="font-bold text-foreground leading-tight">{displayName(member)}</p>
              <p className="text-xs text-muted-foreground">{cfg.label} · Aktiviteti i punës</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex gap-0.5 bg-secondary/60 rounded-lg p-0.5">
              {PERIODS.map(p => (
                <button
                  key={p.id}
                  onClick={() => setPeriodId(p.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap',
                    periodId === p.id
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-secondary/60 transition-colors ml-1">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-primary" />
          </div>

        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 p-8">
            <Activity size={28} className="text-destructive/40" />
            <p className="text-sm font-medium text-foreground">Gabim gjatë ngarkimit</p>
            <p className="text-xs text-muted-foreground">Rinisni aplikacionin dhe provoni sërisht.</p>
          </div>

        ) : isEmpty ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 p-8">
            <Activity size={32} className="text-muted-foreground/25 mb-1" />
            <p className="text-sm font-medium text-foreground">Asnjë aktivitet</p>
            <p className="text-xs text-muted-foreground">
              {periodId === 'all'
                ? 'Ky staf nuk ka hapur ende asnjë porosi.'
                : 'Asnjë porosi në periudhën e zgjedhur. Provoni "Gjithë kohën".'}
            </p>
          </div>

        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

            {/* ── KPI row ── */}
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3">Përmbledhje</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <StatCard
                  icon={Receipt}
                  label="Porosi totale"
                  value={data.summary.total_orders}
                  sub={data.summary.paid_orders > 0
                    ? `${data.summary.paid_orders} të paguara`
                    : 'Asnjë e paguar'}
                  color="text-primary"
                />
                <StatCard
                  icon={TrendingUp}
                  label="Shitjet totale"
                  value={formatCurrency(data.summary.total_revenue)}
                  sub={data.summary.invoices_count > 0
                    ? `Mes. ${formatCurrency(Math.round(data.summary.avg_order))}`
                    : null}
                  color="text-green-400"
                />
                <StatCard
                  icon={Clock}
                  label="Turne punuar"
                  value={data.summary.shifts_count}
                  sub={data.summary.total_hours > 0 ? fmtHours(data.summary.total_hours) : null}
                  color="text-amber-400"
                />
                <StatCard
                  icon={Banknote}
                  label="Kesh / Kartë"
                  value={formatCurrency(data.summary.cash_revenue)}
                  sub={`Kartë: ${formatCurrency(data.summary.card_revenue)}`}
                  color="text-blue-400"
                />
              </div>
            </div>

            {/* ── Top products ── */}
            {data.topProducts.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <BarChart2 size={11} /> Produktet më të shitura
                </p>
                <div className="space-y-1.5">
                  {(() => {
                    const maxQty = data.topProducts[0]?.qty ?? 1
                    return data.topProducts.map((p, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-[10px] text-muted-foreground/40 w-4 text-right flex-shrink-0">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-sm text-foreground truncate">{p.name}</span>
                            <span className="text-xs font-semibold text-muted-foreground ml-2 flex-shrink-0">
                              {p.qty}× · {formatCurrency(p.revenue)}
                            </span>
                          </div>
                          <div className="h-1 bg-secondary rounded-full overflow-hidden">
                            <div className="h-full bg-primary/60 rounded-full" style={{ width: `${(p.qty / maxQty) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    ))
                  })()}
                </div>
              </div>
            )}

            {/* ── Shifts worked ── */}
            {data.recentShifts.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Clock size={11} /> Turnet e punuara
                </p>
                <div className="space-y-1">
                  {data.recentShifts.map((s, i) => {
                    const durMin = s.closed_at
                      ? Math.round((new Date(s.closed_at) - new Date(s.opened_at)) / 60000)
                      : null
                    return (
                      <div key={i} className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={cn(
                            'w-1.5 h-1.5 rounded-full flex-shrink-0',
                            s.status === 'open' ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/25'
                          )} />
                          <div className="min-w-0">
                            <p className="text-sm text-foreground">{fmtDateTime(s.opened_at)}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {s.orders_count} porosi
                              {s.closed_at ? ` · deri ${fmtDateTime(s.closed_at)}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 ml-3">
                          {s.shift_revenue > 0 && (
                            <p className="text-sm font-semibold text-foreground">{formatCurrency(s.shift_revenue)}</p>
                          )}
                          {durMin !== null ? (
                            <p className="text-[10px] text-muted-foreground">{Math.floor(durMin / 60)}h {durMin % 60}m</p>
                          ) : (
                            <p className="text-xs text-green-400 font-medium">Aktiv</p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* ── Recent invoices ── */}
            {data.recentInvoices.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Receipt size={11} /> Faturat e fundit
                </p>
                <div className="space-y-1">
                  {data.recentInvoices.map((inv, i) => (
                    <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={cn(
                          'w-1.5 h-1.5 rounded-full flex-shrink-0',
                          inv.payment_method === 'cash' ? 'bg-green-400' : 'bg-blue-400'
                        )} />
                        <span className="text-sm font-mono text-foreground">{inv.invoice_number}</span>
                        {inv.table_number && (
                          <span className="text-[11px] text-muted-foreground/50">Tav. {inv.table_number}</span>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <p className="text-sm font-semibold text-foreground">{formatCurrency(inv.total)}</p>
                        <p className="text-[10px] text-muted-foreground">{fmtDateTime(inv.issued_at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  )
}

// ─── Staff detail panel ───────────────────────────────────────────
function DetailPanel({
  member, onClose, onEdit, onToggleActive, onDelete, onPassword,
  canManage, isAdmin,
  onUploadPhoto, onRemovePhoto, onUploadDocument, onRemoveDocument, onOpenDocument,
  onGenerateDoc,
}) {
  const [confirmDelete,  setConfirmDelete]  = useState(false)
  const [deleteError,    setDeleteError]    = useState('')
  const [genModal,       setGenModal]       = useState(null) // null | 'contract' | 'reference'
  const [savedDocs,      setSavedDocs]      = useState([])
  const [showActivity,   setShowActivity]   = useState(false)
  const cfg = ROLE_CFG[member.role] ?? ROLE_CFG.waiter

  const { user: currentUser } = useAuthStore()
  const [payments,     setPayments]     = useState([])
  const [payLoading,   setPayLoading]   = useState(false)
  const [showPayModal, setShowPayModal] = useState(null) // null | 'salary' | 'bonus' | 'deduction'

  useEffect(() => {
    if (!isAdmin) return
    setPayLoading(true)
    window.api.staff_payments.list({ staff_id: member.id })
      .then(rows => setPayments(rows))
      .finally(() => setPayLoading(false))
  }, [member.id, isAdmin])

  function loadDocs() {
    if (!isAdmin) return
    window.api.staff.listDocuments({ id: member.id }).then(setSavedDocs)
  }

  useEffect(() => { loadDocs() }, [member.id, isAdmin])

  async function handleAddPayment(data) {
    await window.api.staff_payments.create(data)
    setShowPayModal(null)
    const rows = await window.api.staff_payments.list({ staff_id: member.id })
    setPayments(rows)
  }

  async function handleDeletePayment(id) {
    await window.api.staff_payments.delete({ id })
    setPayments(prev => prev.filter(p => p.id !== id))
  }

  async function handleDelete() {
    const result = await onDelete(member.id)
    if (result.success) { onClose(); return }
    setDeleteError(result.error)
    setConfirmDelete(false)
  }

  return (
    <aside className="relative flex flex-col w-80 bg-card border-l border-border/50 flex-shrink-0 animate-slide-up">

      {/* Confirm delete overlay */}
      {confirmDelete && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-xl">
          <div className="bg-card border border-border rounded-xl p-5 mx-4 shadow-2xl">
            <AlertTriangle size={20} className="text-destructive mb-3" />
            <p className="text-sm font-semibold text-foreground mb-1">Fshi staferin?</p>
            <p className="text-xs text-muted-foreground mb-4">
              Kjo veprim nuk mund të kthehet.
              {deleteError && <span className="block text-destructive mt-1">{deleteError}</span>}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => { setConfirmDelete(false); setDeleteError('') }}>Anulo</Button>
              <Button size="sm" className="flex-1 bg-destructive hover:bg-destructive/90" onClick={handleDelete}>Fshi</Button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 flex-shrink-0">
        <span className="text-sm font-semibold text-foreground">Profili i stafit</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-secondary/60 transition-colors">
          <X size={15} />
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">

        {/* Avatar + name block */}
        <div className="px-4 py-4 border-b border-border/50">
          <div className="flex items-start gap-3">
            {/* Avatar with camera-upload button */}
            <div className="relative flex-shrink-0">
              <div className={cn('w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold overflow-hidden', cfg.bg, cfg.text)}>
                {member.photo_url
                  ? <img src={member.photo_url} alt="" className="w-full h-full object-cover" />
                  : getInitials(member)
                }
              </div>
              {canManage && (
                <button
                  onClick={onUploadPhoto}
                  title="Ngarko / ndrysho foton"
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary border-2 border-card flex items-center justify-center hover:bg-primary/80 transition-colors"
                >
                  <Camera size={9} className="text-primary-foreground" />
                </button>
              )}
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-base font-bold text-foreground leading-tight">{displayName(member)}</p>
              <p className="text-xs text-muted-foreground mb-2">@{member.username}</p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full border', cfg.badge)}>
                  {cfg.label}
                </span>
                <span className={cn(
                  'text-[10px] px-2 py-0.5 rounded-full',
                  member.is_active
                    ? 'bg-green-500/15 text-green-400'
                    : 'bg-secondary text-muted-foreground'
                )}>
                  {member.is_active ? 'Aktiv' : 'Joaktiv'}
                </span>
              </div>
              {/* Photo remove link — shown only when photo exists */}
              {canManage && member.photo_url && (
                <button
                  onClick={onRemovePhoto}
                  className="mt-1.5 text-[10px] text-muted-foreground/40 hover:text-destructive transition-colors flex items-center gap-1"
                >
                  <X size={9} /> Hiq foton
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Info rows */}
        <div className="px-4 py-2">
          <InfoRow icon={Phone}    label="Telefoni"          value={member.phone} />
          <InfoRow icon={CreditCard}   label="Nr. Kartës ID"     value={member.id_number} />
          <InfoRow icon={Calendar} label="Datëlindja"        value={fmtDate(member.birth_date)} />
          <InfoRow icon={MapPin}   label="Adresa"            value={member.address} />
          <InfoRow icon={Phone}    label="Kontakt urgjent"   value={member.emergency_contact} />
        </div>

        {/* Employment */}
        <div className="px-4 py-2 border-t border-border/30">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1 mt-1">Punësimi</p>
          <InfoRow icon={Calendar}  label="Data e punësimit"  value={fmtDate(member.hire_date)} />
          <InfoRow icon={Briefcase} label="Lloji kontratës"   value={CONTRACT_LABELS[member.contract_type] ?? member.contract_type} />
          {isAdmin && member.salary && (
            <InfoRow icon={Briefcase} label="Rroga mujore"    value={`${Number(member.salary).toLocaleString('sq-AL')} L`} />
          )}
        </div>

        {/* Account */}
        <div className="px-4 py-2 border-t border-border/30">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1 mt-1">Llogaria</p>
          <InfoRow icon={ShieldCheck} label="Kyçja e fundit" value={member.last_login ? `${fmtDate(member.last_login)} · ${relDate(member.last_login)} më parë` : 'Kurrë'} />
          <InfoRow icon={Calendar}    label="Krijuar"        value={fmtDate(member.created_at)} />
        </div>

        {/* ID Document — admin only, path never exposed to renderer */}
        {isAdmin && (
          <div className="px-4 py-3 border-t border-border/30">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 mt-0.5 flex items-center gap-1.5">
              Dokumenti ID
              <span className="normal-case font-normal text-muted-foreground/35">· vetëm admin</span>
            </p>

            <div className="flex items-center justify-between gap-2">
              {/* Status */}
              {member.has_id_document ? (
                <span className="flex items-center gap-1.5 text-xs text-green-400">
                  <FileCheck size={12} /> Dokument i ngarkuar
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground/40">
                  <FileX size={12} /> Asnjë dokument
                </span>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2.5">
                {member.has_id_document && (
                  <button
                    onClick={onOpenDocument}
                    className="text-[11px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                    title="Hap dokumentin"
                  >
                    <ExternalLink size={11} /> Hap
                  </button>
                )}
                <button
                  onClick={onUploadDocument}
                  className="text-[11px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                >
                  <Upload size={11} />
                  {member.has_id_document ? 'Ndrysho' : 'Ngarko'}
                </button>
                {member.has_id_document && (
                  <button
                    onClick={onRemoveDocument}
                    className="text-[11px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
                  >
                    <Trash2 size={11} /> Hiq
                  </button>
                )}
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground/35 mt-1.5 leading-relaxed">
              Shfrytëzohet vetëm gjatë gjenerimit të kontratës dhe referencës.
            </p>
          </div>
        )}

        {/* Generate documents — admin only */}
        {isAdmin && (
          <div className="px-4 py-3 border-t border-border/30">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 mt-0.5 flex items-center gap-1.5">
              <FileText size={10} /> Gjenero Dokument
            </p>
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 gap-1.5 text-xs h-8"
                  onClick={() => setGenModal('contract')}
                >
                  <FileText size={11} />
                  Kontratë Pune
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 gap-1.5 text-xs h-8"
                  onClick={() => setGenModal('reference')}
                >
                  <FileText size={11} />
                  Referencë Pune
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground/35 leading-relaxed">
                PDF-i gjenerohet me logon dhe të dhënat e biznesit, hapet automatikisht.
              </p>
            </div>
          </div>
        )}

        {/* Generate doc modal — rendered inside panel scroll area */}
        {genModal && (
          <GenerateDocModal
            type={genModal}
            member={member}
            onClose={() => setGenModal(null)}
            onGenerate={async params => {
              await onGenerateDoc(genModal, params)
              loadDocs()
            }}
          />
        )}

        {/* Saved documents list — admin only */}
        {isAdmin && savedDocs.length > 0 && (
          <div className="px-4 py-3 border-t border-border/30">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <FolderOpen size={10} /> Dokumentet e Ruajtura
            </p>
            <div className="flex flex-col gap-1">
              {savedDocs.map(doc => {
                const date = new Date(doc.created_at).toLocaleDateString('sq-AL', {
                  day: '2-digit', month: '2-digit', year: 'numeric',
                })
                const label = doc.type === 'contract' ? 'Kontratë' : 'Referencë'
                const color = doc.type === 'contract'
                  ? 'text-blue-400 border-blue-500/25 bg-blue-500/8'
                  : 'text-purple-400 border-purple-500/25 bg-purple-500/8'
                return (
                  <div
                    key={doc.path}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border/30 bg-secondary/20 hover:bg-secondary/40 transition-colors group"
                  >
                    <FileText size={11} className="text-muted-foreground/50 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded border mr-1.5', color)}>
                        {label}
                      </span>
                      <span className="text-[10px] text-muted-foreground/60">{date}</span>
                    </div>
                    <button
                      onClick={() => window.api.staff.openGeneratedDocument({ path: doc.path })}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5 flex-shrink-0"
                    >
                      <ExternalLink size={10} /> Hap
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Payments — admin only */}
        {isAdmin && (
          <div className="px-4 py-3 border-t border-border/30">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <DollarSign size={10}/> Pagesa
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowPayModal('salary')}
                  className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5 transition-colors"
                >
                  <Plus size={9}/> Rrogë
                </button>
                <span className="text-muted-foreground/25">·</span>
                <button
                  onClick={() => setShowPayModal('bonus')}
                  className="text-[10px] text-green-400 hover:text-green-300 flex items-center gap-0.5 transition-colors"
                >
                  <Plus size={9}/> Bonus
                </button>
                <span className="text-muted-foreground/25">·</span>
                <button
                  onClick={() => setShowPayModal('deduction')}
                  className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition-colors"
                >
                  <Minus size={9}/> Zbritje
                </button>
              </div>
            </div>

            {payLoading ? (
              <div className="flex items-center gap-1.5 py-2 text-xs text-muted-foreground">
                <Loader2 size={12} className="animate-spin"/> Duke ngarkuar...
              </div>
            ) : payments.length === 0 ? (
              <p className="text-[11px] text-muted-foreground/40 py-1">Asnjë pagesë e regjistruar.</p>
            ) : (
              <div>
                {payments.map(p => (
                  <PaymentRow key={p.id} payment={p} onDelete={handleDeletePayment}/>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PaymentModal — portal-like overlay */}
        {showPayModal && (
          <PaymentModal
            type={showPayModal}
            staffId={member.id}
            defaultAmount={showPayModal === 'salary' ? member.salary ?? '' : ''}
            currentUserId={currentUser?.id ?? null}
            onSave={handleAddPayment}
            onClose={() => setShowPayModal(null)}
          />
        )}

        {/* Notes */}
        {member.notes && (
          <div className="px-4 py-3 border-t border-border/30">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Shënime</p>
            <p className="text-xs text-muted-foreground leading-relaxed">{member.notes}</p>
          </div>
        )}
      </div>

      {/* Activity modal */}
      {showActivity && (
        <ActivityModal member={member} onClose={() => setShowActivity(false)} />
      )}

      {/* Actions footer */}
      <div className="px-4 py-3 border-t border-border/50 space-y-1.5 flex-shrink-0">
        {/* Activity button — visible to all managers */}
        <Button
          size="sm"
          className="w-full gap-1.5 text-xs h-8"
          onClick={() => setShowActivity(true)}
        >
          <Activity size={12} /> Shiko Aktivitetin
        </Button>
      </div>

      {canManage && (
        <div className="px-4 py-3 border-t border-border/50 space-y-1.5 flex-shrink-0">
          <div className="grid grid-cols-2 gap-1.5">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs h-8" onClick={onEdit}>
              <Pencil size={12} /> Ndrysho
            </Button>
            {isAdmin && (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs h-8" onClick={onPassword}>
                <KeyRound size={12} /> Fjalëkalimi
              </Button>
            )}
          </div>
          <button
            onClick={() => onToggleActive(member.id)}
            className={cn(
              'w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-md transition-colors',
              member.is_active
                ? 'text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10'
                : 'text-muted-foreground hover:text-green-400 hover:bg-green-500/10'
            )}
          >
            {member.is_active
              ? <><EyeOff size={12} /> Çaktivizo llogarian</>
              : <><Eye    size={12} /> Aktivo llogarian</>
            }
          </button>
          {isAdmin && (
            <button
              onClick={() => setConfirmDelete(true)}
              className="w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 size={12} /> Fshi staferin
            </button>
          )}
        </div>
      )}
    </aside>
  )
}

// ─── Staff list row ───────────────────────────────────────────────
function StaffRow({ member, isSelected, onClick }) {
  const cfg = ROLE_CFG[member.role] ?? ROLE_CFG.waiter
  return (
    <div
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 px-4 py-3 border-b border-border/20 cursor-pointer transition-colors hover:bg-secondary/20',
        isSelected && 'bg-primary/8 border-l-2 border-l-primary/60 pl-[calc(1rem-2px)]'
      )}
    >
      {/* Avatar */}
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0 overflow-hidden', cfg.bg, cfg.text)}>
        {member.photo_url
          ? <img src={member.photo_url} alt="" className="w-full h-full object-cover" />
          : getInitials(member)
        }
      </div>

      {/* Name + meta */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-sm font-semibold text-foreground truncate">{displayName(member)}</p>
          {!member.is_active && (
            <span className="text-[9px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded-full flex-shrink-0">
              Joaktiv
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full border', cfg.badge)}>
            {cfg.label}
          </span>
          {member.phone && (
            <span className="text-[11px] text-muted-foreground/70">{member.phone}</span>
          )}
        </div>
      </div>

      {/* Last login */}
      <div className="text-right flex-shrink-0 hidden md:block">
        {member.last_login ? (
          <p className="text-[10px] text-muted-foreground/50">{relDate(member.last_login)}</p>
        ) : (
          <p className="text-[10px] text-muted-foreground/30">Kurrë kyçur</p>
        )}
      </div>
    </div>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────────
function ListSkeleton() {
  return Array.from({ length: 8 }).map((_, i) => (
    <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-border/20">
      <div className="w-10 h-10 rounded-xl bg-secondary/60 animate-pulse flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3.5 bg-secondary/60 animate-pulse rounded w-1/3" />
        <div className="h-3 bg-secondary/40 animate-pulse rounded w-1/4" />
      </div>
    </div>
  ))
}

// ─── Main page ────────────────────────────────────────────────────
export default function Staff() {
  const { members, isLoading, fetchAll, createMember, updateMember,
          setPassword, toggleActive, deleteMember,
          uploadPhoto, removePhoto, uploadDocument, removeDocument } = useStaffStore()
  const { user: me, hasRole } = useAuthStore()

  const [search,      setSearch]      = useState('')
  const [roleFilter,  setRoleFilter]  = useState('all')
  const [showInactive, setShowInactive] = useState(true)
  const [selectedId,  setSelectedId]  = useState(null)
  const [staffModal,  setStaffModal]  = useState(null) // null | 'new' | member
  const [pwModal,     setPwModal]     = useState(null) // null | member

  useEffect(() => { fetchAll() }, [])

  const isAdmin   = hasRole('admin')
  const canManage = hasRole('manager')

  // Stats
  const stats = useMemo(() => {
    const all = members.filter(m => m.id !== me?.id || true) // include self
    return {
      total:   all.length,
      active:  all.filter(m => m.is_active).length,
      byRole:  ROLES.reduce((acc, r) => ({ ...acc, [r]: all.filter(m => m.role === r).length }), {}),
    }
  }, [members])

  // Filtered list
  const filtered = useMemo(() => {
    let list = members
    if (!showInactive) list = list.filter(m => m.is_active)
    if (roleFilter !== 'all') list = list.filter(m => m.role === roleFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(m =>
        displayName(m).toLowerCase().includes(q) ||
        m.username?.toLowerCase().includes(q) ||
        m.phone?.includes(q)
      )
    }
    return list
  }, [members, roleFilter, search, showInactive])

  const selectedMember = members.find(m => m.id === selectedId) ?? null

  async function handleSave(data) {
    if (data.id) return updateMember(data)
    return createMember(data)
  }

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Main list area ───────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/50 flex-shrink-0 flex-wrap gap-y-2">
          {/* Search */}
          <div className="relative w-52">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Kërko staf..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-border/50 bg-secondary/50 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50"
            />
          </div>

          {/* Role filter */}
          <div className="flex items-center gap-0.5 bg-secondary/50 rounded-lg p-0.5 border border-border/50">
            {[{ id: 'all', label: 'Të gjitha' }, ...ROLES.map(r => ({ id: r, label: ROLE_CFG[r].label }))].map(f => (
              <button
                key={f.id}
                onClick={() => setRoleFilter(f.id)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                  roleFilter === f.id
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Show inactive */}
          <button
            onClick={() => setShowInactive(v => !v)}
            className={cn(
              'h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors gap-1.5 flex items-center',
              !showInactive
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/60'
            )}
          >
            {showInactive ? <Eye size={13} /> : <EyeOff size={13} />}
            Joaktivët
          </button>

          {canManage && (
            <Button size="sm" onClick={() => setStaffModal('new')} className="h-8 px-2.5 gap-1.5 ml-auto">
              <Plus size={13} />
              <span className="text-xs">Shto staf</span>
            </Button>
          )}
        </div>

        {/* Stats bar */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border/30 flex-shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-border/40 bg-secondary/60 text-muted-foreground flex-shrink-0">
            <span>Gjithsej</span><span className="font-bold">{stats.total}</span>
          </div>
          {ROLES.map(r => {
            const cfg = ROLE_CFG[r]
            const cnt = stats.byRole[r] ?? 0
            if (!cnt) return null
            return (
              <div key={r} className={cn('flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border flex-shrink-0', cfg.badge)}>
                <span>{cfg.label}</span><span className="font-bold">{cnt}</span>
              </div>
            )
          })}
        </div>

        {/* Column headers */}
        <div className="flex items-center gap-3 px-4 py-2 border-b border-border/30 bg-secondary/20 flex-shrink-0">
          <div className="w-10 flex-shrink-0" />
          <div className="flex-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Emri / Roli</div>
          <div className="hidden md:block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Kyçja e fundit</div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <ListSkeleton />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-20 text-center">
              <User size={36} className="text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">Asnjë staf i gjetur</p>
            </div>
          ) : (
            filtered.map(m => (
              <StaffRow
                key={m.id}
                member={m}
                isSelected={m.id === selectedId}
                onClick={() => setSelectedId(m.id === selectedId ? null : m.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Detail panel ─────────────────────────────────────── */}
      {selectedMember && (
        <DetailPanel
          member={selectedMember}
          canManage={canManage}
          isAdmin={isAdmin}
          onClose={() => setSelectedId(null)}
          onEdit={() => setStaffModal(selectedMember)}
          onToggleActive={toggleActive}
          onDelete={deleteMember}
          onPassword={() => setPwModal(selectedMember)}
          onUploadPhoto={() => uploadPhoto(selectedMember.id)}
          onRemovePhoto={() => removePhoto(selectedMember.id)}
          onUploadDocument={() => uploadDocument(selectedMember.id)}
          onRemoveDocument={() => removeDocument(selectedMember.id)}
          onOpenDocument={() => window.api.staff.openDocument({ id: selectedMember.id })}
          onGenerateDoc={(type, params) => window.api.staff.generateDocument({ staff_id: selectedMember.id, type, ...params })}
        />
      )}

      {/* ── Modals ───────────────────────────────────────────── */}
      <StaffModal
        open={!!staffModal}
        member={staffModal === 'new' ? null : staffModal}
        onSave={handleSave}
        onClose={() => setStaffModal(null)}
      />
      {pwModal && (
        <PasswordModal
          member={pwModal}
          onSave={setPassword}
          onClose={() => setPwModal(null)}
        />
      )}
    </div>
  )
}
