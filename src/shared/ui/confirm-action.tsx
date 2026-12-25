import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'
import { Button } from './button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog'
import {
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from './sheet-surface'

const CHIPS = 6
const tones = {
  default: 'bg-primary/10 text-primary',
  warning: 'bg-warning/12 text-warning',
  destructive: 'bg-destructive/10 text-destructive',
}

/**
 * Confirmation for consequential or irreversible actions (approvals, bulk changes,
 * discarding work). Say what happens in the title, what is affected in `details`,
 * and repeat the action in the button. Prefer an Undo toast for small reversible
 * actions such as removing a row the user just added. On phones it is a bottom
 * sheet (still an `alertdialog`) with full-width buttons, confirm on top.
 * Without a trigger it is controlled with `open` and `onOpenChange`, for example
 * by a navigation blocker (`UnsavedChangesGuard`).
 */
export function ConfirmAction({
  title,
  description,
  confirmLabel,
  tone = 'warning',
  icon,
  details,
  chips,
  chipTotal,
  irreversible = false,
  pending = false,
  onConfirm,
  cancelLabel,
  open: controlledOpen,
  onOpenChange,
  children,
}: {
  title: string
  description: ReactNode
  /** Repeat the action and scope, for example "Approve 2 requests". */
  confirmLabel: string
  tone?: keyof typeof tones
  icon?: LucideIcon
  /** What will be affected, shown as a compact summary. */
  details?: [label: string, value: ReactNode][]
  /** Affected items or applied filters, shown as chips (first few, then "+N more"). */
  chips?: string[]
  /** Total behind `chips` when only the first few are listed. */
  chipTotal?: number
  irreversible?: boolean
  /** True while the action runs: the confirm button stays disabled. */
  pending?: boolean
  onConfirm: () => void
  /** Defaults to "Cancel"; name what staying means when it helps ("Keep editing"). */
  cancelLabel?: string
  /** Controlled open state; leave out to open from the trigger. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** The trigger, usually a Button. Leave out when controlled. */
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const sheet = useIsMobile()
  const [ownOpen, setOwnOpen] = useState(false)
  const open = controlledOpen ?? ownOpen
  const setOpen = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const Icon = icon ?? (tone === 'destructive' ? TriangleAlert : CircleAlert)
  const Title = sheet ? SheetTitle : AlertDialogTitle
  const Description = sheet ? SheetDescription : AlertDialogDescription
  // Confirm first: a controlled owner (a navigation blocker) must hear the
  // decision before the close, which it reads as "stay".
  const confirm = () => {
    onConfirm()
    setOpen(false)
  }
  const variant = tone === 'destructive' ? 'destructive' : 'default'
  const summary = (
    <div className={cn('flex gap-4', sheet ? 'px-4 pt-2 pb-4' : 'p-6')}>
      <span
        aria-hidden="true"
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full',
          tones[tone],
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Title className="text-base leading-snug">{title}</Title>
        <Description className="leading-relaxed">{description}</Description>
        {chips && chips.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={title}>
            {chips.slice(0, CHIPS).map((chip) => (
              <li
                key={chip}
                dir="auto"
                className="rounded-full border bg-muted/60 px-2 py-0.5 text-xs font-medium tabular-nums"
              >
                {chip}
              </li>
            ))}
            {(chipTotal ?? chips.length) > CHIPS && (
              <li className="rounded-full px-1.5 py-0.5 text-xs text-muted-foreground">
                {t('moreCount', {
                  count: (chipTotal ?? chips.length) - CHIPS,
                })}
              </li>
            )}
          </ul>
        )}
        {details && details.length > 0 && (
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="truncate text-end font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {irreversible && (
          <p
            className={cn(
              'mt-1 flex items-center gap-1.5 text-xs font-medium',
              tone === 'destructive' ? 'text-destructive' : 'text-warning',
            )}
          >
            <TriangleAlert aria-hidden="true" className="size-3.5" />
            {t('cannotUndo')}
          </p>
        )}
      </div>
    </div>
  )
  if (sheet)
    return (
      <SheetRoot open={open} onOpenChange={setOpen}>
        {children && <SheetTrigger asChild>{children}</SheetTrigger>}
        <SheetContent role="alertdialog">
          {summary}
          <SheetFooter>
            <SheetClose asChild>
              <Button variant="outline">{cancelLabel ?? t('cancel')}</Button>
            </SheetClose>
            <Button
              data-guide="confirm-action.confirm"
              variant={variant}
              disabled={pending}
              onClick={confirm}
            >
              {confirmLabel}
            </Button>
          </SheetFooter>
        </SheetContent>
      </SheetRoot>
    )
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {children && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        {summary}
        <AlertDialogFooter className="border-t bg-muted/40 px-6 py-3">
          <AlertDialogCancel>{cancelLabel ?? t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            data-guide="confirm-action.confirm"
            variant={variant}
            disabled={pending}
            onClick={confirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
