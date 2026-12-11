import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ChevronUp, History, Plus, ScanBarcode, X } from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useCapability } from '@/shared/capabilities/hooks'
import { money } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { useShortcut } from '@/shared/shortcuts/registry'
import { AmountConfirm } from '@/shared/ui/amount-confirm'
import { Button } from '@/shared/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'
import { Illustration } from '@/shared/ui/illustration'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/shared/ui/input-group'
import { Kbd } from '@/shared/ui/kbd'
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalHeader,
  ModalTitle,
} from '@/shared/ui/modal'
import { PageHeader } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import { Skeleton } from '@/shared/ui/skeleton'
import { UnsavedChangesGuard } from '@/shared/ui/unsaved-changes'
import { CartPanel, type CartEntry } from '../cart'
import { ns } from '../messages'
import { PaymentModal, type Tender } from '../payment'
import { permissions } from '../permissions'
import { categoryIcons, categoryTints, useLabel } from '../display'
import { counterKeys, itemsOptions, recordSale } from '../queries'
import { SaleReceipt } from '../receipt'
import {
  canAddMore,
  cartTotals,
  emptyTender,
  needsCashConfirmation,
  withQuantity,
  type TenderDraft,
} from '../rules'
import {
  itemCategories,
  type CounterItem,
  type ItemCategory,
  type Sale,
} from '../schema'

export default function SalePage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Counter />
    </AccessBoundary>
  )
}

/** Where the sale stands: ringing up, taking payment, confirming cash, done. */
type Stage = 'cart' | 'paying' | 'confirming' | 'receipt'
const SEARCH_ID = 'ref-counter-search'

function Counter() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const client = useQueryClient()
  const label = useLabel()
  const scope = services.session.workspace.id
  const canSell =
    useCapability({ action: permissions.sell }).status === 'allowed'

  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState<ItemCategory | undefined>()
  // Typing waits a moment; a scanner's Enter runs at once (see `scan`).
  useEffect(() => {
    const timer = setTimeout(() => setQ(draft.trim()), 200)
    return () => clearTimeout(timer)
  }, [draft])
  const items = useQuery({
    ...itemsOptions(services.api, scope, { q, category }),
    placeholderData: keepPreviousData,
  })

  const [cart, setCart] = useState<CartEntry[]>([])
  const [stage, setStage] = useState<Stage>('cart')
  const [cartOpen, setCartOpen] = useState(false)
  const [tenderDraft, setTenderDraft] = useState<TenderDraft>(emptyTender)
  const [taken, setTaken] = useState<Tender>()
  const [sale, setSale] = useState<Sale>()
  const totals = cartTotals(cart)

  const add = (item: CounterItem) => {
    const name = label(item.name)
    const existing = cart.find((line) => line.itemId === item.id)
    if (!canAddMore(item.stock, existing?.quantity ?? 0)) {
      toast.error(t('notMore', { count: item.stock }))
      return
    }
    setCart((current) =>
      existing
        ? current.map((line) =>
            line.itemId === item.id
              ? {
                  ...line,
                  ...withQuantity(
                    { ...line, stock: item.stock },
                    line.quantity + 1,
                  ),
                }
              : line,
          )
        : [
            ...current,
            {
              item,
              itemId: item.id,
              unitMinor: item.priceMinor,
              quantity: 1,
              discountMinor: 0,
              stock: item.stock,
            },
          ],
    )
    toast.success(t('added', { name }), { id: 'ref-counter-added' })
  }
  const setQuantity = (itemId: string, quantity: number) =>
    setCart((current) =>
      current.map((line) =>
        line.itemId === itemId
          ? { ...line, ...withQuantity(line, quantity) }
          : line,
      ),
    )
  const setDiscount = (itemId: string, discountMinor: number) =>
    setCart((current) =>
      current.map((line) =>
        line.itemId === itemId ? { ...line, discountMinor } : line,
      ),
    )
  // Removing is instant with Undo, not a question: the line comes back in place.
  const remove = (itemId: string) => {
    const index = cart.findIndex((line) => line.itemId === itemId)
    const line = cart[index]
    if (!line) return
    setCart((current) => current.filter((entry) => entry.itemId !== itemId))
    toast(t('removed', { name: label(line.item.name) }), {
      action: {
        label: t('undo'),
        onClick: () =>
          setCart((current) =>
            current.some((entry) => entry.itemId === itemId)
              ? current
              : [...current.slice(0, index), line, ...current.slice(index)],
          ),
      },
    })
  }
  const clear = () => {
    setCart([])
    setCartOpen(false)
    toast(t('cleared'))
  }

  // Enter in the search adds the item whose code was scanned or typed.
  const scan = async () => {
    const code = draft.trim()
    if (!code) return
    const found = await client
      .fetchQuery(itemsOptions(services.api, scope, { q: code }))
      .catch(() => undefined)
    const item = found?.items.find((candidate) => candidate.code === code)
    if (item) {
      add(item)
      setDraft('')
      setQ('')
    } else if (/^\d{6,}$/.test(code)) toast.error(t('unknownCode', { code }))
  }
  const searchRef = useRef<HTMLInputElement>(null)
  useShortcut(
    { keys: '/', label: t('shortcutSearch'), group: t('counterTitle') },
    () => searchRef.current?.focus(),
  )
  useShortcut(
    { keys: 'f2', label: t('shortcutSearch'), group: t('counterTitle') },
    () => searchRef.current?.focus(),
  )

  const record = useMutation({
    mutationFn: (tender: Tender) =>
      recordSale(services.api, {
        lines: cart.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity,
          discountMinor: line.discountMinor,
        })),
        payments: tender.payments,
      }),
    onSuccess: (recorded) => {
      setSale(recorded)
      setCart([])
      setTenderDraft(emptyTender)
      setStage('receipt')
      toast.success(t('saleRecorded', { reference: recorded.reference }))
      void client.invalidateQueries({ queryKey: counterKeys.all(scope) })
    },
    onError: (error) => {
      // Back to the payment where the error is shown next to what to fix.
      setStage('paying')
      if (error instanceof ApiError && error.status === 409) {
        toast.error(t('outOfStock'))
        void client.invalidateQueries({ queryKey: counterKeys.all(scope) })
      }
      if (error instanceof ApiError && error.status === 403)
        void services.refreshSession()
    },
  })
  const take = (tender: Tender) => {
    setTaken(tender)
    if (needsCashConfirmation(tender.tenderedMinor)) setStage('confirming')
    else record.mutate(tender)
  }
  const pay = () => {
    setCartOpen(false)
    record.reset()
    setStage('paying')
  }
  const newSale = () => {
    setStage('cart')
    setSale(undefined)
    setTaken(undefined)
    searchRef.current?.focus()
  }

  const cartPanel = (
    <CartPanel
      cart={cart}
      onQuantity={setQuantity}
      onDiscount={setDiscount}
      onRemove={remove}
      onClear={clear}
      onPay={pay}
      canSell={canSell}
      className="h-full"
    />
  )
  const list = items.data?.items ?? []
  const exact = list.find((item) => item.code === q)
  const inCart = new Map(cart.map((line) => [line.itemId, line.quantity]))

  return (
    <>
      <UnsavedChangesGuard when={cart.length > 0 && stage !== 'receipt'} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <PageHeader
            title={t('counterTitle')}
            description={t('counterHint')}
            actions={
              <Button asChild variant="outline" className="max-md:hidden">
                <Link to="/ref/counter/sales" data-guide="ref-counter.history">
                  <History data-icon="inline-start" />
                  {t('history')}
                </Link>
              </Button>
            }
            screenAction={
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="-me-2 size-10 text-primary"
              >
                <Link to="/ref/counter/sales" aria-label={t('history')}>
                  <History className="size-5" />
                </Link>
              </Button>
            }
          />
          <form
            role="search"
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void scan()
            }}
          >
            <label htmlFor={SEARCH_ID} className="sr-only">
              {t('searchItems')}
            </label>
            <InputGroup
              data-guide="ref-counter.search"
              className="h-12 rounded-xl bg-card shadow-xs"
            >
              <InputGroupAddon>
                <ScanBarcode aria-hidden="true" className="size-5" />
              </InputGroupAddon>
              <InputGroupInput
                ref={searchRef}
                id={SEARCH_ID}
                type="search"
                autoComplete="off"
                enterKeyHint="go"
                placeholder={t('searchItems')}
                value={draft}
                className="text-base"
                onChange={(event) => setDraft(event.target.value)}
              />
              <InputGroupAddon align="inline-end">
                {draft ? (
                  <InputGroupButton
                    size="icon-sm"
                    aria-label={t('clearSearch')}
                    onClick={() => {
                      setDraft('')
                      setQ('')
                      searchRef.current?.focus()
                    }}
                  >
                    <X />
                  </InputGroupButton>
                ) : (
                  <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
                    <Kbd>/</Kbd>
                    <Kbd>F2</Kbd>
                  </span>
                )}
              </InputGroupAddon>
            </InputGroup>
            <ScrollFade
              role="group"
              aria-label={t('categories')}
              className="-mx-(--page-space) flex gap-2 overflow-x-auto px-(--page-space) pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
            >
              <CategoryChip
                pressed={!category}
                onClick={() => setCategory(undefined)}
              >
                {t('allCategories')}
              </CategoryChip>
              {itemCategories.map((value) => {
                const Icon = categoryIcons[value]
                return (
                  <CategoryChip
                    key={value}
                    pressed={category === value}
                    onClick={() =>
                      setCategory((current) =>
                        current === value ? undefined : value,
                      )
                    }
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {t(value)}
                  </CategoryChip>
                )
              })}
            </ScrollFade>
          </form>
          <section
            aria-labelledby="ref-counter-results"
            className="mt-4"
            aria-busy={items.isFetching}
          >
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="ref-counter-results" className="text-sm font-medium">
                {t('results')}
              </h2>
              {items.data && (
                <p
                  role="status"
                  className="text-xs text-muted-foreground tabular-nums"
                >
                  {items.data.total > list.length
                    ? t('resultsMore', {
                        shown: list.length,
                        count: items.data.total,
                      })
                    : t('resultsCount', { count: items.data.total })}
                </p>
              )}
            </div>
            {items.isPending ? (
              <TileGrid>
                {Array.from({ length: 12 }, (_, index) => (
                  <Skeleton key={index} className="h-36 rounded-xl" />
                ))}
              </TileGrid>
            ) : items.isError && !items.data ? (
              <Failure error={items.error} retry={() => void items.refetch()} />
            ) : list.length === 0 ? (
              <Empty className="border py-12">
                <EmptyHeader>
                  <EmptyMedia>
                    <Illustration name="no-results" />
                  </EmptyMedia>
                  <EmptyTitle>{t('noItems')}</EmptyTitle>
                  <EmptyDescription>{t('noItemsHint')}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDraft('')
                      setQ('')
                      setCategory(undefined)
                    }}
                  >
                    {t('clearSearch')}
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <TileGrid
                className={cn(
                  items.isPlaceholderData && 'opacity-60 transition-opacity',
                )}
              >
                {list.map((item) => (
                  <ItemTile
                    key={item.id}
                    item={item}
                    match={item === exact}
                    inCart={inCart.get(item.id) ?? 0}
                    onAdd={() => {
                      add(item)
                      if (item === exact) {
                        setDraft('')
                        setQ('')
                      }
                    }}
                  />
                ))}
              </TileGrid>
            )}
          </section>
          {services.mode === 'demo' && (
            <p className="mt-6 text-xs text-muted-foreground max-lg:mb-20">
              {t('demoNote')}
            </p>
          )}
        </div>
        {/* Wide screens: the sale stays beside the items while you scroll them. */}
        <aside
          aria-labelledby="ref-counter-cart"
          className="max-lg:hidden lg:sticky lg:top-20 lg:h-[calc(100dvh-7rem)] lg:self-start"
        >
          <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
            <div
              data-guide="ref-counter.cart"
              className="flex min-h-14 items-center justify-between gap-3 border-b px-5 py-3"
            >
              <h2 id="ref-counter-cart" className="text-base font-semibold">
                {t('currentSale')}
              </h2>
              <span className="text-sm text-muted-foreground tabular-nums">
                {t('units', { count: totals.units })}
              </span>
            </div>
            {cartPanel}
          </div>
        </aside>
      </div>
      {/* Phones: a summary bar over the tab bar opens the sale as a sheet. */}
      <div className="sticky bottom-(--bottom-inset) z-20 -mx-(--page-space) mt-4 border-t bg-background/95 px-(--page-space) py-2 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-guide="ref-counter.cart"
            aria-haspopup="dialog"
            className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => setCartOpen(true)}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary tabular-nums">
              {totals.units}
            </span>
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-xs text-muted-foreground">
                {t('currentSale')}
              </span>
              <span className="truncate font-semibold tabular-nums">
                <bdi>{money(totals.totalMinor)}</bdi>
              </span>
            </span>
            <ChevronUp
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <span className="sr-only">{t('viewSale')}</span>
          </button>
          <Button
            className="h-11 shrink-0 px-5"
            disabled={!cart.length || !canSell}
            onClick={pay}
          >
            {t('payShort')}
          </Button>
        </div>
      </div>
      <Modal open={cartOpen} onOpenChange={setCartOpen}>
        <ModalContent sectioned sheetClassName="max-h-[92dvh]">
          <ModalHeader>
            <ModalTitle>{t('currentSale')}</ModalTitle>
            <ModalDescription>
              {t('units', { count: totals.units })}
            </ModalDescription>
          </ModalHeader>
          {cartPanel}
        </ModalContent>
      </Modal>
      <PaymentModal
        open={stage === 'paying'}
        onOpenChange={(open) => !open && setStage('cart')}
        totalMinor={totals.totalMinor}
        draft={tenderDraft}
        onDraft={setTenderDraft}
        onTake={take}
        pending={record.isPending}
        error={record.error}
      />
      {taken && (
        <AmountConfirm
          open={stage === 'confirming' || (record.isPending && !!taken)}
          onOpenChange={(open) => !open && setStage('paying')}
          title={t('tookCash')}
          description={t('tookCashHint')}
          amount={taken.tenderedMinor}
          details={[
            [t('total'), <bdi key="total">{money(totals.totalMinor)}</bdi>],
            [
              t('changeDue'),
              <bdi key="change">{money(taken.changeMinor)}</bdi>,
            ],
            ...(taken.mode === 'split'
              ? [
                  [
                    t('cardPart'),
                    <bdi key="card">
                      {money(totals.totalMinor - taken.tenderedMinor)}
                    </bdi>,
                  ] as [string, ReactNode],
                ]
              : []),
          ]}
          acknowledge={t('counted', { amount: money(taken.tenderedMinor) })}
          confirmLabel={t('recordSale')}
          pending={record.isPending}
          onConfirm={() => record.mutate(taken)}
        />
      )}
      {sale && (
        <SaleReceipt
          sale={sale}
          open={stage === 'receipt'}
          onOpenChange={(open) => !open && newSale()}
          actions={
            <Button data-guide="ref-counter.new-sale" onClick={newSale}>
              <Plus data-icon="inline-start" />
              {t('newSale')}
            </Button>
          }
        />
      )}
    </>
  )
}

function CategoryChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={pressed}
      className={cn(
        'h-9 shrink-0 rounded-full px-3.5 max-md:h-11',
        pressed &&
          'border-primary bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary',
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

function TileGrid({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <ul
      className={cn(
        'grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4',
        className,
      )}
    >
      {children}
    </ul>
  )
}

/** A tappable product: name, code, price and shelf count; one tap adds one unit. */
function ItemTile({
  item,
  match,
  inCart,
  onAdd,
}: {
  item: CounterItem
  match: boolean
  inCart: number
  onAdd: () => void
}) {
  const { t } = useTranslation(ns)
  const label = useLabel()
  const Icon = categoryIcons[item.category]
  const soldOut = item.stock === 0
  const low = !soldOut && item.stock <= 3
  return (
    <li className={cn(match && 'col-span-full sm:col-span-2')}>
      <button
        type="button"
        disabled={soldOut}
        aria-describedby={match ? 'ref-counter-match' : undefined}
        className={cn(
          'group relative flex h-full min-h-36 w-full flex-col gap-2 rounded-xl border bg-card p-3 text-start shadow-xs transition-[border-color,box-shadow,transform] outline-none hover:border-primary/40 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:p-4',
          match && 'border-primary ring-2 ring-primary/20',
          inCart > 0 && !match && 'border-primary/50',
        )}
        onClick={onAdd}
      >
        <span className="flex items-start justify-between gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-lg',
              categoryTints[item.category],
            )}
          >
            <Icon className="size-4.5" />
          </span>
          {match && (
            <span
              id="ref-counter-match"
              data-guide="ref-counter.code-match"
              className="truncate rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
            >
              {t('codeMatch')}
            </span>
          )}
          {inCart > 0 && (
            <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">
              <span className="sr-only">{t('inCart', { count: inCart })}</span>
              <span aria-hidden="true">×{inCart}</span>
            </span>
          )}
        </span>
        {/* Guides sit on the name and the match badge; a click bubbles to the tile. */}
        <span
          data-guide="ref-counter.item"
          className="line-clamp-2 text-sm leading-snug font-medium"
        >
          {label(item.name)}
        </span>
        <span className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
          <span className="text-base font-semibold tracking-tight tabular-nums">
            <bdi>{money(item.priceMinor)}</bdi>
          </span>
          <span
            className={cn(
              'text-xs tabular-nums',
              soldOut
                ? 'font-medium text-destructive'
                : low
                  ? 'font-medium text-warning'
                  : 'text-muted-foreground',
            )}
          >
            {soldOut ? t('soldOut') : t('left', { count: item.stock })}
          </span>
        </span>
        <span
          dir="ltr"
          className="text-xs text-muted-foreground tabular-nums rtl:text-end"
        >
          {item.code}
        </span>
      </button>
    </li>
  )
}
