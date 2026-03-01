import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import {
  RefreshCw, Plus, LayoutGrid, List, Map,
  CheckCircle2, Sparkles, BookMarked, WashingMachine, RotateCcw, GripHorizontal,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import TableCard from '@/components/tables/TableCard'
import TableDetailPanel from '@/components/tables/TableDetailPanel'
import AddTableModal from '@/components/tables/AddTableModal'
import FloorPlan from '@/components/tables/FloorPlan'
import useTablesStore from '@/store/tablesStore'
import useAuthStore from '@/store/authStore'

// ─── Status summary pill ─────────────────────────────────────────
function StatPill({ icon: Icon, label, count, colorClass }) {
  return (
    <div className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border', colorClass)}>
      <Icon size={12} />
      <span>{label}</span>
      <span className="font-bold">{count}</span>
    </div>
  )
}

// ─── Section tab ─────────────────────────────────────────────────
function SectionTab({ label, count, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap',
        active
          ? 'bg-primary/15 text-primary border border-primary/25'
          : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
      )}
    >
      {label}
      <span className={cn(
        'text-[10px] rounded-full px-1.5 py-0.5 font-bold',
        active ? 'bg-primary/25 text-primary' : 'bg-secondary text-muted-foreground'
      )}>
        {count}
      </span>
    </button>
  )
}

// ─── Main page ───────────────────────────────────────────────────
export default function Tables({ onOpenOrder }) {
  const { hasRole } = useAuthStore()
  const {
    tables, selectedTableId, isLoading, lastUpdated,
    fetch, startPolling, stopPolling, selectTable,
  } = useTablesStore()

  const [activeSection, setActiveSection] = useState('all')
  const [showAddModal,  setShowAddModal]  = useState(false)
  const [isRefreshing,  setIsRefreshing]  = useState(false)
  const [viewMode, setViewMode] = useState(
    () => localStorage.getItem('vizualx-tables-view') ?? 'grid'
  )

  // Continuous card size in px (120 – 260)
  const [cardSizePx, setCardSizePx] = useState(
    () => parseInt(localStorage.getItem('vizualx-tables-cardpx') ?? '160', 10)
  )

  // Custom table order — array of IDs, or null = default (by table_number)
  const [tableOrder, setTableOrder] = useState(() => {
    try {
      const s = localStorage.getItem('vizualx-tables-order')
      return s ? JSON.parse(s) : null
    } catch { return null }
  })

  // Detail panel width (resize via drag handle)
  const [panelWidth, setPanelWidth] = useState(
    () => parseInt(localStorage.getItem('vizualx-tables-panelwidth') ?? '320', 10)
  )
  const isResizingPanel = useRef(false)
  const resizeStart     = useRef({ x: 0, width: 320 })

  useEffect(() => {
    function onMove(e) {
      if (!isResizingPanel.current) return
      const delta = resizeStart.current.x - e.clientX
      const newW  = Math.max(240, Math.min(560, resizeStart.current.width + delta))
      setPanelWidth(newW)
    }
    function onUp() {
      if (!isResizingPanel.current) return
      isResizingPanel.current = false
      setPanelWidth(w => { localStorage.setItem('vizualx-tables-panelwidth', String(w)); return w })
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [])

  const onResizeMouseDown = useCallback((e) => {
    isResizingPanel.current = true
    resizeStart.current     = { x: e.clientX, width: panelWidth }
    e.preventDefault()
  }, [panelWidth])

  // Start/stop polling
  useEffect(() => { startPolling(); return () => stopPolling() }, [])

  // ── Derived data ──────────────────────────────────────────────
  const sections = useMemo(() => {
    const map = {}
    for (const t of tables) {
      const s = t.section ?? 'Tjetër'
      map[s] = (map[s] ?? 0) + 1
    }
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]))
  }, [tables])

  const filtered = useMemo(() => {
    if (activeSection === 'all') return tables
    return tables.filter(t => (t.section ?? 'Tjetër') === activeSection)
  }, [tables, activeSection])

  // Apply custom order
  const orderedFiltered = useMemo(() => {
    if (!tableOrder) return [...filtered].sort((a, b) => a.table_number - b.table_number)
    const orderMap = new Map(tableOrder.map((id, i) => [id, i]))
    return [...filtered].sort((a, b) => {
      const ai = orderMap.has(a.id) ? orderMap.get(a.id) : Infinity
      const bi = orderMap.has(b.id) ? orderMap.get(b.id) : Infinity
      return ai !== bi ? ai - bi : a.table_number - b.table_number
    })
  }, [filtered, tableOrder])

  const stats = useMemo(() => ({
    free:     tables.filter(t => t.status === 'free').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    reserved: tables.filter(t => t.status === 'reserved').length,
    cleaning: tables.filter(t => t.status === 'cleaning').length,
  }), [tables])

  const selectedTable = tables.find(t => t.id === selectedTableId) ?? null

  async function handleRefresh() {
    setIsRefreshing(true)
    await fetch()
    setTimeout(() => setIsRefreshing(false), 600)
  }

  function changeCardSize(px) {
    setCardSizePx(px)
    localStorage.setItem('vizualx-tables-cardpx', String(px))
  }

  function changeViewMode(m) {
    setViewMode(m)
    localStorage.setItem('vizualx-tables-view', m)
  }

  function handleReorder(newOrderIds) {
    setTableOrder(newOrderIds)
    localStorage.setItem('vizualx-tables-order', JSON.stringify(newOrderIds))
  }

  function resetOrder() {
    setTableOrder(null)
    localStorage.removeItem('vizualx-tables-order')
  }

  // Resizable detail panel wrapper
  function renderDetailPanel(table) {
    if (!table) return null
    return (
      <>
        {/* Drag handle */}
        <div
          onMouseDown={onResizeMouseDown}
          title="Zgjero / ngushtë panelin"
          className="w-2 flex-shrink-0 cursor-col-resize group relative flex items-center justify-center"
          style={{ background: 'transparent' }}
        >
          <div className="w-0.5 h-10 rounded-full bg-border/50 group-hover:bg-primary/60 group-active:bg-primary transition-colors" />
        </div>
        <div style={{ width: panelWidth, minWidth: 240, maxWidth: 560 }} className="flex-shrink-0 h-full">
          <TableDetailPanel
            table={table}
            onClose={() => selectTable(null)}
            onOpenOrder={(tableId) => {
              selectTable(null)
              onOpenOrder?.(tableId)
            }}
          />
        </div>
      </>
    )
  }

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Toolbar ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 flex-shrink-0 gap-3">
        {/* Section tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <SectionTab
            label="Të gjitha"
            count={tables.length}
            active={activeSection === 'all'}
            onClick={() => setActiveSection('all')}
          />
          {sections.map(([sec, cnt]) => (
            <SectionTab key={sec} label={sec} count={cnt}
              active={activeSection === sec}
              onClick={() => setActiveSection(sec)}
            />
          ))}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2 flex-shrink-0">

          {/* Card size slider — grid/list only */}
          {viewMode !== 'floorplan' && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground font-medium">S</span>
              <input
                type="range" min="110" max="260" step="10"
                value={cardSizePx}
                onChange={e => changeCardSize(parseInt(e.target.value))}
                className="w-20 h-1 accent-primary cursor-pointer"
                title={`Madhësia e kartave: ${cardSizePx}px`}
              />
              <span className="text-[10px] text-muted-foreground font-medium">L</span>
            </div>
          )}

          {/* Reset order button — only when custom order active */}
          {tableOrder && viewMode === 'grid' && (
            <button
              onClick={resetOrder}
              title="Kthe rendin default"
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-amber-400 border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 transition-colors"
            >
              <RotateCcw size={11} />
              Default
            </button>
          )}

          {/* View toggle */}
          <div className="flex items-center bg-secondary/50 rounded-lg p-0.5 border border-border/50">
            {[
              { m: 'grid',      Icon: LayoutGrid, title: 'Grid'       },
              { m: 'list',      Icon: List,        title: 'Listë'     },
              { m: 'floorplan', Icon: Map,         title: 'Plan salle' },
            ].map(({ m, Icon, title }) => (
              <button
                key={m}
                onClick={() => changeViewMode(m)}
                title={title}
                className={cn(
                  'p-1.5 rounded-md transition-colors',
                  viewMode === m ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>

          <Button size="sm" variant="outline" onClick={handleRefresh}
            disabled={isRefreshing} className="h-8 px-2.5 gap-1.5"
          >
            <RefreshCw size={13} className={cn(isRefreshing && 'animate-spin')} />
            <span className="text-xs">Rifresko</span>
          </Button>

          {hasRole('manager') && (
            <Button size="sm" onClick={() => setShowAddModal(true)} className="h-8 px-2.5 gap-1.5">
              <Plus size={13} />
              <span className="text-xs">Shto</span>
            </Button>
          )}
        </div>
      </div>

      {/* ── Stats bar ───────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-border/40 flex-shrink-0 overflow-x-auto">
        <StatPill icon={CheckCircle2}   label="Lirë"      count={stats.free}     colorClass="border-green-500/25  bg-green-500/8   text-green-400" />
        <StatPill icon={Sparkles}       label="Të zëna"   count={stats.occupied} colorClass="border-amber-500/25  bg-amber-500/8   text-amber-400" />
        <StatPill icon={BookMarked}     label="Rezervuar" count={stats.reserved} colorClass="border-purple-500/25 bg-purple-500/8  text-purple-400" />
        <StatPill icon={WashingMachine} label="Pastrim"   count={stats.cleaning} colorClass="border-rose-500/25   bg-rose-500/8    text-rose-400" />
        {lastUpdated && (
          <span className="ml-auto text-[10px] text-muted-foreground/50 flex-shrink-0">
            {lastUpdated.toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        )}
      </div>

      {/* ── Content ─────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {viewMode === 'floorplan' ? (
          <>
            <FloorPlan selectedTableId={selectedTableId} onSelect={selectTable} />
            {renderDetailPanel(selectedTable)}
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4">
              {isLoading && tables.length === 0 ? (
                <GridSkeleton />
              ) : orderedFiltered.length === 0 ? (
                <EmptyState section={activeSection} />
              ) : viewMode === 'grid' ? (
                <GridView
                  tables={orderedFiltered}
                  selectedTableId={selectedTableId}
                  onSelect={selectTable}
                  cardSizePx={cardSizePx}
                  onReorder={handleReorder}
                />
              ) : (
                <ListView
                  tables={orderedFiltered}
                  selectedTableId={selectedTableId}
                  onSelect={selectTable}
                />
              )}
            </div>
            {renderDetailPanel(selectedTable)}
          </>
        )}
      </div>

      <AddTableModal open={showAddModal} onClose={() => setShowAddModal(false)} />
    </div>
  )
}

// ─── Draggable grid view ──────────────────────────────────────────
function GridView({ tables, selectedTableId, onSelect, cardSizePx, onReorder }) {
  const { setTableStatus } = useTablesStore()
  const [dragId,     setDragId]     = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const compact = cardSizePx < 145

  function handleDrop(e, targetId) {
    e.preventDefault()
    if (!dragId || dragId === targetId) { setDragId(null); setDragOverId(null); return }
    const ids  = tables.map(t => t.id)
    const from = ids.indexOf(dragId)
    const to   = ids.indexOf(targetId)
    if (from < 0 || to < 0) { setDragId(null); setDragOverId(null); return }
    const newIds = [...ids]
    newIds.splice(from, 1)
    newIds.splice(to, 0, dragId)
    onReorder(newIds)
    setDragId(null)
    setDragOverId(null)
  }

  return (
    <div
      className="grid gap-3"
      style={{ gridTemplateColumns: `repeat(auto-fill, ${cardSizePx}px)` }}
    >
      {tables.map(table => (
        <div
          key={table.id}
          className={cn(
            'relative group',
            dragOverId === table.id && dragId !== table.id
              && 'ring-2 ring-primary/70 ring-offset-2 ring-offset-background rounded-xl',
          )}
          style={{ opacity: dragId === table.id ? 0.25 : 1, transition: 'opacity 0.15s' }}
          onDragOver={e => { e.preventDefault(); if (table.id !== dragId) setDragOverId(table.id) }}
          onDragLeave={() => setDragOverId(prev => prev === table.id ? null : prev)}
          onDrop={e => handleDrop(e, table.id)}
        >
          {/* ── Drag handle — visible on hover ───────────── */}
          <div
            draggable
            title="Tërhiq për të rirenditur"
            onDragStart={e => {
              setDragId(table.id)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(table.id))
            }}
            onDragEnd={() => { setDragId(null); setDragOverId(null) }}
            className={cn(
              'absolute top-1 left-1/2 -translate-x-1/2 z-20 cursor-grab active:cursor-grabbing',
              'px-2 py-0.5 rounded-md bg-background/90 border border-border/60 shadow-sm',
              'opacity-0 group-hover:opacity-100 transition-opacity duration-150',
            )}
          >
            <GripHorizontal size={12} className="text-muted-foreground/60" />
          </div>

          <TableCard
            table={table}
            isSelected={table.id === selectedTableId}
            onClick={() => onSelect(table.id)}
            onFree={id => setTableStatus(id, 'free')}
            compact={compact}
          />
        </div>
      ))}
    </div>
  )
}

// ─── List view ────────────────────────────────────────────────────
function ListView({ tables, selectedTableId, onSelect }) {
  return (
    <div className="space-y-1">
      {tables.map(table => {
        const isSelected = table.id === selectedTableId
        return (
          <div
            key={table.id}
            onClick={() => onSelect(table.id)}
            className={cn(
              'flex items-center gap-4 px-4 py-3 rounded-lg border cursor-pointer transition-all bg-card hover:bg-card/80',
              isSelected
                ? 'border-primary/30 ring-1 ring-primary/20'
                : 'border-border/40 hover:border-border',
            )}
          >
            <span className="text-lg font-bold text-foreground w-8 flex-shrink-0 text-center">
              #{table.table_number}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {table.name ?? `Tavolina ${table.table_number}`}
              </p>
              <p className="text-xs text-muted-foreground">{table.section} · {table.capacity} vende</p>
            </div>
            {table.status === 'occupied' && (
              <div className="text-right flex-shrink-0">
                {table.waiter_name && (
                  <p className="text-xs text-muted-foreground">{table.waiter_name}</p>
                )}
                {table.order_total > 0 && (
                  <p className="text-sm font-semibold text-amber-400">
                    {new Intl.NumberFormat('sq-AL').format(table.order_total)} L
                  </p>
                )}
              </div>
            )}
            <div className="flex-shrink-0">
              <StatusDot status={table.status} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StatusDot({ status }) {
  const colors = { free: 'bg-green-400', occupied: 'bg-amber-400', reserved: 'bg-purple-400', cleaning: 'bg-rose-400' }
  return <span className={cn('w-2.5 h-2.5 rounded-full animate-pulse', colors[status] ?? colors.free)} />
}

// ─── Skeleton ────────────────────────────────────────────────────
function GridSkeleton() {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="h-40 rounded-xl bg-secondary/40 border-2 border-border/30 animate-pulse" />
      ))}
    </div>
  )
}

// ─── Empty state ─────────────────────────────────────────────────
function EmptyState({ section }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center py-20">
      <div className="w-14 h-14 rounded-2xl bg-secondary/60 flex items-center justify-center mb-3">
        <LayoutGrid size={24} className="text-muted-foreground/50" />
      </div>
      <p className="text-sm text-muted-foreground">
        {section === 'all' ? 'Asnjë tavolinë e regjistruar' : `Asnjë tavolinë në "${section}"`}
      </p>
    </div>
  )
}
