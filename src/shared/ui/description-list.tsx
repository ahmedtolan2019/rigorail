import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/**
 * Label and value pairs for a record's facts. One column on phones; `columns`
 * from `sm` up. Values isolate their direction, so a Latin reference or a phone
 * number keeps its order inside Arabic text.
 */
export function DescriptionList({
  items,
  columns = 2,
  className,
}: {
  items: { label: string; value: ReactNode; wide?: boolean }[]
  columns?: 1 | 2 | 3
  className?: string
}) {
  return (
    <dl
      data-slot="description-list"
      className={cn(
        'grid gap-x-6 gap-y-4',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3',
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            'grid min-w-0 content-start gap-1',
            item.wide && 'sm:col-span-full',
          )}
        >
          <dt className="text-xs font-medium text-muted-foreground">
            {item.label}
          </dt>
          <dd className="min-w-0 text-sm font-medium break-words">
            {item.value ?? '-'}
          </dd>
        </div>
      ))}
    </dl>
  )
}
