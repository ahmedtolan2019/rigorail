import { useEffect, useState } from 'react'
import {
  Link,
  useCanGoBack,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ChevronLeft,
  ChevronRight,
  Languages,
  LayoutGrid,
  LogOut,
  Moon,
  Search,
  Sun,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { useSoftKeyboard } from '@/shared/hooks/use-soft-keyboard'
import { BrandMark } from '@/shared/brand/brand-mark'
import { cn } from '@/shared/lib/utils'
import { useScreenStore } from '@/shared/routing/screen'
import type { NavigationEntry } from '@/shared/routing/module'
import { useTheme } from '@/shared/theme/theme-context'
import { Avatar, AvatarFallback } from '@/shared/ui/avatar'
import { Button } from '@/shared/ui/button'
import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRoot,
  SheetTitle,
} from '@/shared/ui/sheet-surface'
import { appConfig } from './config'
import { DemoRoleSwitch } from './demo-role'
import {
  isActive,
  navigation,
  parentPath,
  useVisibleEntries,
} from './navigation'

// Phone shell (below `md`): a bottom tab bar with a "More" sheet and a stack
// header. Each phone screen maps to one future native screen: tab roots show a
// title, pushed screens a back chevron, a centered title and one action.

const MAX_TABS = 4

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

/** Business destinations become tabs (four at most); everything else is in More. */
export function PhoneTabBar({
  pathname,
  onSearch,
}: {
  pathname: string
  onSearch: () => void
}) {
  const { t } = useTranslation()
  const visible = useVisibleEntries(navigation)
  const [more, setMore] = useState(false)
  // Like a native app, the tab bar steps aside while the keyboard is up.
  const keyboard = useSoftKeyboard()
  useEffect(() => {
    // Bars that sit on --bottom-inset drop to the keyboard's edge meanwhile.
    const root = document.documentElement
    if (keyboard.open) root.dataset.keyboard = ''
    else delete root.dataset.keyboard
  }, [keyboard.open])
  const tabs = visible
    .filter((entry) => entry.section === 'main')
    .slice(0, MAX_TABS)
  const rest = visible.filter((entry) => !tabs.includes(entry))
  const moreActive = !tabs.some((entry) => isActive(entry, pathname))
  useEffect(() => setMore(false), [pathname])
  return (
    <nav
      aria-label={t('workspace')}
      data-slot="tab-bar"
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden',
        keyboard.open && 'hidden',
      )}
    >
      <ul className="mx-auto flex h-15 max-w-lg items-stretch px-1">
        {tabs.map((entry) => (
          <li key={entry.labelKey} className="flex min-w-0 flex-1">
            <TabLink entry={entry} active={isActive(entry, pathname)} />
          </li>
        ))}
        <li className="flex min-w-0 flex-1">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={more}
            onClick={() => setMore(true)}
            className={tabClass(moreActive)}
          >
            <TabIcon active={moreActive}>
              <LayoutGrid aria-hidden="true" className="size-5" />
            </TabIcon>
            <span className="max-w-full truncate">{t('more')}</span>
          </button>
        </li>
      </ul>
      <MoreSheet
        open={more}
        onOpenChange={setMore}
        entries={rest}
        pathname={pathname}
        onSearch={() => {
          setMore(false)
          onSearch()
        }}
      />
    </nav>
  )
}

const tabClass = (active: boolean) =>
  cn(
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[0.6875rem] font-medium text-muted-foreground outline-none transition-colors select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [-webkit-tap-highlight-color:transparent]',
    active && 'text-primary',
  )

function TabIcon({
  active,
  children,
}: {
  active: boolean
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'grid h-7 w-14 place-items-center rounded-full transition-colors',
        active && 'bg-primary/12',
      )}
    >
      {children}
    </span>
  )
}

function TabLink({
  entry,
  active,
}: {
  entry: NavigationEntry
  active: boolean
}) {
  const { t } = useTranslation()
  const Icon = entry.icon
  return (
    <Link
      {...entry.link}
      // Tabs are one tap away: load their code and data as soon as they render.
      preload="render"
      aria-current={active ? 'page' : undefined}
      className={tabClass(active)}
    >
      <TabIcon active={active}>
        <Icon aria-hidden="true" className="size-5" />
      </TabIcon>
      <span className="max-w-full truncate">{t(entry.labelKey)}</span>
    </Link>
  )
}

/** A settings-style list: the remaining destinations, account and preferences. */
function MoreSheet({
  open,
  onOpenChange,
  entries,
  pathname,
  onSearch,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: NavigationEntry[]
  pathname: string
  onSearch: () => void
}) {
  const { t, i18n } = useTranslation()
  const { session, signOut, demo } = useServices()
  const { resolvedTheme, setTheme } = useTheme()
  const [signingOut, setSigningOut] = useState(false)
  const workspace = session.workspace.name
  const other = i18n.language === 'ar' ? 'en' : 'ar'
  return (
    <SheetRoot open={open} onOpenChange={onOpenChange}>
      <SheetContent className="bg-muted dark:bg-background">
        <SheetHeader className="text-start">
          <SheetTitle className="text-lg">{t('more')}</SheetTitle>
          <SheetDescription className="sr-only">
            {appConfig.name}
          </SheetDescription>
        </SheetHeader>
        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto overscroll-contain px-4 pb-6">
          <Link
            to="/account"
            className="flex min-h-16 items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
          >
            <Avatar className="size-10 rounded-xl">
              <AvatarFallback className="rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                {initials(session.user.name)}
              </AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate font-medium">{session.user.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {session.user.email ?? workspace}
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground rtl:rotate-180"
            />
          </Link>
          {demo && (
            <div className="overflow-hidden rounded-2xl border bg-card">
              <DemoRoleSwitch variant="row" rowClassName={rowClass} />
            </div>
          )}
          {entries.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {entries.map((entry) => {
                const Icon = entry.icon
                const active = isActive(entry, pathname)
                return (
                  <li key={entry.labelKey}>
                    <Link
                      {...entry.link}
                      aria-current={active ? 'page' : undefined}
                      className={cn(rowClass, active && 'text-primary')}
                    >
                      <RowIcon>
                        <Icon aria-hidden="true" className="size-[1.125rem]" />
                      </RowIcon>
                      <span className="min-w-0 flex-1 truncate">
                        {t(entry.labelKey)}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 text-muted-foreground rtl:rotate-180"
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <ul
            aria-label={t('settings')}
            className="divide-y overflow-hidden rounded-2xl border bg-card"
          >
            <li>
              <button
                type="button"
                aria-haspopup="dialog"
                className={rowClass}
                onClick={onSearch}
              >
                <RowIcon>
                  <Search aria-hidden="true" className="size-[1.125rem]" />
                </RowIcon>
                <span className="flex-1">{t('searchPlaceholder')}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={rowClass}
                onClick={() => void i18n.changeLanguage(other)}
              >
                <RowIcon>
                  <Languages aria-hidden="true" className="size-[1.125rem]" />
                </RowIcon>
                <span className="flex-1">{t('language')}</span>
                <span lang={other} className="text-muted-foreground">
                  {other === 'ar' ? 'العربية' : 'English'}
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={rowClass}
                onClick={() =>
                  setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
                }
              >
                <RowIcon>
                  {resolvedTheme === 'dark' ? (
                    <Sun aria-hidden="true" className="size-[1.125rem]" />
                  ) : (
                    <Moon aria-hidden="true" className="size-[1.125rem]" />
                  )}
                </RowIcon>
                <span className="flex-1">
                  {t(
                    resolvedTheme === 'dark' ? 'switchToLight' : 'switchToDark',
                  )}
                </span>
              </button>
            </li>
          </ul>
          <ul className="overflow-hidden rounded-2xl border bg-card">
            <li>
              <button
                type="button"
                disabled={signingOut}
                className={cn(rowClass, 'text-destructive')}
                onClick={async () => {
                  setSigningOut(true)
                  try {
                    await signOut()
                  } catch {
                    toast.error(t('account:signOutFailed'))
                    setSigningOut(false)
                  }
                }}
              >
                <RowIcon tone="destructive">
                  <LogOut aria-hidden="true" className="size-[1.125rem]" />
                </RowIcon>
                <span className="flex-1">{t('account:signOut')}</span>
              </button>
            </li>
          </ul>
        </div>
      </SheetContent>
    </SheetRoot>
  )
}

const rowClass =
  'flex min-h-14 w-full items-center gap-3 px-3 py-2 text-start text-[0.9375rem] font-medium outline-none focus-visible:bg-accent active:bg-accent disabled:opacity-60'

function RowIcon({
  tone = 'default',
  children,
}: {
  tone?: 'default' | 'destructive'
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full',
        tone === 'destructive'
          ? 'bg-destructive/10 text-destructive'
          : 'bg-secondary text-primary',
      )}
    >
      {children}
    </span>
  )
}

/**
 * The phone app bar. Tab roots show the brand, then the page title once its own
 * heading scrolls away; pushed screens show Back, a centered title and the page's
 * one trailing action (`useScreen`).
 */
export function PhoneBar({
  pathname,
  root,
  fallbackTitle,
  start,
}: {
  pathname: string
  root: boolean
  /** Title when the page publishes none: its navigation section. */
  fallbackTitle?: string
  /** Replaces the brand on tab roots (the sidebar trigger in sheet mode). */
  start?: React.ReactNode
}) {
  const title = useScreenStore((state) => state.title) ?? fallbackTitle
  const action = useScreenStore((state) => state.action)
  const scrolled = useHeadingScrolledAway(pathname, root)
  if (root)
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {start ?? (
          <Link
            {...navigation[0]!.link}
            className={cn(
              'flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              scrolled && title && 'hidden',
            )}
          >
            <BrandMark className="size-7" />
            <span className="truncate font-semibold">{appConfig.name}</span>
          </Link>
        )}
        {scrolled && title && (
          <span
            aria-hidden="true"
            className="min-w-0 animate-in truncate text-base font-semibold duration-200 fade-in-0 slide-in-from-bottom-1"
          >
            {title}
          </span>
        )}
      </div>
    )
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[minmax(2.75rem,1fr)_auto_minmax(2.75rem,1fr)] items-center gap-1">
      <BackButton pathname={pathname} />
      <span
        aria-hidden="true"
        dir="auto"
        className="max-w-[60vw] truncate text-center text-base font-semibold"
      >
        {title}
      </span>
      <div className="flex justify-end">{action}</div>
    </div>
  )
}

function BackButton({ pathname }: { pathname: string }) {
  const { t } = useTranslation()
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  return (
    <Button
      variant="ghost"
      size="icon"
      data-guide="shell.back"
      className="-ms-2 size-10 justify-self-start text-primary"
      aria-label={t('back')}
      onClick={() => {
        // History first, like a native stack; a deep link goes one level up.
        if (canGoBack) router.history.back()
        else void navigate({ to: parentPath(pathname) })
      }}
    >
      <ChevronLeft className="size-6 rtl:rotate-180" />
    </Button>
  )
}

/** True once the page's h1 has scrolled under the app bar. */
function useHeadingScrolledAway(pathname: string, enabled: boolean) {
  const [away, setAway] = useState(false)
  useEffect(() => {
    setAway(false)
    if (!enabled) return
    let observer: IntersectionObserver | undefined
    // The page renders after the route resolves; look for its heading briefly.
    let tries = 0
    const timer = setInterval(() => {
      const heading = document.querySelector('#main-content h1')
      if (!heading && ++tries < 20) return
      clearInterval(timer)
      if (!heading) return
      observer = new IntersectionObserver(
        ([entry]) => setAway(entry ? !entry.isIntersecting : false),
        {
          rootMargin: `-${Math.round(
            document
              .querySelector('[data-slot=app-header]')
              ?.getBoundingClientRect().height ?? 56,
          )}px 0px 0px 0px`,
        },
      )
      observer.observe(heading)
    }, 100)
    return () => {
      clearInterval(timer)
      observer?.disconnect()
    }
  }, [pathname, enabled])
  return away
}
