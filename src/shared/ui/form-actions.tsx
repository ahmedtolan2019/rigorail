import type { ReactNode } from 'react'
import { useSoftKeyboard } from '@/shared/hooks/use-soft-keyboard'
import { cn } from '@/shared/lib/utils'

/**
 * The form's sticky save bar: status at the start (for example "Unsaved changes"),
 * actions at the end with the primary action last. It sticks to the bottom of the
 * screen above the phone tab bar and presenter controls, and above the on-screen
 * keyboard while a field has focus, so Save is always one tap away. Put it last
 * inside the `<form>`.
 */
export function FormActions({
  status,
  children,
  className,
}: {
  status?: ReactNode
  children: ReactNode
  className?: string
}) {
  const keyboard = useSoftKeyboard()
  return (
    <div
      data-slot="form-actions"
      data-print="hide"
      style={
        keyboard.open
          ? // The tab bar hides behind the keyboard; sit right on top of it.
            { bottom: keyboard.inset }
          : undefined
      }
      className={cn(
        'sticky bottom-(--bottom-inset) z-10 -mx-(--page-space) flex items-center justify-between gap-3 border-t bg-background/95 px-(--page-space) py-3 backdrop-blur-sm sm:bottom-[calc(var(--bottom-inset)+1rem)] sm:mx-0 sm:rounded-xl sm:border sm:px-4 sm:shadow-lg',
        className,
      )}
    >
      <span
        role="status"
        className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
      >
        {status}
      </span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}
