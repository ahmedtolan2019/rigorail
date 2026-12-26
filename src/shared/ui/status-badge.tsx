import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/** Meaning, not color: each tone pairs a tint with wording the user reads. */
export type StatusTone =
  'neutral' | 'info' | 'progress' | 'warning' | 'success' | 'danger'

const tones: Record<StatusTone, string> = {
  neutral: 'bg-muted text-muted-foreground [&>i]:bg-muted-foreground/60',
  info: 'bg-info/10 text-info [&>i]:bg-info',
  progress: 'bg-primary/10 text-primary [&>i]:bg-primary',
  warning: 'bg-warning/12 text-warning [&>i]:bg-warning',
  success: 'bg-success/12 text-success [&>i]:bg-success',
  danger: 'bg-destructive/10 text-destructive [&>i]:bg-destructive',
}

/**
 * A record's status: a dot plus the status wording, so it reads without color
 * (WCAG 1.4.1). Map statuses to tones in the owning module's presentation file;
 * `live` pulses the dot for states that are happening now (in the room, on call).
 */
export function StatusBadge({
  tone,
  live = false,
  className,
  children,
  ...props
}: {
  tone: StatusTone
  live?: boolean
  className?: string
  children: ReactNode
} & Omit<ComponentProps<'span'>, 'children'>) {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    >
      <i
        aria-hidden="true"
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          live && 'animate-pulse motion-reduce:animate-none',
        )}
      />
      {children}
    </span>
  )
}
