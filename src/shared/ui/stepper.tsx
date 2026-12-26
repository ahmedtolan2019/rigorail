import { Fragment } from 'react'
import { Check, Clock, Minus, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export type StepState = 'done' | 'current' | 'upcoming' | 'blocked' | 'skipped'
export interface Step {
  label: string
  state: StepState
  /** Who or when, for example "Nadia Saleh · 12 Mar"; parts keep their own direction. */
  meta?: string
}

const icons: Record<StepState, LucideIcon | null> = {
  done: Check,
  current: Clock,
  upcoming: null,
  blocked: X,
  skipped: Minus,
}

/**
 * A record's lifecycle (draft, approval, ordered, received) or a wizard's steps.
 * States differ by icon, weight and border as well as color, so they read in
 * grayscale; the current step carries `aria-current="step"`. Horizontal from `sm`,
 * a compact vertical list on phones. Pass `onSelect` to make done steps clickable
 * (a wizard's review jumping back to a section).
 */
export function Stepper({
  steps,
  label,
  onSelect,
  className,
}: {
  steps: Step[]
  label: string
  onSelect?: (index: number) => void
  className?: string
}) {
  return (
    <ol
      aria-label={label}
      data-slot="stepper"
      className={cn('grid gap-3 sm:flex sm:gap-0', className)}
    >
      {steps.map((step, index) => {
        const Icon = icons[step.state]
        const quiet = step.state === 'upcoming' || step.state === 'skipped'
        const marker = (
          <span
            className={cn(
              'relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 bg-card text-xs font-semibold tabular-nums',
              step.state === 'done' &&
                'border-primary bg-primary text-primary-foreground',
              step.state === 'current' &&
                'border-primary text-primary ring-4 ring-primary/15',
              step.state === 'blocked' &&
                'border-destructive bg-destructive text-white',
              quiet && 'border-border text-muted-foreground',
              step.state === 'skipped' && 'border-dashed',
            )}
          >
            {Icon ? (
              <Icon aria-hidden="true" className="size-3.5" />
            ) : (
              index + 1
            )}
          </span>
        )
        const text = (
          <span className="grid min-w-0 sm:pe-3">
            <span
              className={cn(
                'line-clamp-2 text-sm leading-snug',
                step.state === 'current' ? 'font-semibold' : 'font-medium',
                quiet && 'text-muted-foreground',
                step.state === 'skipped' && 'line-through',
              )}
            >
              {step.label}
            </span>
            {step.meta && (
              <span className="truncate text-xs text-muted-foreground">
                {step.meta.split(' · ').map((part, position) => (
                  <Fragment key={position}>
                    {position > 0 && ' · '}
                    <bdi>{part}</bdi>
                  </Fragment>
                ))}
              </span>
            )}
          </span>
        )
        const clickable = onSelect && step.state === 'done'
        return (
          <li
            key={step.label}
            aria-current={step.state === 'current' ? 'step' : undefined}
            className="relative flex items-start gap-3 sm:flex-1 sm:flex-col sm:items-stretch sm:gap-2"
          >
            <span className="flex items-center">
              {marker}
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mx-2 hidden h-0.5 flex-1 rounded-full sm:block',
                    step.state === 'done' ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}
            </span>
            {clickable ? (
              <button
                type="button"
                onClick={() => onSelect(index)}
                className="min-w-0 rounded-sm text-start outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {text}
              </button>
            ) : (
              text
            )}
            {/* Phones: a short connector under the marker keeps the steps joined. */}
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute start-[calc(0.875rem-1px)] top-8 h-[calc(100%-1.25rem)] w-0.5 rounded-full sm:hidden',
                  step.state === 'done' ? 'bg-primary' : 'bg-border',
                )}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
