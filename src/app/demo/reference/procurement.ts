import {
  choiceBody,
  decisionBody,
  listFilter,
  listSearch,
  receiptBody,
  requisitionBody,
  versionBody,
  type Approval,
  type ApprovalLevel,
  type Bilingual,
  type CatalogItem,
  type Department,
  type HistoryEvent,
  type Line,
  type Queue,
  type Quote,
  type Requisition,
  type Site,
  type Status,
  type Unit,
} from '@/modules/ref-procurement/schema'
// The contract the handlers answer with; the node test validates responses with it
// (tests may not read module internals directly).
export { listSchema, requisitionSchema } from '@/modules/ref-procurement/schema'
export type { Requisition } from '@/modules/ref-procurement/schema'
import { addDays, calendarDay } from '@/shared/lib/day'
import type { DemoDomainFactory } from '../kit/domain'
import { fail, forbidden, json, notFound, readBody } from '../kit/http'
import { pick, seedFrom, seededRandom } from '../kit/random'
import { persisted } from '../kit/storage'

// Demo backend of the purchasing reference (src/modules/ref-procurement): a hotel
// and cafe group buying linen, kitchen ware, cleaning and guest supplies. It owns
// the workflow rules the API would enforce (approval levels, quote choice, goods
// receipts); the module's rules.ts mirrors them for the screens.

const DAY = 86_400_000
const HOUR = 3_600_000
/** Server rule, mirrored by rules.ts: finance approves above 2,500.00. */
const FINANCE_ABOVE_MINOR = 250_000
/** Server rule, mirrored by rules.ts: a non-cheapest choice needs a reason. */
const REASON_MIN = 10
const SEED_COUNT = 220

const item = (
  code: string,
  en: string,
  ar: string,
  unit: Unit,
  typicalMinor: number,
): CatalogItem => ({ code, name: { en, ar }, unit, typicalMinor })

/** The group's purchasing catalog: what requesters pick lines from. */
export const catalog: readonly CatalogItem[] = [
  item(
    'LIN-101',
    'King bed sheet, white',
    'ملاءة سرير كينج بيضاء',
    'piece',
    2450,
  ),
  item('LIN-102', 'Pillowcase, sateen', 'كيس وسادة ساتان', 'piece', 650),
  item('LIN-104', 'Bath towel, 600 gsm', 'منشفة حمام 600 غرام', 'piece', 1850),
  item('LIN-105', 'Hand towel', 'منشفة يد', 'piece', 720),
  item('LIN-108', 'Bathrobe, waffle', 'رداء حمام وافل', 'piece', 3900),
  item(
    'LIN-110',
    'Duvet insert, all season',
    'لحاف داخلي لكل المواسم',
    'piece',
    8400,
  ),
  item(
    'LIN-112',
    'Table cloth, round 180 cm',
    'مفرش طاولة دائري 180 سم',
    'piece',
    2900,
  ),
  item(
    'LIN-115',
    'Napkins, linen (pack of 12)',
    'مناديل قماش (12 قطعة)',
    'pack',
    3600,
  ),
  item('KIT-201', 'Chef knife, 21 cm', 'سكين طاهٍ 21 سم', 'piece', 6400),
  item(
    'KIT-203',
    'Cutting board set, colour coded',
    'طقم ألواح تقطيع ملونة',
    'set',
    8800,
  ),
  item('KIT-205', 'Stockpot, 40 litre', 'قدر طبخ 40 لترًا', 'piece', 18_500),
  item('KIT-207', 'Gastronorm pan 1/1', 'صينية جاسترونورم 1/1', 'piece', 2700),
  item('KIT-210', 'Commercial blender', 'خلاط تجاري', 'piece', 52_000),
  item(
    'KIT-212',
    'Espresso machine group gasket',
    'جوان رأس ماكينة الإسبريسو',
    'piece',
    1450,
  ),
  item(
    'KIT-214',
    'Milk jug, stainless 600 ml',
    'إبريق حليب ستانلس 600 مل',
    'piece',
    1550,
  ),
  item('KIT-218', 'Induction hob, single', 'موقد حثي مفرد', 'piece', 32_000),
  item(
    'FNB-301',
    'Dinner plate, porcelain 27 cm',
    'طبق عشاء بورسلين 27 سم',
    'box',
    9600,
  ),
  item('FNB-303', 'Coffee cup and saucer', 'فنجان قهوة مع صحن', 'box', 7200),
  item('FNB-305', 'Wine glass, 350 ml', 'كأس 350 مل', 'box', 6800),
  item(
    'FNB-307',
    'Cutlery set, 24 pieces',
    'طقم أدوات مائدة 24 قطعة',
    'set',
    5400,
  ),
  item('FNB-309', 'Room service tray', 'صينية خدمة الغرف', 'piece', 2300),
  item(
    'FNB-311',
    'Takeaway cups, 12 oz',
    'أكواب سفري 12 أونصة',
    'carton',
    4600,
  ),
  item('CLN-401', 'Glass cleaner, 5 litre', 'منظف زجاج 5 لترات', 'piece', 1900),
  item(
    'CLN-402',
    'Floor detergent, 20 litre',
    'منظف أرضيات 20 لترًا',
    'piece',
    6200,
  ),
  item(
    'CLN-404',
    'Microfibre cloths (pack of 50)',
    'فوط مايكروفايبر (50 قطعة)',
    'pack',
    3400,
  ),
  item('CLN-406', 'Dishwasher detergent', 'منظف غسالة الصحون', 'litre', 480),
  item('CLN-408', 'Disinfectant spray', 'بخاخ مطهر', 'carton', 5600),
  item('CLN-410', 'Laundry powder, 25 kg', 'مسحوق غسيل 25 كغ', 'piece', 7400),
  item('CLN-412', 'Fabric softener', 'منعم أقمشة', 'litre', 390),
  item('CLN-415', 'Mop heads, industrial', 'رؤوس ممسحة صناعية', 'pack', 2600),
  item(
    'AMN-501',
    'Shampoo, 30 ml bottles',
    'شامبو عبوات 30 مل',
    'carton',
    8900,
  ),
  item(
    'AMN-502',
    'Shower gel, 30 ml bottles',
    'جل استحمام عبوات 30 مل',
    'carton',
    8900,
  ),
  item('AMN-504', 'Guest slippers', 'خف للضيوف', 'pack', 4200),
  item('AMN-506', 'Dental kit', 'طقم أسنان', 'carton', 6100),
  item('AMN-508', 'Welcome dates box', 'علبة تمر ترحيبية', 'box', 1250),
  item('AMN-510', 'Bottled water, 330 ml', 'مياه معبأة 330 مل', 'carton', 950),
  item('PAP-601', 'Toilet tissue, 2 ply', 'ورق تواليت طبقتان', 'carton', 3800),
  item('PAP-603', 'Facial tissue boxes', 'علب مناديل وجه', 'carton', 2900),
  item('PAP-605', 'Kitchen roll', 'لفائف مطبخ', 'roll', 210),
  item('PAP-607', 'Receipt paper, 80 mm', 'ورق إيصالات 80 مم', 'box', 2100),
  item(
    'MNT-701',
    'LED bulb, E27 warm white',
    'لمبة LED E27 دافئة',
    'box',
    3200,
  ),
  item('MNT-703', 'Air conditioner filter', 'فلتر مكيف هواء', 'piece', 1100),
  item(
    'MNT-705',
    'Door closer, hydraulic',
    'مغلق باب هيدروليكي',
    'piece',
    4700,
  ),
  item('MNT-707', 'Silicone sealant', 'سيليكون عازل', 'carton', 2800),
  item('MNT-709', 'Shower head, rain', 'رأس دش مطري', 'piece', 3600),
  item(
    'MNT-711',
    'Key cards, blank (box of 200)',
    'بطاقات مفاتيح فارغة (200)',
    'box',
    9800,
  ),
  item(
    'MNT-713',
    'Paint, white matt 18 litre',
    'دهان أبيض مطفي 18 لترًا',
    'piece',
    8600,
  ),
  item('MNT-715', 'Extension cable, 5 m', 'سلك تمديد 5 أمتار', 'piece', 1350),
]
const byCode = new Map(catalog.map((entry) => [entry.code, entry]))
/** Catalog prefixes each department usually buys from. */
const shelves: Record<Department, string[]> = {
  housekeeping: ['LIN', 'AMN', 'PAP', 'CLN'],
  kitchen: ['KIT', 'CLN', 'FNB'],
  'front-office': ['FNB', 'PAP', 'MNT', 'AMN'],
  maintenance: ['MNT', 'CLN'],
  laundry: ['LIN', 'CLN'],
}

const requesters = [
  { id: 'sam', name: 'Sam Taylor' },
  { id: 'nadia', name: 'Nadia Saleh' },
  { id: 'yousef', name: 'يوسف الحربي' },
  { id: 'ines', name: 'Ines Duarte' },
  { id: 'karim', name: 'Karim Mansour' },
  { id: 'layla', name: 'ليلى عبد الله' },
  { id: 'tom', name: 'Tom Becker' },
  { id: 'hana', name: 'Hana Silva' },
  { id: 'sara', name: 'سارة القحطاني' },
  { id: 'diego', name: 'Diego Price' },
  { id: 'mona', name: 'Mona Chen' },
  { id: 'khaled', name: 'خالد العتيبي' },
  { id: 'ravi', name: 'Ravi Nair' },
  { id: 'elena', name: 'Elena Morgan' },
  { id: 'omar-h', name: 'عمر حداد' },
  { id: 'aisha', name: 'Aisha Karim' },
]
const approvers: Record<ApprovalLevel, string[]> = {
  department: ['Omar Haddad', 'ريم الشمري', 'Lucas Becker', 'Priya Nair'],
  finance: ['Lina Farouk', 'فيصل الدوسري'],
}
const buyers = ['Chen Wei', 'نورة السبيعي', 'Alex Morgan']
const suppliers = [
  'Gulf Linen Trading',
  'مؤسسة النخبة للتجهيزات الفندقية',
  'Coastal Kitchen Supply',
  'Bright Clean Co.',
  'شركة الأفق للمستلزمات',
  'Harbour Hospitality Goods',
  'مصنع الواحة للمنظفات',
  'Metro Catering Equipment',
  'Blue Palm Textiles',
  'شركة الريان للتوريدات',
  'Prime Paper & Pack',
  'Desert Rose Amenities',
  'مؤسسة الجود للأدوات',
  'Atlas Maintenance Supply',
]
const quoteNotes: Bilingual[] = [
  { en: 'Free delivery to all sites', ar: 'توصيل مجاني لكل المواقع' },
  { en: 'Price held for bulk reorders', ar: 'السعر ثابت لإعادة الطلب بالجملة' },
  { en: 'Partial deliveries possible', ar: 'التسليم على دفعات ممكن' },
  { en: 'Includes installation', ar: 'يشمل التركيب' },
]
const titles: Record<Department, { en: string[]; ar: string[] }> = {
  housekeeping: {
    en: [
      'Guest room linen restock',
      'Amenities for the spring season',
      'Housekeeping trolley refill',
      'Suite upgrade linen',
    ],
    ar: [
      'إعادة تعبئة بياضات الغرف',
      'مستلزمات الضيوف لموسم الربيع',
      'تعبئة عربات التدبير المنزلي',
      'بياضات ترقية الأجنحة',
    ],
  },
  kitchen: {
    en: [
      'Kitchen tools replacement',
      'Banquet service ware',
      'Pastry section equipment',
      'Weekly kitchen cleaning stock',
    ],
    ar: [
      'استبدال أدوات المطبخ',
      'أدوات خدمة الولائم',
      'معدات قسم الحلويات',
      'مخزون تنظيف المطبخ الأسبوعي',
    ],
  },
  'front-office': {
    en: [
      'Lobby coffee corner supplies',
      'Front desk consumables',
      'Welcome amenities for VIP arrivals',
      'Key card stock',
    ],
    ar: [
      'مستلزمات ركن القهوة في الردهة',
      'مستهلكات مكتب الاستقبال',
      'هدايا ترحيب لكبار الضيوف',
      'مخزون بطاقات المفاتيح',
    ],
  },
  maintenance: {
    en: [
      'Lighting replacement, east wing',
      'Air conditioning filters',
      'Bathroom fittings refresh',
      'Corridor repainting',
    ],
    ar: [
      'استبدال الإنارة في الجناح الشرقي',
      'فلاتر التكييف',
      'تجديد تجهيزات الحمامات',
      'إعادة دهان الممرات',
    ],
  },
  laundry: {
    en: [
      'Laundry chemicals for the quarter',
      'Towel replacement after audit',
      'Uniform linen stock',
      'Laundry consumables',
    ],
    ar: [
      'مواد الغسيل للربع القادم',
      'استبدال المناشف بعد التدقيق',
      'مخزون أقمشة الزي',
      'مستهلكات المغسلة',
    ],
  },
}
const reasons = {
  en: [
    'Stock below par level after the busy weekend.',
    'Replacing worn items found in the quarterly audit.',
    'Needed before the conference group arrives.',
    'Seasonal menu change needs new equipment.',
  ],
  ar: [
    'المخزون أقل من الحد بعد عطلة نهاية الأسبوع المزدحمة.',
    'استبدال قطع تالفة ظهرت في تدقيق الربع.',
    'مطلوب قبل وصول مجموعة المؤتمر.',
    'تغيير قائمة الموسم يحتاج معدات جديدة.',
  ],
}
const fastReasons = [
  'Needed before the conference group arrives this week.',
  'المورد الأسرع يسلّم قبل موعد الافتتاح.',
  'Cheapest supplier cannot deliver before the weekend.',
]

/** An Arabic-script name writes in Arabic; others in English. */
const arabic = (text: string) => /[؀-ۿ]/.test(text)

interface Data {
  /** Next number of each reference series. */
  counters: { pr: number; po: number; gr: number; id: number }
  records: Requisition[]
}

/**
 * Three supplier quotes for a requisition, stable for its reference. The cheapest
 * supplier is never the fastest, so choosing involves a real trade-off.
 */
function makeQuotes(
  key: string,
  lines: readonly Line[],
  today: string,
): Quote[] {
  const next = seededRandom(seedFrom(`quotes:${key}`))
  const names = [...suppliers].sort(() => next() - 0.5).slice(0, 3)
  // Price levels and lead times run opposite: the cheapest waits longest.
  const levels = [
    0.86 + next() * 0.04,
    0.95 + next() * 0.04,
    1.06 + next() * 0.08,
  ]
  const leads = [
    9 + Math.floor(next() * 6),
    5 + Math.floor(next() * 3),
    1 + Math.floor(next() * 3),
  ]
  return names.map((supplier, index) => ({
    id: `${key}-q${index + 1}`,
    supplier,
    leadDays: leads[index]!,
    prices: Object.fromEntries(
      lines.map((line) => [
        line.id,
        Math.max(
          50,
          Math.round(
            (line.estimateMinor * levels[index]! * (0.97 + next() * 0.06)) / 5,
          ) * 5,
        ),
      ]),
    ),
    validUntil: addDays(today, 21 + index * 7),
    note: next() < 0.6 ? pick(next, quoteNotes) : undefined,
  }))
}

const quoteTotal = (quote: Quote, lines: readonly Line[]) =>
  lines.reduce(
    (sum, line) => sum + (quote.prices[line.id] ?? 0) * line.quantity,
    0,
  )
const estimateTotal = (lines: readonly Line[]) =>
  lines.reduce((sum, line) => sum + line.quantity * line.estimateMinor, 0)
const levelsFor = (total: number): ApprovalLevel[] =>
  total > FINANCE_ABOVE_MINOR ? ['department', 'finance'] : ['department']
const cheapestOf = (quotes: readonly Quote[], lines: readonly Line[]) =>
  [...quotes].sort(
    (a, b) =>
      quoteTotal(a, lines) - quoteTotal(b, lines) || a.leadDays - b.leadDays,
  )[0]

/** 220 requisitions in every state, with history, quotes, orders and receipts. */
export function seedProcurement(seededAt: number): Data {
  const next = seededRandom(seedFrom('ref-procurement'))
  const iso = (time: number) => new Date(time).toISOString()
  // Newest first: low indexes are recent and still moving through the workflow.
  const plan: Status[] = Array.from({ length: SEED_COUNT }, (_, index) => {
    if (index < 6)
      return (
        [
          'draft',
          'approval',
          'approval',
          'quoting',
          'ordered',
          'partial',
        ] as const
      )[index]!
    const roll = next()
    const age = index / SEED_COUNT
    if (age < 0.25)
      return roll < 0.18
        ? 'draft'
        : roll < 0.5
          ? 'approval'
          : roll < 0.75
            ? 'quoting'
            : 'ordered'
    if (age < 0.5)
      return roll < 0.05
        ? 'draft'
        : roll < 0.2
          ? 'approval'
          : roll < 0.35
            ? 'quoting'
            : roll < 0.6
              ? 'ordered'
              : roll < 0.8
                ? 'partial'
                : roll < 0.9
                  ? 'received'
                  : 'rejected'
    return roll < 0.08 ? 'partial' : roll < 0.88 ? 'received' : 'rejected'
  })
  const records = plan.map((status, index): Requisition => {
    const id = `pr${SEED_COUNT - index}`
    const reference = `PR-${24_000 + SEED_COUNT - index}`
    const requester = index % 7 === 0 ? requesters[0]! : pick(next, requesters)
    const site = pick(next, [
      'harbour-hotel',
      'old-town-hotel',
      'garden-cafe',
      'airport-lounge',
      'central-kitchen',
    ] as Site[])
    const department = pick(next, Object.keys(titles) as Department[])
    const language = arabic(requester.name) ? 'ar' : 'en'
    const created =
      seededAt -
      Math.floor(index * 0.55 * DAY) -
      Math.floor(next() * 20 * HOUR) -
      2 * HOUR
    const shelf = shelves[department]
    const choices = catalog.filter((entry) =>
      shelf.includes(entry.code.slice(0, 3)),
    )
    const count = 1 + Math.floor(next() * 4)
    const picked = [...choices].sort(() => next() - 0.5).slice(0, count)
    const lines: Line[] = picked.map((entry, line) => {
      const quantity =
        entry.typicalMinor > 20_000
          ? 1 + Math.floor(next() * 3)
          : entry.typicalMinor > 5000
            ? 2 + Math.floor(next() * 10)
            : 6 + Math.floor(next() * 60)
      return {
        id: `${id}-l${line + 1}`,
        code: entry.code,
        name: entry.name,
        unit: entry.unit,
        quantity,
        estimateMinor:
          Math.round((entry.typicalMinor * (0.95 + next() * 0.15)) / 5) * 5,
        received: 0,
      }
    })
    const total = estimateTotal(lines)
    const createdDay = calendarDay(created, 'UTC')
    const events: HistoryEvent[] = []
    let time = created
    const event = (
      type: HistoryEvent['type'],
      actor: string,
      extra: Partial<HistoryEvent> = {},
    ) => {
      time += Math.floor((2 + next() * 30) * HOUR)
      time = Math.min(time, seededAt - 10 * 60_000)
      events.unshift({
        id: `${id}-e${events.length + 1}`,
        type,
        actor,
        at: iso(time),
        ...extra,
      })
    }
    events.push({
      id: `${id}-e0`,
      type: 'created',
      actor: requester.name,
      at: iso(created),
    })
    const order: Status[] = [
      'draft',
      'approval',
      'quoting',
      'ordered',
      'partial',
      'received',
    ]
    const reached = status === 'rejected' ? 1 : order.indexOf(status)
    const levels = levelsFor(total)
    const approvals: Approval[] = levels.map((level) => ({
      level,
      state: 'waiting',
    }))
    let quotes: Quote[] = []
    let choice: Requisition['choice']
    let orderInfo: Requisition['order']
    const receipts: Requisition['receipts'] = []
    if (reached >= 1) {
      event('submitted', requester.name)
      const decided =
        status === 'approval'
          ? Math.floor(next() * levels.length)
          : levels.length
      for (let step = 0; step < levels.length; step++) {
        const level = levels[step]!
        if (status === 'rejected' && step === levels.length - 1) {
          const by = pick(next, approvers[level])
          event('rejected', by, {
            subject: level,
            note: arabic(by)
              ? 'الميزانية مستنفدة لهذا الشهر.'
              : 'Budget for this month is used up; resubmit next month.',
          })
          approvals[step] = {
            level,
            state: 'rejected',
            by,
            at: events[0]!.at,
            note: events[0]!.note,
          }
          break
        }
        if (step < decided) {
          const by = pick(next, approvers[level])
          event('approved', by, { subject: level })
          approvals[step] = { level, state: 'approved', by, at: events[0]!.at }
        } else {
          approvals[step] = {
            level,
            state: step === decided ? 'pending' : 'waiting',
          }
        }
      }
    }
    if (reached >= 2) {
      quotes = makeQuotes(id, lines, calendarDay(time, 'UTC'))
      event('quotes', pick(next, buyers), { note: '3' })
      const cheapest = cheapestOf(quotes, lines)!
      if (reached >= 3 || next() < 0.3) {
        const fast = next() < 0.25
        const chosen = fast
          ? [...quotes].sort((a, b) => a.leadDays - b.leadDays)[0]!
          : cheapest
        choice = {
          quoteId: chosen.id,
          reason:
            chosen.id === cheapest.id ? undefined : pick(next, fastReasons),
        }
        event('chosen', pick(next, buyers), {
          subject: chosen.supplier,
          note: choice.reason,
        })
      }
    }
    if (reached >= 3 && choice) {
      const chosen = quotes.find((quote) => quote.id === choice.quoteId)!
      event('ordered', pick(next, buyers))
      orderInfo = {
        reference: `PO-${31_000 + SEED_COUNT - index}`,
        supplier: chosen.supplier,
        issuedAt: events[0]!.at,
        expectedOn: addDays(calendarDay(time, 'UTC'), chosen.leadDays),
        totalMinor: quoteTotal(chosen, lines),
      }
    }
    if (reached >= 4) {
      const full = status === 'received'
      const deliveries = full && next() < 0.4 ? 2 : 1
      for (let delivery = 0; delivery < deliveries; delivery++) {
        const last = delivery === deliveries - 1
        const entries = lines
          .map((line) => {
            const open = line.quantity - line.received
            const quantity =
              last && full
                ? open
                : Math.max(0, Math.floor(open * (0.3 + next() * 0.5)))
            return { lineId: line.id, quantity }
          })
          .filter((entry) => entry.quantity > 0)
        if (!entries.length && !full)
          entries.push({ lineId: lines[0]!.id, quantity: 1 })
        if (!entries.length) continue
        for (const entry of entries)
          lines.find((line) => line.id === entry.lineId)!.received +=
            entry.quantity
        const by = pick(next, requesters).name
        const receiptRef = `GR-${50_000 + (SEED_COUNT - index) * 2 + delivery}`
        event('received', by, { subject: receiptRef })
        receipts.unshift({
          id: `${id}-r${delivery + 1}`,
          reference: receiptRef,
          at: events[0]!.at,
          by,
          lines: entries,
        })
      }
    }
    const titleList = titles[department][language]
    return {
      id,
      reference,
      title: pick(next, titleList),
      site,
      department,
      requesterId: requester.id,
      requesterName: requester.name,
      neededBy: addDays(createdDay, 7 + Math.floor(next() * 24)),
      justification: pick(next, reasons[language]),
      // A one-unit order received in its only delivery is complete, not partial.
      status:
        status === 'partial' &&
        lines.every((line) => line.received >= line.quantity)
          ? 'received'
          : status,
      lines,
      approvals: reached >= 1 ? approvals : [],
      quotes,
      choice,
      order: orderInfo,
      receipts,
      history: events,
      version: 1 + events.length,
      createdAt: iso(created),
      updatedAt: events[0]!.at,
    }
  })
  return {
    counters: {
      pr: 24_000 + SEED_COUNT + 1,
      po: 31_000 + SEED_COUNT + 1,
      gr: 51_000,
      id: SEED_COUNT + 1,
    },
    records,
  }
}

/** Which "My work" queue a requisition sits in for this person, if any. */
function queueOf(
  record: Requisition,
  userId: string,
  can: (action: string, record: Requisition) => boolean,
): Queue | undefined {
  if (record.status === 'approval' && can('ref-procurement.approve', record))
    return 'approve'
  if (record.status === 'quoting' && can('ref-procurement.order', record))
    return 'order'
  if (
    ['ordered', 'partial'].includes(record.status) &&
    can('ref-procurement.receive', record)
  )
    return 'receive'
  if (record.status === 'draft' && record.requesterId === userId)
    return 'drafts'
  return undefined
}

export const procurementDomain: DemoDomainFactory = ({
  storage,
  key,
  clock,
  notify,
}) => {
  const store = persisted({
    storage,
    key: key('procurement', 1),
    seed: () => seedProcurement(clock.seededAt),
  })
  let data = store.load()
  const commit = (record: Requisition) => {
    record.version++
    record.updatedAt = new Date(clock.now()).toISOString()
    store.save(data)
    notify({ topic: 'ref-procurement', ids: [record.id] })
    return json(record)
  }
  const today = () => calendarDay(clock.now(), 'UTC')
  const stamp = () => new Date(clock.now()).toISOString()
  const log = (
    record: Requisition,
    type: HistoryEvent['type'],
    actor: string,
    extra: Partial<HistoryEvent> = {},
  ) =>
    record.history.unshift({
      id: `${record.id}-e${record.history.length + 1}-${clock.now()}`,
      type,
      actor,
      at: stamp(),
      ...extra,
    })
  const conflict = () =>
    fail(
      409,
      'conflict',
      'Someone changed this requisition. Reload to see the latest version.',
    )
  const wrongState = () =>
    fail(
      409,
      'invalid_state',
      'This step is not available in the current status.',
    )

  return {
    grants: {
      editor: [
        'ref-procurement.read',
        'ref-procurement.create',
        'ref-procurement.edit',
        'ref-procurement.submit',
        'ref-procurement.receive',
      ],
      viewer: ['ref-procurement.read'],
    },
    reset() {
      data = store.reset()
      store.save(data)
    },
    async handle(request, url, actor, allowed) {
      const path = url.pathname
      if (!path.startsWith('/ref/procurement/')) return undefined
      if (!allowed('ref-procurement.read')) return forbidden()
      const method = request.method
      // Record actions are decided on the record (owner and amount), as the API would.
      const can = (action: string, record?: Requisition) =>
        allowed(
          action,
          record && {
            id: record.id,
            workspaceId: actor.workspace.id,
            ownerId: record.requesterId,
            amountMinor: estimateTotal(record.lines),
          },
        )

      if (path === '/ref/procurement/items' && method === 'GET') {
        const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
        const limit = Math.min(50, Number(url.searchParams.get('limit')) || 20)
        const found = catalog.filter(
          (entry) =>
            !q ||
            entry.code.toLowerCase().includes(q) ||
            entry.name.en.toLowerCase().includes(q) ||
            entry.name.ar.includes(q),
        )
        return json({ items: found.slice(0, limit), total: found.length })
      }
      const itemMatch = path.match(/^\/ref\/procurement\/items\/([^/]+)$/)
      if (itemMatch && method === 'GET') {
        const found = byCode.get(decodeURIComponent(itemMatch[1]!))
        return found ? json(found) : notFound()
      }

      if (path === '/ref/procurement/requisitions' && method === 'GET') {
        const search = listSearch.parse(Object.fromEntries(url.searchParams))
        const filter = listFilter.parse(search)
        const q = filter.q.toLowerCase()
        const text = (record: Requisition) =>
          !q ||
          [
            record.reference,
            record.title,
            record.requesterName,
            record.order?.reference ?? '',
            record.order?.supplier ?? '',
          ].some((value) => value.toLowerCase().includes(q))
        const queueFor = (record: Requisition) =>
          queueOf(record, actor.user.id, can)
        const scoped = data.records.filter(
          (record) =>
            text(record) &&
            (!filter.queue || queueFor(record) === filter.queue),
        )
        const statusCounts = Object.fromEntries(
          [
            'draft',
            'approval',
            'quoting',
            'ordered',
            'partial',
            'received',
            'rejected',
          ].map((value) => [
            value,
            scoped.filter((record) => record.status === value).length,
          ]),
        )
        const queueCounts = { approve: 0, order: 0, receive: 0, drafts: 0 }
        for (const record of data.records) {
          const queue = queueFor(record)
          if (queue) queueCounts[queue]++
        }
        const matching = scoped
          .filter((record) => !filter.status || record.status === filter.status)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        const start = (search.page - 1) * search.size
        return json({
          items: matching.slice(start, start + search.size),
          total: matching.length,
          statusCounts,
          queueCounts,
        })
      }

      const toLines = (
        lines: { code: string; quantity: number; estimateMinor: number }[],
        id: string,
        previous: Line[] = [],
      ) => {
        const result: Line[] = []
        for (const [index, line] of lines.entries()) {
          const entry = byCode.get(line.code)
          if (!entry) return undefined
          result.push({
            id: previous[index]?.id ?? `${id}-l${index + 1}-${clock.now()}`,
            code: entry.code,
            name: entry.name,
            unit: entry.unit,
            quantity: line.quantity,
            estimateMinor: line.estimateMinor,
            received: 0,
          })
        }
        return result
      }

      if (path === '/ref/procurement/requisitions' && method === 'POST') {
        if (!can('ref-procurement.create')) return forbidden()
        const body = await readBody(request, requisitionBody)
        if ('error' in body) return body.error
        const id = `pr${data.counters.id++}`
        const lines = toLines(body.data.lines, id)
        if (!lines)
          return fail(400, 'invalid', 'Unknown catalog item.', {
            lines: 'item',
          })
        const now = stamp()
        const record: Requisition = {
          id,
          reference: `PR-${data.counters.pr++}`,
          title: body.data.title,
          site: body.data.site,
          department: body.data.department,
          requesterId: actor.user.id,
          requesterName: actor.user.name,
          neededBy: body.data.neededBy,
          justification: body.data.justification,
          status: 'draft',
          lines,
          approvals: [],
          quotes: [],
          receipts: [],
          history: [
            {
              id: `${id}-e0`,
              type: 'created',
              actor: actor.user.name,
              at: now,
            },
          ],
          version: 0,
          createdAt: now,
          updatedAt: now,
        }
        data.records.unshift(record)
        return commit(record)
      }

      const match = path.match(
        /^\/ref\/procurement\/requisitions\/([^/]+)(?:\/([a-z]+))?$/,
      )
      if (!match) return undefined
      const record = data.records.find(
        (item) => item.id === decodeURIComponent(match[1]!),
      )
      if (!record) return notFound()
      const command = match[2]
      if (!command && method === 'GET') return json(record)

      if (!command && method === 'PATCH') {
        if (!can('ref-procurement.edit', record)) return forbidden()
        const body = await readBody(request, requisitionBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        if (record.status !== 'draft') return wrongState()
        const lines = toLines(body.data.lines, record.id, record.lines)
        if (!lines)
          return fail(400, 'invalid', 'Unknown catalog item.', {
            lines: 'item',
          })
        Object.assign(record, {
          title: body.data.title,
          site: body.data.site,
          department: body.data.department,
          neededBy: body.data.neededBy,
          justification: body.data.justification,
          lines,
        })
        return commit(record)
      }
      if (method !== 'POST') return undefined
      const name = actor.user.name

      if (command === 'submit') {
        if (!can('ref-procurement.submit', record)) return forbidden()
        const body = await readBody(request, versionBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        if (record.status !== 'draft') return wrongState()
        record.status = 'approval'
        record.approvals = levelsFor(estimateTotal(record.lines)).map(
          (level, index) => ({
            level,
            state: index === 0 ? 'pending' : 'waiting',
          }),
        )
        log(record, 'submitted', name)
        return commit(record)
      }
      if (command === 'approve' || command === 'reject') {
        if (!can('ref-procurement.approve', record)) return forbidden()
        const body = await readBody(request, decisionBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        const step = record.approvals.find(
          (approval) => approval.state === 'pending',
        )
        if (record.status !== 'approval' || !step) return wrongState()
        if (command === 'reject') {
          if (!body.data.note || body.data.note.length < 3)
            return fail(400, 'invalid', 'Say why it is rejected.', {
              note: 'required',
            })
          Object.assign(step, {
            state: 'rejected',
            by: name,
            at: stamp(),
            note: body.data.note,
          })
          record.status = 'rejected'
          log(record, 'rejected', name, {
            subject: step.level,
            note: body.data.note,
          })
          return commit(record)
        }
        Object.assign(step, {
          state: 'approved',
          by: name,
          at: stamp(),
          note: body.data.note || undefined,
        })
        log(record, 'approved', name, {
          subject: step.level,
          note: body.data.note || undefined,
        })
        const following = record.approvals.find(
          (approval) => approval.state === 'waiting',
        )
        if (following) following.state = 'pending'
        else {
          record.status = 'quoting'
          record.quotes = makeQuotes(record.id, record.lines, today())
          log(
            record,
            'quotes',
            pick(seededRandom(seedFrom(record.id)), buyers),
            { note: '3' },
          )
        }
        return commit(record)
      }
      if (command === 'choose') {
        if (!can('ref-procurement.order', record)) return forbidden()
        const body = await readBody(request, choiceBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        if (record.status !== 'quoting') return wrongState()
        const quote = record.quotes.find(
          (item) => item.id === body.data.quoteId,
        )
        if (!quote)
          return fail(400, 'invalid', 'Choose one of the quotes.', {
            quoteId: 'missing',
          })
        const reason = body.data.reason?.trim() ?? ''
        if (
          quote.id !== cheapestOf(record.quotes, record.lines)!.id &&
          reason.length < REASON_MIN
        )
          return fail(
            400,
            'invalid',
            'Say why the cheapest quote was not chosen.',
            { reason: 'required' },
          )
        record.choice = { quoteId: quote.id, reason: reason || undefined }
        log(record, 'chosen', name, {
          subject: quote.supplier,
          note: reason || undefined,
        })
        return commit(record)
      }
      if (command === 'order') {
        if (!can('ref-procurement.order', record)) return forbidden()
        const body = await readBody(request, versionBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        const quote = record.quotes.find(
          (item) => item.id === record.choice?.quoteId,
        )
        if (record.status !== 'quoting' || !quote) return wrongState()
        record.status = 'ordered'
        record.order = {
          reference: `PO-${data.counters.po++}`,
          supplier: quote.supplier,
          issuedAt: stamp(),
          expectedOn: addDays(today(), quote.leadDays),
          totalMinor: quoteTotal(quote, record.lines),
        }
        log(record, 'ordered', name, { subject: record.order.reference })
        return commit(record)
      }
      if (command === 'receipts') {
        if (!can('ref-procurement.receive', record)) return forbidden()
        const body = await readBody(request, receiptBody)
        if ('error' in body) return body.error
        if (body.data.version !== record.version) return conflict()
        if (!['ordered', 'partial'].includes(record.status)) return wrongState()
        const entries = body.data.lines.filter((entry) => entry.quantity > 0)
        if (!entries.length)
          return fail(400, 'invalid', 'Enter what arrived.', { lines: 'empty' })
        for (const entry of entries) {
          const line = record.lines.find((item) => item.id === entry.lineId)
          if (!line)
            return fail(400, 'invalid', 'Unknown line.', { lines: 'line' })
          if (line.received + entry.quantity > line.quantity)
            return fail(400, 'invalid', 'More than was ordered.', {
              [entry.lineId]: 'over',
            })
        }
        for (const entry of entries)
          record.lines.find((item) => item.id === entry.lineId)!.received +=
            entry.quantity
        const reference = `GR-${data.counters.gr++}`
        record.receipts.unshift({
          id: `${record.id}-r${clock.now()}`,
          reference,
          at: stamp(),
          by: name,
          lines: entries,
        })
        record.status = record.lines.every(
          (line) => line.received >= line.quantity,
        )
          ? 'received'
          : 'partial'
        log(record, 'received', name, { subject: reference })
        return commit(record)
      }
      return undefined
    },
  }
}
