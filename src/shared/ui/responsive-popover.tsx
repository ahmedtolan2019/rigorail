import * as React from 'react'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from './sheet-surface'

/**
 * A popover from `md` up and a titled bottom sheet on phones. Pickers (combobox,
 * date pickers) and panels such as the filter list use it, so a phone never gets
 * a tiny floating panel that the keyboard or the screen edge cuts off.
 */
const SheetContext = React.createContext(false)

function ResponsivePopover({
  children,
  ...props
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}) {
  const sheet = useIsMobile()
  return (
    <SheetContext.Provider value={sheet}>
      {sheet ? (
        <SheetRoot {...props}>{children}</SheetRoot>
      ) : (
        <Popover {...props}>{children}</Popover>
      )}
    </SheetContext.Provider>
  )
}

function ResponsivePopoverTrigger(
  props: React.ComponentProps<typeof PopoverTrigger>,
) {
  return React.useContext(SheetContext) ? (
    <SheetTrigger {...props} />
  ) : (
    <PopoverTrigger {...props} />
  )
}

function ResponsivePopoverContent({
  title,
  description,
  className,
  sheetClassName,
  footer,
  children,
  ...props
}: React.ComponentProps<typeof PopoverContent> & {
  /** Heading of the phone sheet (also its accessible name). */
  title: string
  /** Optional sheet description; screen readers only. */
  description?: string
  /** Classes for the phone sheet's body. */
  sheetClassName?: string
  /** Phone only: actions pinned under the scrolling body. */
  footer?: React.ReactNode
}) {
  if (!React.useContext(SheetContext))
    return (
      <PopoverContent className={className} {...props}>
        {children}
      </PopoverContent>
    )
  return (
    <SheetContent
      {...(description ? {} : { 'aria-describedby': undefined })}
      onOpenAutoFocus={props.onOpenAutoFocus}
    >
      <SheetHeader className="text-start">
        <SheetTitle>{title}</SheetTitle>
        {description && (
          <SheetDescription className="sr-only">{description}</SheetDescription>
        )}
      </SheetHeader>
      <div
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4',
          sheetClassName,
        )}
      >
        {children}
      </div>
      {footer && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
          {footer}
        </div>
      )}
    </SheetContent>
  )
}

/** True inside a phone sheet; lets a picker drop desktop-only chrome. */
function useInSheet() {
  return React.useContext(SheetContext)
}

export {
  ResponsivePopover,
  ResponsivePopoverContent,
  ResponsivePopoverTrigger,
  useInSheet,
}
