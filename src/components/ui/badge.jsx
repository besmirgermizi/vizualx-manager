import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default:     'border-transparent bg-primary/20 text-primary',
        secondary:   'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive/20 text-destructive',
        outline:     'border-border text-foreground',
        free:        'border-green-500/30  bg-green-500/15  text-green-400',
        occupied:    'border-amber-500/30  bg-amber-500/15  text-amber-400',
        reserved:    'border-purple-500/30 bg-purple-500/15 text-purple-400',
        cleaning:    'border-rose-500/30   bg-rose-500/15   text-rose-400',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
