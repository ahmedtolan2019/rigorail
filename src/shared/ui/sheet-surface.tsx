import * as React from 'react'
import { useRouter } from '@tanstack/react-router'
import { Drawer as DrawerPrimitive } from 'vaul'
import { cn } from '@/shared/lib/utils'

/**
 * The phone bottom sheet every responsive primitive shares (modal, action menu,
 * pickers, confirmations): a drag handle, swipe to dismiss, at most 92% of the
 * dynamic viewport, inner scrolling and room for the home indicator. Built on
 * vaul, which is Radix Dialog underneath, so focus trapping, Escape and labelling
 * match the desktop dialog. Prefer `Modal`, `ActionMenu` or `ResponsivePopover`;
 * use these parts directly only to build another responsive primitive.
 */

/**
 * Elements marked `data-outside-ignore` (presenter controls) never dismiss an open
 * sheet, dialog or popover when pressed: the overlay stays open while they act.
 */
export function ignoreMarkedOutside(event: Event) {
  const target = event.target
  if (target instanceof Element && target.closest('[data-outside-ignore]'))
    event.preventDefault()
}

// Open sheets, innermost last. The phone back button (and the browser's) closes the
// innermost one instead of leaving the screen, as on a native app.
const openSheets: (() => void)[] = []
let releaseBack: (() => void) | undefined

/** Whether a sheet is open; a leave guard lets back close the sheet first. */
export const isSheetOpen = () => openSheets.length > 0

function useCloseOnBack(open: boolean, close: () => void) {
  // Optional: signed-out screens and tests render sheets without a router.
  const router = useRouter({ warn: false }) as
    ReturnType<typeof useRouter> | undefined
  const latest = React.useRef(close)
  React.useEffect(() => {
    latest.current = close
  })
  React.useEffect(() => {
    if (!open || !router) return
    const entry = () => latest.current()
    openSheets.push(entry)
    releaseBack ??= router.history.block({
      enableBeforeUnload: false,
      blockerFn: ({ action }: { action: string }) => {
        const innermost = openSheets.at(-1)
        if (action !== 'BACK' || !innermost) return false
        innermost()
        return true
      },
    })
    return () => {
      openSheets.splice(openSheets.indexOf(entry), 1)
      if (!openSheets.length) {
        releaseBack?.()
        releaseBack = undefined
      }
    }
  }, [open, router])
}

function SheetRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen)
  const open = controlledOpen ?? ownOpen
  const change = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  useCloseOnBack(open, () => change(false))
  // Inputs stay where they are when the keyboard opens: the sheet is already
  // sized to the dynamic viewport (`interactive-widget=resizes-content`).
  return (
    <DrawerPrimitive.Root
      data-slot="sheet"
      repositionInputs={false}
      open={open}
      onOpenChange={change}
      {...props}
    />
  )
}

const SheetTrigger = DrawerPrimitive.Trigger
const SheetClose = DrawerPrimitive.Close

function SheetContent({
  className,
  children,
  onPointerDownOutside,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-black/45 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 dark:bg-black/60"
      />
      <DrawerPrimitive.Content
        data-slot="sheet-content"
        onPointerDownOutside={(event) => {
          onPointerDownOutside?.(event)
          ignoreMarkedOutside(event)
        }}
        className={cn(
          'group/sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t bg-background pb-[env(safe-area-inset-bottom)] text-foreground shadow-[0_-8px_32px_-12px_rgb(0_0_0/0.25)] outline-none',
          className,
        )}
        {...props}
      >
        <div
          aria-hidden="true"
          data-slot="sheet-handle"
          className="mx-auto mt-2.5 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30"
        />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Portal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex shrink-0 flex-col gap-1 px-4 pt-2 pb-3', className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="sheet-title"
      className={cn('text-base leading-snug font-semibold', className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

/** The scrolling middle; the handle, header and footer stay put. */
function SheetBody({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-body"
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4',
        className,
      )}
      {...props}
    />
  )
}

/** Full-width buttons, primary on top (put it last in source, as on desktop). */
function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        'flex shrink-0 flex-col-reverse gap-2 border-t px-4 pt-3 pb-3 *:h-11 *:w-full',
        className,
      )}
      {...props}
    />
  )
}

export {
  SheetRoot,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetBody,
  SheetFooter,
}
