import * as React from 'react'
import { Slot } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'
import { Button } from './button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu'
import {
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from './sheet-surface'

/**
 * A menu of actions: a dropdown from `md` up and an action sheet on phones
 * (48px rows, Cancel at the bottom, swipe to dismiss). Same parts and props as the
 * dropdown menu, so modules use it instead of `dropdown-menu.tsx` (lint enforces
 * this). Put destructive items in their own group, last.
 *
 * `onSelect` receives a cancelable event: call `preventDefault()` to keep the menu
 * open (checkbox lists), exactly as with the dropdown.
 */
interface MenuContext {
  sheet: boolean
  close: () => void
}
const Context = React.createContext<MenuContext>({
  sheet: false,
  close: () => undefined,
})
const RadioContext = React.createContext<{
  value?: string
  onValueChange?: (value: string) => void
}>({})

function ActionMenu({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  modal,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Desktop only, as on the dropdown. */
  modal?: boolean
  children?: React.ReactNode
}) {
  const sheet = useIsMobile()
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolled
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setUncontrolled(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )
  const context = React.useMemo(
    () => ({ sheet, close: () => setOpen(false) }),
    [sheet, setOpen],
  )
  return (
    <Context.Provider value={context}>
      {sheet ? (
        <SheetRoot open={open} onOpenChange={setOpen}>
          {children}
        </SheetRoot>
      ) : (
        <DropdownMenu open={open} onOpenChange={setOpen} modal={modal}>
          {children}
        </DropdownMenu>
      )}
    </Context.Provider>
  )
}

function ActionMenuTrigger(
  props: React.ComponentProps<typeof DropdownMenuTrigger>,
) {
  const { sheet } = React.useContext(Context)
  return sheet ? (
    <SheetTrigger aria-haspopup="menu" {...props} />
  ) : (
    <DropdownMenuTrigger {...props} />
  )
}

/** Arrow keys, Home and End move between the sheet's items, as in a menu. */
function onMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
  if (!keys.includes(event.key)) return
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      '[role^=menuitem]:not([aria-disabled=true])',
    ),
  ]
  if (!items.length) return
  event.preventDefault()
  const index = items.indexOf(document.activeElement as HTMLElement)
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) %
          items.length
  items[next]?.focus()
}

function ActionMenuContent({
  title,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent> & {
  /** Heading of the phone action sheet; also names the menu. */
  title?: string
}) {
  const { sheet } = React.useContext(Context)
  const { t } = useTranslation()
  if (!sheet)
    return (
      <DropdownMenuContent className={className} {...props}>
        {children}
      </DropdownMenuContent>
    )
  const heading = title ?? t('actions')
  return (
    <SheetContent aria-describedby={undefined}>
      <SheetHeader className={cn('px-5 pb-1', !title && 'sr-only')}>
        <SheetTitle className="text-sm font-medium text-muted-foreground">
          {heading}
        </SheetTitle>
      </SheetHeader>
      <div
        role="menu"
        aria-label={heading}
        aria-orientation="vertical"
        onKeyDown={onMenuKeyDown}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-2"
      >
        {children}
      </div>
      <div className="border-t p-2">
        <SheetClose asChild>
          <Button variant="ghost" className="h-12 w-full text-[0.9375rem]">
            {t('cancel')}
          </Button>
        </SheetClose>
      </div>
    </SheetContent>
  )
}

const rowClass =
  "flex min-h-12 w-full shrink-0 items-center gap-3 rounded-lg px-3 text-start text-[0.9375rem] outline-none select-none focus-visible:bg-accent active:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[variant=destructive]:text-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5 [&_svg:not([class*='text-'])]:text-muted-foreground data-[variant=destructive]:[&_svg]:text-destructive!"

/** Runs `onSelect` like Radix does, then closes unless it was prevented. */
function useSelect(onSelect?: (event: Event) => void) {
  const { close } = React.useContext(Context)
  return () => {
    const event = new Event('select', { cancelable: true })
    onSelect?.(event)
    if (!event.defaultPrevented) close()
  }
}

function ActionMenuItem({
  asChild = false,
  variant = 'default',
  inset,
  disabled,
  onSelect,
  onClick,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuItem>) {
  const { sheet } = React.useContext(Context)
  const select = useSelect(onSelect)
  if (!sheet)
    return (
      <DropdownMenuItem
        asChild={asChild}
        variant={variant}
        inset={inset}
        disabled={disabled}
        onSelect={onSelect}
        onClick={onClick}
        className={className}
        {...props}
      />
    )
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      role="menuitem"
      data-variant={variant}
      aria-disabled={disabled || undefined}
      {...(asChild ? {} : { type: 'button' as const })}
      className={cn(rowClass, inset && 'ps-11', className)}
      onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
        if (disabled) return
        onClick?.(event as unknown as React.MouseEvent<HTMLDivElement>)
        if (!event.defaultPrevented) select()
      }}
      {...(props as React.ComponentProps<'button'>)}
    />
  )
}

function ActionMenuCheckboxItem({
  checked,
  onCheckedChange,
  onSelect,
  disabled,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuCheckboxItem>) {
  const { sheet } = React.useContext(Context)
  const select = useSelect(onSelect)
  if (!sheet)
    return (
      <DropdownMenuCheckboxItem
        checked={checked}
        onCheckedChange={onCheckedChange}
        onSelect={onSelect}
        disabled={disabled}
        className={className}
        {...props}
      >
        {children}
      </DropdownMenuCheckboxItem>
    )
  const on = checked === true
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={on}
      aria-disabled={disabled || undefined}
      className={cn(rowClass, className)}
      onClick={() => {
        if (disabled) return
        onCheckedChange?.(!on)
        select()
      }}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <Check
        aria-hidden="true"
        className={cn('text-primary', on ? 'opacity-100' : 'opacity-0')}
      />
    </button>
  )
}

function ActionMenuRadioGroup({
  value,
  onValueChange,
  ...props
}: React.ComponentProps<typeof DropdownMenuRadioGroup>) {
  const { sheet } = React.useContext(Context)
  if (!sheet)
    return (
      <DropdownMenuRadioGroup
        value={value}
        onValueChange={onValueChange}
        {...props}
      />
    )
  return (
    <RadioContext.Provider value={{ value, onValueChange }}>
      <div role="group" className="flex flex-col">
        {props.children}
      </div>
    </RadioContext.Provider>
  )
}

function ActionMenuRadioItem({
  value,
  disabled,
  onSelect,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuRadioItem>) {
  const { sheet } = React.useContext(Context)
  const group = React.useContext(RadioContext)
  const select = useSelect(onSelect)
  if (!sheet)
    return (
      <DropdownMenuRadioItem
        value={value}
        disabled={disabled}
        onSelect={onSelect}
        className={className}
        {...props}
      >
        {children}
      </DropdownMenuRadioItem>
    )
  const on = group.value === value
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={on}
      aria-disabled={disabled || undefined}
      className={cn(rowClass, className)}
      onClick={() => {
        if (disabled) return
        group.onValueChange?.(value)
        select()
      }}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <Check
        aria-hidden="true"
        className={cn('text-primary', on ? 'opacity-100' : 'opacity-0')}
      />
    </button>
  )
}

function ActionMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuLabel>) {
  const { sheet } = React.useContext(Context)
  if (!sheet)
    return <DropdownMenuLabel className={className} inset={inset} {...props} />
  return (
    <div
      className={cn(
        'px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}

function ActionMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
  const { sheet } = React.useContext(Context)
  if (!sheet) return <DropdownMenuSeparator className={className} {...props} />
  return (
    <div
      role="separator"
      className={cn('-mx-2 my-1.5 h-px shrink-0 bg-border', className)}
    />
  )
}

function ActionMenuGroup(
  props: React.ComponentProps<typeof DropdownMenuGroup>,
) {
  const { sheet } = React.useContext(Context)
  if (!sheet) return <DropdownMenuGroup {...props} />
  return <div role="group" className="flex flex-col" {...props} />
}

export {
  ActionMenu,
  ActionMenuCheckboxItem,
  ActionMenuContent,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuLabel,
  ActionMenuRadioGroup,
  ActionMenuRadioItem,
  ActionMenuSeparator,
  ActionMenuTrigger,
}
