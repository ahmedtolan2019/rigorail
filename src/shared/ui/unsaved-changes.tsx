import { useBlocker } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ConfirmAction } from './confirm-action'
import { isSheetOpen } from './sheet-surface'

/**
 * Asks before leaving a form with unsaved work: a confirmation (a bottom sheet on
 * phones) for in-app navigation, including the browser back button, and the
 * browser prompt when the tab closes or reloads. Pass `when` from the form's dirty
 * or saving state; navigate with `ignoreBlocker: true` after a successful save.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const { t } = useTranslation()
  const blocker = useBlocker({
    // Back with a sheet open closes the sheet first (sheet-surface.tsx).
    shouldBlockFn: ({ action }) =>
      when && !(action === 'BACK' && isSheetOpen()),
    enableBeforeUnload: () => when,
    withResolver: true,
  })
  return (
    <ConfirmAction
      open={blocker.status === 'blocked'}
      // A close after Discard is a no-op: the blocker has already proceeded.
      onOpenChange={(open) => {
        if (!open) blocker.reset?.()
      }}
      tone="destructive"
      title={t('unsavedTitle')}
      description={t('unsavedHint')}
      cancelLabel={t('keepEditing')}
      confirmLabel={t('discardChanges')}
      onConfirm={() => blocker.proceed?.()}
    />
  )
}
