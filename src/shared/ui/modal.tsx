import * as React from 'react'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog'
import {
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from './sheet-surface'

/**
 * The application's modal surface: a centered dialog from `md` up and a bottom
 * sheet on phones (drag handle, swipe to dismiss, inner scroll, safe area), with
 * one API. Modules use it instead of `dialog.tsx` (lint enforces this), so every
 * screen gets native phone behavior without branching on the device.
 *
 * ```tsx
 * <Modal open={open} onOpenChange={setOpen}>
 *   <ModalContent>
 *     <ModalHeader><ModalTitle>…</ModalTitle><ModalDescription>…</ModalDescription></ModalHeader>
 *     <ModalBody>…</ModalBody>
 *     <ModalFooter><Button variant="outline">Cancel</Button><Button>Save</Button></ModalFooter>
 *   </ModalContent>
 * </Modal>
 * ```
 */
const MobileContext = React.createContext(false)
const useSheet = () => React.useContext(MobileContext)

function Modal({
  snapPoints,
  children,
  ...props
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Phone only: heights the sheet rests at, for example `[0.5, 1]`. */
  snapPoints?: (number | string)[]
  children?: React.ReactNode
}) {
  const mobile = useIsMobile()
  return (
    <MobileContext.Provider value={mobile}>
      {mobile ? (
        <SheetRoot {...props} snapPoints={snapPoints}>
          {children}
        </SheetRoot>
      ) : (
        <Dialog {...props}>{children}</Dialog>
      )}
    </MobileContext.Provider>
  )
}

function ModalTrigger(props: React.ComponentProps<typeof DialogTrigger>) {
  return useSheet() ? <SheetTrigger {...props} /> : <DialogTrigger {...props} />
}

function ModalClose(props: React.ComponentProps<typeof DialogClose>) {
  return useSheet() ? <SheetClose {...props} /> : <DialogClose {...props} />
}

function ModalContent({
  className,
  sheetClassName,
  children,
  size,
  sectioned = false,
  showCloseButton,
  ...props
}: React.ComponentProps<typeof DialogContent> & {
  /** Classes for the phone sheet only (`className` styles the dialog). */
  sheetClassName?: string
}) {
  if (useSheet())
    return (
      <SheetContent className={sheetClassName} {...props}>
        {sectioned ? (
          children
        ) : (
          // Unsectioned content scrolls as one column, like the dialog's grid.
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
            {children}
          </div>
        )}
      </SheetContent>
    )
  return (
    <DialogContent
      className={className}
      size={size}
      sectioned={sectioned}
      showCloseButton={showCloseButton}
      {...props}
    >
      {children}
    </DialogContent>
  )
}

function ModalHeader({ className, ...props }: React.ComponentProps<'div'>) {
  const sheet = useSheet()
  if (sheet)
    return (
      <SheetHeader
        className={cn(
          // Inside an unsectioned sheet the scroller already pads.
          'text-start [.grid>&]:p-0',
          className,
        )}
        {...props}
      />
    )
  return <DialogHeader className={className} {...props} />
}

function ModalTitle(props: React.ComponentProps<typeof DialogTitle>) {
  return useSheet() ? <SheetTitle {...props} /> : <DialogTitle {...props} />
}

function ModalDescription(
  props: React.ComponentProps<typeof DialogDescription>,
) {
  return useSheet() ? (
    <SheetDescription {...props} />
  ) : (
    <DialogDescription {...props} />
  )
}

/** Scrolling middle of a `sectioned` modal. */
function ModalBody(props: React.ComponentProps<'div'>) {
  return useSheet() ? <SheetBody {...props} /> : <DialogBody {...props} />
}

function ModalFooter({ className, ...props }: React.ComponentProps<'div'>) {
  const sheet = useSheet()
  if (sheet)
    return (
      <SheetFooter
        className={cn(
          '[.grid>&]:sticky [.grid>&]:-bottom-4 [.grid>&]:-mx-4 [.grid>&]:-mb-4 [.grid>&]:mt-2 [.grid>&]:bg-background',
          className,
        )}
        {...props}
      />
    )
  return <DialogFooter className={className} {...props} />
}

export {
  Modal,
  ModalBody,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
  useSheet as useModalIsSheet,
}
