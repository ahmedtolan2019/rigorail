import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronRight, UsersRound } from 'lucide-react'
import { useServices } from '@/shared/api/services'
import {
  ActionMenu,
  ActionMenuContent,
  ActionMenuLabel,
  ActionMenuRadioGroup,
  ActionMenuRadioItem,
  ActionMenuTrigger,
} from '@/shared/ui/action-menu'
import { Button } from '@/shared/ui/button'

/**
 * Demo builds only: whose eyes the app is seen through, and a switch to another
 * persona from the demo backend's list (`demoPersonas` in app/demo/transport.ts).
 * A chip in the desktop header; a row in the phone's More sheet.
 */
export function DemoRoleSwitch({
  variant = 'chip',
  rowClassName,
}: {
  variant?: 'chip' | 'row'
  /** Row styling from the More sheet, so the row matches its neighbours. */
  rowClassName?: string
}) {
  const { t, i18n } = useTranslation()
  const { demo } = useServices()
  if (!demo || !demo.personas.length) return null
  const text = (value: { en: string; ar: string }) =>
    i18n.language === 'ar' ? value.ar : value.en
  const current =
    demo.personas.find((persona) => persona.id === demo.persona) ??
    demo.personas[0]!
  return (
    <ActionMenu>
      <ActionMenuTrigger asChild>
        {variant === 'chip' ? (
          <Button
            variant="outline"
            size="sm"
            data-guide="shell.demo-role"
            className="size-8 gap-1.5 rounded-full border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary has-[>svg]:px-0 xl:w-auto xl:has-[>svg]:px-2.5"
          >
            <UsersRound aria-hidden="true" />
            <span className="sr-only">{t('demoRole')}</span>
            {/* Icon only until xl, where the header has room for the name. */}
            <span className="sr-only xl:not-sr-only">{text(current.name)}</span>
            <ChevronDown
              aria-hidden="true"
              className="hidden size-3.5 opacity-70 xl:block"
            />
          </Button>
        ) : (
          <button type="button" className={rowClassName}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-primary">
              <UsersRound aria-hidden="true" className="size-[1.125rem]" />
            </span>
            <span className="flex-1">{t('demoRole')}</span>
            <span className="text-muted-foreground">{text(current.name)}</span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground rtl:rotate-180"
            />
          </button>
        )}
      </ActionMenuTrigger>
      <ActionMenuContent
        align="end"
        sideOffset={8}
        className="w-72"
        title={t('demoRole')}
      >
        <ActionMenuLabel className="text-xs font-normal text-muted-foreground">
          {t('demoRoleHint')}
        </ActionMenuLabel>
        <ActionMenuRadioGroup
          value={current.id}
          onValueChange={(value) => {
            if (value !== current.id) demo.setPersona(value)
          }}
        >
          {demo.personas.map((persona) => (
            <ActionMenuRadioItem
              key={persona.id}
              value={persona.id}
              className="items-start py-2"
            >
              <span className="grid min-w-0 flex-1 gap-0.5 leading-tight">
                <span className="font-medium">{text(persona.name)}</span>
                <span className="text-xs text-muted-foreground">
                  {text(persona.hint)}
                </span>
              </span>
            </ActionMenuRadioItem>
          ))}
        </ActionMenuRadioGroup>
      </ActionMenuContent>
    </ActionMenu>
  )
}
