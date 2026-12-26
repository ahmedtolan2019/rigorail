import { z } from 'zod'
import {
  itemCategories,
  itemSchema,
  returnInput,
  saleSchema,
  saleInput,
  saleSearch,
  type CounterItem,
  type ItemCategory,
  type Label,
  type Payment,
  type Sale,
  type SaleLine,
} from '@/modules/ref-counter/schema'
import { calendarDay } from '@/shared/lib/day'
import type { DemoDomainFactory } from '../kit/domain'
import { fail, forbidden, json, notFound, readBody } from '../kit/http'
import { pick, seededRandom } from '../kit/random'
import { persisted } from '../kit/storage'

// Demo backend of the counter reference (modules/ref-counter): a neighbourhood
// electronics and home goods store with a catalog of about 220 items and two
// weeks of sales. Deterministic: the same seed on every device. The rules here
// mirror the module's rules.ts, as a real server would enforce them again.

const DAY = 86_400_000
const MINUTE = 60_000
const MAX_DISCOUNT_SHARE = 0.2

/** A base product and its variants (colors by default). */
interface Base {
  en: string
  ar: string
  /** Price in whole currency units. */
  price: number
  variants?: (Label & { price?: number })[]
}
const colors: Label[] = [
  { en: 'Black', ar: 'أسود' },
  { en: 'White', ar: 'أبيض' },
  { en: 'Silver', ar: 'فضي' },
  { en: 'Blue', ar: 'أزرق' },
  { en: 'Grey', ar: 'رمادي' },
]
const sizes = (values: [string, number][], unit: Label) =>
  values.map(([size, price]) => ({
    en: `${size} ${unit.en}`,
    ar: `${size} ${unit.ar}`,
    price,
  }))
const inch = { en: 'in', ar: 'بوصة' }
const gb = { en: 'GB', ar: 'جيجابايت' }
const catalog: Record<ItemCategory, Base[]> = {
  audio: [
    {
      en: 'Smart TV',
      ar: 'تلفاز ذكي',
      price: 389,
      variants: sizes(
        [
          ['43', 389],
          ['50', 489],
          ['55', 649],
          ['65', 899],
        ],
        inch,
      ),
    },
    { en: 'Wireless earbuds', ar: 'سماعات أذن لاسلكية', price: 49 },
    { en: 'Bluetooth speaker', ar: 'مكبر صوت بلوتوث', price: 59 },
    { en: 'Over-ear headphones', ar: 'سماعات رأس', price: 89 },
    { en: 'Soundbar', ar: 'مكبر صوت للتلفاز', price: 249 },
    { en: 'Portable radio', ar: 'راديو محمول', price: 29 },
    { en: 'USB microphone', ar: 'ميكروفون USB', price: 69 },
  ],
  lighting: [
    { en: 'Desk lamp', ar: 'مصباح مكتب', price: 35 },
    { en: 'LED bulb 9 W', ar: 'لمبة LED 9 واط', price: 4.5 },
    { en: 'Smart bulb', ar: 'لمبة ذكية', price: 19 },
    { en: 'Floor lamp', ar: 'مصباح أرضي', price: 79 },
    { en: 'LED strip 5 m', ar: 'شريط إضاءة LED 5 م', price: 25 },
    { en: 'Rechargeable lantern', ar: 'فانوس قابل للشحن', price: 22 },
    { en: 'Night light', ar: 'ضوء ليلي', price: 9 },
  ],
  kitchen: [
    { en: 'Electric kettle', ar: 'غلاية كهربائية', price: 39 },
    { en: 'Blender', ar: 'خلاط', price: 65 },
    { en: 'Toaster', ar: 'محمصة خبز', price: 45 },
    { en: 'Coffee maker', ar: 'ماكينة قهوة', price: 120 },
    { en: 'Air fryer', ar: 'قلاية هوائية', price: 139 },
    { en: 'Hand mixer', ar: 'مضرب يدوي', price: 35 },
    { en: 'Rice cooker', ar: 'طباخ أرز', price: 55 },
    { en: 'Microwave 25 L', ar: 'ميكروويف 25 لتر', price: 149 },
  ],
  power: [
    { en: 'USB-C charger 30 W', ar: 'شاحن USB-C 30 واط', price: 25 },
    {
      en: 'Power bank 10,000 mAh',
      ar: 'بطارية متنقلة 10000 مللي أمبير',
      price: 35,
    },
    { en: 'Extension lead, 4 sockets', ar: 'مشترك كهرباء 4 مخارج', price: 15 },
    { en: 'HDMI cable 2 m', ar: 'كابل HDMI 2 م', price: 12 },
    { en: 'USB-C cable 1 m', ar: 'كابل USB-C 1 م', price: 9 },
    { en: 'Surge protector', ar: 'واقي من ارتفاع التيار', price: 29 },
    { en: 'AA batteries, 8 pack', ar: 'بطاريات AA عبوة 8', price: 8 },
  ],
  phone: [
    { en: 'Phone case', ar: 'جراب هاتف', price: 15 },
    { en: 'Screen protector', ar: 'واقي شاشة', price: 10 },
    { en: 'Car phone holder', ar: 'حامل هاتف للسيارة', price: 18 },
    { en: 'Wireless charging pad', ar: 'قاعدة شحن لاسلكي', price: 29 },
    { en: 'Selfie stick', ar: 'عصا سيلفي', price: 14 },
    { en: 'Smartwatch strap', ar: 'سوار ساعة ذكية', price: 19 },
  ],
  storage: [
    {
      en: 'USB flash drive',
      ar: 'ذاكرة فلاش USB',
      price: 9,
      variants: sizes(
        [
          ['32', 9],
          ['64', 12],
          ['128', 19],
          ['256', 32],
        ],
        gb,
      ),
    },
    {
      en: 'microSD card',
      ar: 'بطاقة ذاكرة microSD',
      price: 11,
      variants: sizes(
        [
          ['64', 11],
          ['128', 19],
          ['256', 34],
        ],
        gb,
      ),
    },
    {
      en: 'External SSD',
      ar: 'قرص SSD خارجي',
      price: 69,
      variants: sizes(
        [
          ['500', 69],
          ['1000', 99],
          ['2000', 169],
        ],
        gb,
      ),
    },
    {
      en: 'External hard drive 2 TB',
      ar: 'قرص صلب خارجي 2 تيرابايت',
      price: 79,
    },
    { en: 'Card reader', ar: 'قارئ بطاقات', price: 11 },
  ],
  'smart-home': [
    { en: 'Smart plug', ar: 'قابس ذكي', price: 19 },
    { en: 'Wi-Fi camera', ar: 'كاميرا واي فاي', price: 49 },
    { en: 'Video doorbell', ar: 'جرس باب بالفيديو', price: 99 },
    { en: 'Motion sensor', ar: 'حساس حركة', price: 24 },
    { en: 'Wi-Fi router', ar: 'راوتر واي فاي', price: 89 },
    { en: 'Mesh Wi-Fi kit', ar: 'نظام واي فاي شبكي', price: 229 },
    { en: 'Smart speaker', ar: 'مكبر صوت ذكي', price: 79 },
  ],
  'home-care': [
    { en: 'Vacuum cleaner', ar: 'مكنسة كهربائية', price: 159 },
    { en: 'Robot vacuum', ar: 'مكنسة روبوت', price: 299 },
    { en: 'Steam iron', ar: 'مكواة بخار', price: 39 },
    { en: 'Hair dryer', ar: 'مجفف شعر', price: 35 },
    { en: 'Stand fan 16 in', ar: 'مروحة عمودية 16 بوصة', price: 45 },
    { en: 'Air purifier', ar: 'منقي هواء', price: 179 },
    { en: 'Garment steamer', ar: 'مكواة ملابس عمودية', price: 59 },
  ],
}
const cashiers = [
  'Maya Chen',
  'يوسف صالح',
  'Ines Duarte',
  'هالة منصور',
  'Karim Haddad',
  'لينا فاروق',
]

/**
 * Item codes are stable and readable: `62` + category (1-8) + product (2 digits)
 * + variant (2 digits). The 55 in Smart TV is 62010002; an electric kettle in
 * black is 62030000.
 */
const codeOf = (category: number, base: number, variant: number) =>
  `62${String(category + 1).padStart(2, '0')}${String(base).padStart(2, '0')}${String(variant).padStart(2, '0')}`

function seedItems(): CounterItem[] {
  const next = seededRandom(20_418)
  const items: CounterItem[] = []
  itemCategories.forEach((category, categoryIndex) => {
    catalog[category].forEach((base, baseIndex) => {
      // Three to five colors for most products; sizes where they matter.
      const variants: (Label & { price?: number })[] =
        base.variants ?? colors.slice(0, 3 + ((baseIndex + categoryIndex) % 3))
      variants.forEach((variant, variantIndex) => {
        const price = variant.price ?? base.price * (1 + variantIndex * 0.04)
        const roll = next()
        items.push({
          id: `item-${categoryIndex}-${baseIndex}-${variantIndex}`,
          code: codeOf(categoryIndex, baseIndex, variantIndex),
          name: base.variants
            ? { en: `${base.en} ${variant.en}`, ar: `${base.ar} ${variant.ar}` }
            : {
                en: `${base.en}, ${variant.en.toLowerCase()}`,
                ar: `${base.ar}، ${variant.ar}`,
              },
          category,
          // Prices end in .99 or .50 like shelf labels, except round ones.
          priceMinor:
            price >= 100
              ? Math.round(price) * 100
              : Math.max(99, Math.round(price) * 100 - (roll < 0.5 ? 1 : 50)),
          // A few items are sold out or running low.
          stock:
            roll < 0.05
              ? 0
              : roll < 0.15
                ? 1 + Math.floor(next() * 3)
                : 6 + Math.floor(next() * 40),
        })
      })
    })
  })
  return items
}

const stateSchema = z.object({
  items: z.array(itemSchema),
  sales: z.array(saleSchema),
  nextSale: z.number().int(),
  nextReturn: z.number().int(),
})
type State = z.infer<typeof stateSchema>

const lineTotal = (
  line: Pick<SaleLine, 'quantity' | 'unitMinor' | 'discountMinor'>,
) => line.quantity * line.unitMinor - line.discountMinor
function statusOf(lines: SaleLine[]): Sale['status'] {
  const returned = lines.reduce((sum, line) => sum + line.returnedQuantity, 0)
  if (!returned) return 'completed'
  return lines.every((line) => line.returnedQuantity === line.quantity)
    ? 'returned'
    : 'partly-returned'
}
function refundFor(line: SaleLine, quantity: number) {
  const total = lineTotal(line)
  const after = line.returnedQuantity + quantity
  return (
    Math.round((total * after) / line.quantity) -
    Math.round((total * line.returnedQuantity) / line.quantity)
  )
}
function cashTender(amountMinor: number, next: () => number) {
  // Customers hand over round notes; a third pay exactly.
  const step = pick(next, [500, 1000, 2000, 5000])
  return next() < 0.33 ? amountMinor : Math.ceil(amountMinor / step) * step
}

function seedSales(items: CounterItem[], seededAt: number) {
  const next = seededRandom(31_105)
  const sales: Sale[] = []
  const COUNT = 236
  let nextReturn = 3_100
  // Opening hours 09:00-21:00 over the last 14 days; today's sales stop an
  // hour before the seed time, so "today" always has a morning of trade.
  const times = Array.from({ length: COUNT }, (_, index) => {
    if (index < 22)
      return (
        seededAt - (index + 1) * 23 * MINUTE - Math.floor(next() * 9) * MINUTE
      )
    const day = 1 + Math.floor(next() * 13)
    return seededAt - day * DAY - Math.floor(next() * 12 * 60) * MINUTE
  }).sort((a, b) => a - b)
  times.forEach((time, index) => {
    const count = 1 + Math.floor(next() * next() * 4)
    const chosen = new Set<CounterItem>()
    while (chosen.size < count) {
      const item = pick(next, items)
      // Big tickets are rarer than accessories.
      if (item.priceMinor > 30_000 && next() < 0.7) continue
      chosen.add(item)
    }
    const lines: SaleLine[] = [...chosen].map((item, position) => {
      const quantity = item.priceMinor < 2_000 ? 1 + Math.floor(next() * 3) : 1
      const gross = quantity * item.priceMinor
      const discountMinor =
        next() < 0.12
          ? Math.round((gross * pick(next, [0.05, 0.1])) / 100) * 100
          : 0
      return {
        id: `l${index}-${position}`,
        itemId: item.id,
        code: item.code,
        name: item.name,
        quantity,
        unitMinor: item.priceMinor,
        discountMinor: Math.min(
          discountMinor,
          Math.floor(gross * MAX_DISCOUNT_SHARE),
        ),
        returnedQuantity: 0,
      }
    })
    const subtotalMinor = lines.reduce(
      (sum, line) => sum + line.quantity * line.unitMinor,
      0,
    )
    const discountMinor = lines.reduce(
      (sum, line) => sum + line.discountMinor,
      0,
    )
    const totalMinor = subtotalMinor - discountMinor
    const roll = next()
    const payments: Payment[] =
      roll < 0.55
        ? [
            {
              method: 'cash',
              amountMinor: totalMinor,
              tenderedMinor: cashTender(totalMinor, next),
            },
          ]
        : roll < 0.9 || totalMinor < 4_000
          ? [{ method: 'card', amountMinor: totalMinor }]
          : (() => {
              const cash = Math.floor(totalMinor / 2 / 1000) * 1000 || 1000
              return [
                {
                  method: 'cash' as const,
                  amountMinor: cash,
                  tenderedMinor: cash,
                },
                { method: 'card' as const, amountMinor: totalMinor - cash },
              ]
            })()
    const createdAt = new Date(time).toISOString()
    const cashierName = pick(next, cashiers)
    const returns: Sale['returns'] = []
    // About one older sale in twelve had something brought back.
    if (index < COUNT - 22 && next() < 0.08) {
      const line = pick(next, lines)
      const amountMinor = refundFor(line, 1)
      line.returnedQuantity = 1
      returns.push({
        id: `r${index}`,
        reference: `RT-${nextReturn++}`,
        createdAt: new Date(
          time + (1 + Math.floor(next() * 3)) * DAY,
        ).toISOString(),
        cashierName: pick(next, cashiers),
        method:
          payments.some((payment) => payment.method === 'card') && next() < 0.5
            ? 'card'
            : 'cash',
        refundMinor: amountMinor,
        lines: [{ lineId: line.id, quantity: 1, amountMinor }],
      })
    }
    sales.push({
      id: `sale-${index + 1}`,
      reference: `SL-${20_000 + index + 1}`,
      createdAt,
      cashierName,
      lines,
      payments,
      returns,
      subtotalMinor,
      discountMinor,
      totalMinor,
      status: statusOf(lines),
      version: 1,
    })
  })
  return { sales, nextSale: 20_000 + COUNT + 1, nextReturn }
}

export function seedCounter(seededAt: number): State {
  const items = seedItems()
  return { items, ...seedSales(items, seededAt) }
}

const normalize = (text: string) => text.trim().toLocaleLowerCase()
const matchesText = (name: Label, code: string, query: string) =>
  !query ||
  code.startsWith(query) ||
  normalize(name.en).includes(query) ||
  normalize(name.ar).includes(query)

export const createCounter: DemoDomainFactory = ({
  storage,
  key,
  clock,
  notify,
}) => {
  const store = persisted<State>({
    storage,
    key: key('counter', 1),
    seed: () => seedCounter(clock.seededAt),
    schema: stateSchema,
  })
  let state = store.load()
  const save = (ids: string[]) => {
    store.save(state)
    notify({ topic: 'ref-counter', ids })
  }

  function listItems(url: URL) {
    const query = normalize(url.searchParams.get('q') ?? '')
    const category = url.searchParams.get('category')
    const limit = Math.min(Number(url.searchParams.get('limit')) || 48, 100)
    const found = state.items.filter(
      (item) =>
        (!category || item.category === category) &&
        matchesText(item.name, item.code, query),
    )
    // A scanned code is an exact match: it comes first.
    found.sort(
      (a, b) =>
        Number(b.code === query) - Number(a.code === query) ||
        Number(b.stock > 0) - Number(a.stock > 0) ||
        a.code.localeCompare(b.code),
    )
    return json({ items: found.slice(0, limit), total: found.length })
  }

  function listSales(url: URL) {
    const search = saleSearch.parse(Object.fromEntries(url.searchParams))
    const from = url.searchParams.get('from')
    const zone = url.searchParams.get('tz') || undefined
    const query = normalize(search.q)
    const inPeriod = state.sales.filter(
      (sale) => !from || calendarDay(sale.createdAt, zone) >= from,
    )
    const matching = inPeriod.filter((sale) => {
      const methods = new Set(sale.payments.map((payment) => payment.method))
      const paid = methods.size > 1 ? 'split' : [...methods][0]
      return (
        (search.method === 'all' || paid === search.method) &&
        (!query ||
          normalize(sale.reference).includes(query) ||
          normalize(sale.cashierName).includes(query) ||
          sale.lines.some((line) => matchesText(line.name, line.code, query)))
      )
    })
    matching.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const refunds = inPeriod.flatMap((sale) =>
      sale.returns.filter(
        (item) => !from || calendarDay(item.createdAt, zone) >= from,
      ),
    )
    return json({
      items: matching.slice(
        (search.page - 1) * search.size,
        search.page * search.size,
      ),
      total: matching.length,
      summary: {
        salesMinor: matching.reduce((sum, sale) => sum + sale.totalMinor, 0),
        receipts: matching.length,
        refundsMinor: refunds.reduce((sum, item) => sum + item.refundMinor, 0),
        returns: refunds.length,
      },
    })
  }

  async function recordSale(request: Request, cashierName: string) {
    const body = await readBody(request, saleInput)
    if ('error' in body) return body.error
    const lines: SaleLine[] = []
    for (const [position, input] of body.data.lines.entries()) {
      const item = state.items.find(
        (candidate) => candidate.id === input.itemId,
      )
      if (!item) return fail(422, 'unknown_item', 'An item is no longer sold.')
      const already = lines
        .filter((line) => line.itemId === item.id)
        .reduce((sum, line) => sum + line.quantity, 0)
      if (input.quantity + already > item.stock)
        return fail(
          409,
          'out_of_stock',
          `Only ${item.stock} left of ${item.code}.`,
          {
            [`lines.${position}.quantity`]: 'stock',
          },
        )
      const gross = input.quantity * item.priceMinor
      if (input.discountMinor > Math.floor(gross * MAX_DISCOUNT_SHARE))
        return fail(
          422,
          'discount_cap',
          'A discount is above the allowed share.',
          {
            [`lines.${position}.discountMinor`]: 'cap',
          },
        )
      lines.push({
        id: `l${state.nextSale}-${position}`,
        itemId: item.id,
        code: item.code,
        name: item.name,
        quantity: input.quantity,
        unitMinor: item.priceMinor,
        discountMinor: input.discountMinor,
        returnedQuantity: 0,
      })
    }
    const subtotalMinor = lines.reduce(
      (sum, line) => sum + line.quantity * line.unitMinor,
      0,
    )
    const discountMinor = lines.reduce(
      (sum, line) => sum + line.discountMinor,
      0,
    )
    const totalMinor = subtotalMinor - discountMinor
    const payments = body.data.payments
    const paid = payments.reduce((sum, payment) => sum + payment.amountMinor, 0)
    if (
      paid !== totalMinor ||
      payments.some(
        (payment) =>
          payment.method === 'cash' &&
          (payment.tenderedMinor ?? 0) < payment.amountMinor,
      )
    )
      return fail(422, 'payment', 'The payments do not cover the total.')
    for (const line of lines) {
      const item = state.items.find(
        (candidate) => candidate.id === line.itemId,
      )!
      item.stock -= line.quantity
    }
    const sale: Sale = {
      id: `sale-${state.nextSale}`,
      reference: `SL-${state.nextSale}`,
      createdAt: new Date(clock.now()).toISOString(),
      cashierName,
      lines,
      payments,
      returns: [],
      subtotalMinor,
      discountMinor,
      totalMinor,
      status: 'completed',
      version: 1,
    }
    state.nextSale++
    state.sales.push(sale)
    save([sale.id])
    return json(sale, 201)
  }

  async function recordReturn(
    request: Request,
    sale: Sale,
    cashierName: string,
  ) {
    const body = await readBody(request, returnInput)
    if ('error' in body) return body.error
    if (body.data.version !== sale.version)
      return fail(409, 'conflict', 'This sale changed since you opened it.')
    if (
      body.data.method === 'card' &&
      !sale.payments.some((payment) => payment.method === 'card')
    )
      return fail(
        422,
        'refund_method',
        'Card refunds go back to a card used on the sale.',
      )
    const lines: Sale['returns'][number]['lines'] = []
    for (const chosen of body.data.lines) {
      const line = sale.lines.find(
        (candidate) => candidate.id === chosen.lineId,
      )
      if (!line || chosen.quantity > line.quantity - line.returnedQuantity)
        return fail(422, 'exceeds', 'A line has fewer units left to return.')
      lines.push({
        lineId: line.id,
        quantity: chosen.quantity,
        amountMinor: refundFor(line, chosen.quantity),
      })
    }
    for (const chosen of lines) {
      const line = sale.lines.find(
        (candidate) => candidate.id === chosen.lineId,
      )!
      line.returnedQuantity += chosen.quantity
      const item = state.items.find((candidate) => candidate.id === line.itemId)
      if (item) item.stock += chosen.quantity
    }
    sale.returns.push({
      id: `r-${state.nextReturn}`,
      reference: `RT-${state.nextReturn}`,
      createdAt: new Date(clock.now()).toISOString(),
      cashierName,
      method: body.data.method,
      refundMinor: lines.reduce((sum, line) => sum + line.amountMinor, 0),
      lines,
    })
    state.nextReturn++
    sale.status = statusOf(sale.lines)
    sale.version++
    save([sale.id])
    return json(sale)
  }

  return {
    grants: {
      editor: ['ref-counter.read', 'ref-counter.sell', 'ref-counter.refund'],
      viewer: ['ref-counter.read'],
    },
    reset() {
      state = store.reset()
    },
    async handle(request, url, actor, allowed) {
      const path = url.pathname
      if (!path.startsWith('/counter/')) return undefined
      if (!allowed('ref-counter.read')) return forbidden()
      if (path === '/counter/items' && request.method === 'GET')
        return listItems(url)
      if (path === '/counter/sales' && request.method === 'GET')
        return listSales(url)
      if (path === '/counter/sales' && request.method === 'POST') {
        if (!allowed('ref-counter.sell')) return forbidden()
        return recordSale(request, actor.user.name)
      }
      const match = /^\/counter\/sales\/([^/]+)(\/returns)?$/.exec(path)
      const sale =
        match &&
        state.sales.find((item) => item.id === decodeURIComponent(match[1]!))
      if (match && !sale) return notFound()
      if (sale && !match![2] && request.method === 'GET') return json(sale)
      if (sale && match![2] && request.method === 'POST') {
        if (!allowed('ref-counter.refund')) return forbidden()
        return recordReturn(request, sale, actor.user.name)
      }
      return undefined
    },
  }
}
