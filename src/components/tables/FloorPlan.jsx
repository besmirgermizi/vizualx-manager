import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { Move, PenLine, Check, Users, RotateCcw } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import useTablesStore from '@/store/tablesStore'

// ── Constants ─────────────────────────────────────────────────────
const GRID     = 20          // snap-to-grid in px
const MIN_W    = 80
const MIN_H    = 80
const DEF_W    = 140
const DEF_H    = 140
const CANVAS_W = 2400
const CANVAS_H = 1400

function snap(v) { return Math.round(v / GRID) * GRID }

// ── Status styles ─────────────────────────────────────────────────
const S = {
  free:     { border: 'border-green-500/50',  bg: 'bg-green-500/8',   label: 'text-green-400'  },
  occupied: { border: 'border-amber-500/60',  bg: 'bg-amber-500/8',   label: 'text-amber-400'  },
  reserved: { border: 'border-purple-500/50', bg: 'bg-purple-500/8',  label: 'text-purple-400' },
  cleaning: { border: 'border-rose-500/50',   bg: 'bg-rose-500/8',    label: 'text-rose-400'   },
}

// ── Single draggable/resizable table tile ─────────────────────────
function FloorTable({ table, isSelected, editMode, onSelect, onSave, initPos }) {
  // Use refs so mouse handlers always see the latest values without re-subscribing
  const posRef = useRef({ x: initPos.x, y: initPos.y, w: initPos.w, h: initPos.h })
  const [disp, setDisp] = useState({ ...posRef.current })
  const dragRef = useRef(null)

  // Sync when external data changes (e.g. polling refresh) — only if not mid-drag
  useEffect(() => {
    if (dragRef.current) return
    const next = {
      x: table.pos_x > 0 ? table.pos_x : initPos.x,
      y: table.pos_y > 0 ? table.pos_y : initPos.y,
      w: table.pos_w > 0 ? table.pos_w : DEF_W,
      h: table.pos_h > 0 ? table.pos_h : DEF_H,
    }
    posRef.current = next
    setDisp({ ...next })
  }, [table.pos_x, table.pos_y, table.pos_w, table.pos_h])

  // Global mouse handlers — attached once, read from refs
  useEffect(() => {
    function onMove(e) {
      const d = dragRef.current
      if (!d) return
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      const { ox, oy, ow, oh, type, corner } = d

      let nx = ox, ny = oy, nw = ow, nh = oh

      if (type === 'move') {
        nx = snap(Math.max(0, ox + dx))
        ny = snap(Math.max(0, oy + dy))
      } else {
        if (corner === 'se') { nw = snap(Math.max(MIN_W, ow + dx)); nh = snap(Math.max(MIN_H, oh + dy)) }
        if (corner === 'sw') { nw = snap(Math.max(MIN_W, ow - dx)); nx = ox + ow - nw; nh = snap(Math.max(MIN_H, oh + dy)) }
        if (corner === 'ne') { nw = snap(Math.max(MIN_W, ow + dx)); nh = snap(Math.max(MIN_H, oh - dy)); ny = oy + oh - nh }
        if (corner === 'nw') {
          nw = snap(Math.max(MIN_W, ow - dx)); nx = ox + ow - nw
          nh = snap(Math.max(MIN_H, oh - dy)); ny = oy + oh - nh
        }
      }

      posRef.current = { x: nx, y: ny, w: nw, h: nh }
      setDisp({ x: nx, y: ny, w: nw, h: nh })
    }

    function onUp(e) {
      const d = dragRef.current
      if (!d) return
      const moved = Math.abs(e.clientX - d.sx) > 5 || Math.abs(e.clientY - d.sy) > 5
      if (!moved && d.type === 'move') {
        onSelect(table.id)
      } else if (moved) {
        const { x, y, w, h } = posRef.current
        onSave(table.id, x, y, w, h)
      }
      dragRef.current = null
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [table.id, onSelect, onSave])

  function startMove(e) {
    if (!editMode) return
    e.preventDefault(); e.stopPropagation()
    dragRef.current = { type: 'move', sx: e.clientX, sy: e.clientY, ...posRef.current, ox: posRef.current.x, oy: posRef.current.y, ow: posRef.current.w, oh: posRef.current.h }
  }

  function startResize(e, corner) {
    e.preventDefault(); e.stopPropagation()
    dragRef.current = { type: 'resize', corner, sx: e.clientX, sy: e.clientY, ox: posRef.current.x, oy: posRef.current.y, ow: posRef.current.w, oh: posRef.current.h }
  }

  const { x, y, w, h } = disp
  const isPaidDone = table.status === 'occupied' && !table.order_id
  const style      = isPaidDone ? S.free : (S[table.status] ?? S.free)
  const showInfo   = h >= 110

  return (
    <div
      style={{ left: x, top: y, width: w, height: h }}
      className={cn(
        'absolute rounded-xl border-2 overflow-visible select-none transition-shadow',
        style.border,
        isSelected && !editMode && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
        editMode ? 'cursor-move shadow-2xl' : 'cursor-pointer hover:shadow-lg active:shadow-sm',
      )}
      onMouseDown={editMode ? startMove : undefined}
      onClick={!editMode ? () => onSelect(table.id) : undefined}
    >
      {/* Background fill */}
      <div className={cn('w-full h-full rounded-[10px] flex flex-col items-center justify-center gap-0.5 p-2', style.bg)}>

        {/* Table number */}
        <span className="text-2xl font-bold text-foreground leading-none">
          #{table.table_number}
        </span>

        {/* Custom name */}
        {table.name && table.name !== `Tavolina ${table.table_number}` && showInfo && (
          <span className="text-[10px] text-muted-foreground truncate w-full text-center px-1 leading-tight">
            {table.name}
          </span>
        )}

        {/* Order total when occupied */}
        {table.status === 'occupied' && !isPaidDone && table.order_total > 0 && showInfo && (
          <span className={cn('text-sm font-bold mt-0.5', style.label)}>
            {formatCurrency(table.order_total)}
          </span>
        )}

        {/* Paid badge */}
        {isPaidDone && (
          <span className="text-[10px] text-green-400 font-semibold mt-0.5">Paguar ✓</span>
        )}

        {/* Waiter */}
        {table.waiter_name && table.status === 'occupied' && !isPaidDone && h >= 130 && (
          <span className="text-[9px] text-muted-foreground truncate w-full text-center px-1">
            {table.waiter_name}
          </span>
        )}

        {/* Capacity + section footer */}
        {showInfo && (
          <span className="text-[9px] text-muted-foreground/50 mt-auto flex items-center gap-1">
            <Users size={8} />
            {table.capacity}
            {table.section ? ` · ${table.section}` : ''}
          </span>
        )}
      </div>

      {/* ── Edit-mode overlays ───────────────────────────────── */}
      {editMode && (
        <>
          {/* Move icon hint */}
          <div className="absolute top-1 right-1 text-muted-foreground/30 pointer-events-none">
            <Move size={10} />
          </div>

          {/* Corner handles */}
          <div onMouseDown={e => startResize(e, 'nw')}
            className="absolute -top-2 -left-2 w-4 h-4 rounded bg-primary border-2 border-background cursor-nw-resize z-20 hover:scale-125 transition-transform" />
          <div onMouseDown={e => startResize(e, 'ne')}
            className="absolute -top-2 -right-2 w-4 h-4 rounded bg-primary border-2 border-background cursor-ne-resize z-20 hover:scale-125 transition-transform" />
          <div onMouseDown={e => startResize(e, 'sw')}
            className="absolute -bottom-2 -left-2 w-4 h-4 rounded bg-primary border-2 border-background cursor-sw-resize z-20 hover:scale-125 transition-transform" />
          <div onMouseDown={e => startResize(e, 'se')}
            className="absolute -bottom-2 -right-2 w-4 h-4 rounded bg-primary border-2 border-background cursor-se-resize z-20 hover:scale-125 transition-transform" />

          {/* Edge mid handles */}
          <div onMouseDown={e => startResize(e, 'ne')}
            className="absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-primary/70 border border-background cursor-n-resize z-20" />
          <div onMouseDown={e => startResize(e, 'sw')}
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-primary/70 border border-background cursor-s-resize z-20" />
          <div onMouseDown={e => startResize(e, 'nw')}
            className="absolute top-1/2 -translate-y-1/2 -left-2 w-3 h-3 rounded-full bg-primary/70 border border-background cursor-w-resize z-20" />
          <div onMouseDown={e => startResize(e, 'se')}
            className="absolute top-1/2 -translate-y-1/2 -right-2 w-3 h-3 rounded-full bg-primary/70 border border-background cursor-e-resize z-20" />
        </>
      )}
    </div>
  )
}

// ── Legend ────────────────────────────────────────────────────────
function Legend() {
  const items = [
    { color: 'bg-green-400',  label: 'Lirë'      },
    { color: 'bg-amber-400',  label: 'Zënë'      },
    { color: 'bg-purple-400', label: 'Rezervuar' },
    { color: 'bg-rose-400',   label: 'Pastrim'   },
  ]
  return (
    <div className="flex items-center gap-3">
      {items.map(({ color, label }) => (
        <span key={label} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className={cn('w-2 h-2 rounded-full', color)} />
          {label}
        </span>
      ))}
    </div>
  )
}

// ── Main floor-plan component ─────────────────────────────────────
export default function FloorPlan({ selectedTableId, onSelect }) {
  const { tables, saveLayout } = useTablesStore()
  const [editMode, setEditMode] = useState(false)

  // Stable onSave so FloorTable effect doesn't re-register
  const handleSave = useCallback(
    (id, x, y, w, h) => saveLayout(id, x, y, w, h),
    [saveLayout]
  )

  // Stable onSelect
  const handleSelect = useCallback(
    (id) => { if (!editMode) onSelect(id) },
    [editMode, onSelect]
  )

  // Auto-arrange default positions (grid layout) for tables without saved positions
  const initPositions = useMemo(() => {
    const COLS = 6
    const GAP  = 160
    const PAD  = 30
    const map  = {}
    tables.forEach((t, i) => {
      map[t.id] = {
        x: t.pos_x > 0 ? t.pos_x : PAD + (i % COLS) * GAP,
        y: t.pos_y > 0 ? t.pos_y : PAD + Math.floor(i / COLS) * GAP,
        w: t.pos_w > 0 ? t.pos_w : DEF_W,
        h: t.pos_h > 0 ? t.pos_h : DEF_H,
      }
    })
    return map
  }, [tables.length])  // only recalc when table count changes

  // Auto-save initial positions for tables that have none
  useEffect(() => {
    tables.forEach((t, i) => {
      if (t.pos_x === 0 && t.pos_y === 0) {
        const pos = initPositions[t.id]
        if (pos) saveLayout(t.id, pos.x, pos.y, pos.w, pos.h)
      }
    })
  }, [tables.length])  // run once when tables load

  function autoArrange() {
    const COLS = 6
    const GAP  = 160
    const PAD  = 30
    tables.forEach((t, i) => {
      const x = PAD + (i % COLS) * GAP
      const y = PAD + Math.floor(i / COLS) * GAP
      saveLayout(t.id, x, y, DEF_W, DEF_H)
    })
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">

      {/* ── Toolbar ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/40 flex-shrink-0 bg-card/30">
        <Legend />

        <div className="flex items-center gap-2">
          {editMode && (
            <button
              onClick={autoArrange}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground border border-border/50 hover:text-foreground hover:bg-secondary/60 transition-colors"
            >
              <RotateCcw size={12} />
              Auto-rradhit
            </button>
          )}
          <button
            onClick={() => setEditMode(m => !m)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all',
              editMode
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-card border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/60'
            )}
          >
            {editMode
              ? <><Check size={12} /> Kryej editimin</>
              : <><PenLine size={12} /> Edito planin</>
            }
          </button>
        </div>
      </div>

      {/* ── Canvas ──────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto">
        <div
          style={{
            width: CANVAS_W,
            height: CANVAS_H,
            position: 'relative',
            ...(editMode ? {
              backgroundImage: 'radial-gradient(circle, rgba(100,100,100,0.25) 1px, transparent 1px)',
              backgroundSize: `${GRID}px ${GRID}px`,
            } : {}),
          }}
        >
          {tables.map(table => (
            <FloorTable
              key={table.id}
              table={table}
              isSelected={table.id === selectedTableId}
              editMode={editMode}
              onSelect={handleSelect}
              onSave={handleSave}
              initPos={initPositions[table.id] ?? { x: 30, y: 30, w: DEF_W, h: DEF_H }}
            />
          ))}

          {tables.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground/50">
              Asnjë tavolinë e regjistruar
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
