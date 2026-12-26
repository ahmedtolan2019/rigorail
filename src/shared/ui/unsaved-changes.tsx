import { useEffect, useRef, useState } from 'react'
import {
  useRouter,
  type BlockerFn,
  type HistoryLocation,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ConfirmAction } from './confirm-action'
import { isSheetOpen } from './sheet-surface'

type Action = Parameters<BlockerFn>[0]['action']
/** The navigation the user tried, replayed if they choose to discard. */
interface Leave {
  action: Action
  location: HistoryLocation
  /** History steps for GO (back two pages at once, a long press on back). */
  delta: number
}
const index = (location: HistoryLocation) =>
  (location.state as { __TSR_index?: number }).__TSR_index ?? 0

/**
 * Asks before leaving a form with unsaved work: a confirmation (a bottom sheet on
 * phones) for in-app navigation, including the browser back button, and the
 * browser prompt when the tab closes or reloads. Pass `when` from the form's dirty
 * or saving state; navigate with `ignoreBlocker: true` after a successful save.
 *
 * The navigation is refused at once (back puts the address back right away) and
 * replayed only on Discard, so pressing back again while the question is open
 * closes the question instead of leaving, as on a native app.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const { t } = useTranslation()
  const router = useRouter()
  const [leave, setLeave] = useState<Leave | null>(null)
  // The blocker is registered once; it reads the latest values from here.
  const latest = useRef({ when, leave })
  useEffect(() => {
    latest.current = { when, leave }
  })
  const ask = (next: Leave | null) => {
    latest.current.leave = next
    setLeave(next)
  }
  useEffect(
    () =>
      router.history.block({
        enableBeforeUnload: () => latest.current.when,
        blockerFn: ({ action, currentLocation, nextLocation }) => {
          if (!latest.current.when) return false
          // Back with a sheet open closes the sheet first (sheet-surface.tsx); on
          // phones the question itself is a sheet, so back dismisses it there.
          if (action === 'BACK' && isSheetOpen()) return false
          // Asked already: another back (or any navigation) keeps editing.
          if (latest.current.leave) ask(null)
          else
            ask({
              action,
              location: nextLocation,
              delta: index(nextLocation) - index(currentLocation),
            })
          return true
        },
      }),
    [router],
  )
  function discard() {
    if (!leave) return
    ask(null)
    const options = { ignoreBlocker: true }
    const { history } = router
    if (leave.action === 'BACK') history.back(options)
    else if (leave.action === 'FORWARD') history.forward(options)
    else if (leave.action === 'GO') history.go(leave.delta, options)
    else
      history[leave.action === 'REPLACE' ? 'replace' : 'push'](
        leave.location.href,
        leave.location.state,
        options,
      )
  }
  return (
    <ConfirmAction
      open={leave !== null}
      onOpenChange={(open) => {
        if (!open) ask(null)
      }}
      tone="destructive"
      title={t('unsavedTitle')}
      description={t('unsavedHint')}
      cancelLabel={t('keepEditing')}
      confirmLabel={t('discardChanges')}
      onConfirm={discard}
    />
  )
}
