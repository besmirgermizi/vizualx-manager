import { Badge } from '@/components/ui/badge'

const STATUS_META = {
  free:     { label: 'Lirë',      variant: 'free',     dot: 'bg-green-400'  },
  occupied: { label: 'E zënë',    variant: 'occupied',  dot: 'bg-amber-400'  },
  reserved: { label: 'Rezervuar', variant: 'reserved',  dot: 'bg-purple-400' },
  cleaning: { label: 'Pastrim',   variant: 'cleaning',  dot: 'bg-rose-400'   },
}

export function getStatusMeta(status) {
  return STATUS_META[status] ?? STATUS_META.free
}

export default function TableStatusBadge({ status, showDot = true, className }) {
  const meta = getStatusMeta(status)
  return (
    <Badge variant={meta.variant} className={className}>
      {showDot && (
        <span className={`mr-1.5 w-1.5 h-1.5 rounded-full ${meta.dot} animate-pulse`} />
      )}
      {meta.label}
    </Badge>
  )
}
