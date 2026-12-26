import { z } from 'zod'
import {
  attachInput,
  caseFileSchema,
  fileStatuses,
  fromFileQuery,
  noteInput,
  plans,
  visitInput,
  type Area,
  type Bilingual,
  type CaseFile,
  type Equipment,
  type EquipmentKind,
  type FileSearch,
  type FileSummary,
  type Finding,
  type Plan,
  type Visit,
  type VisitOutcome,
  type VisitReason,
} from '@/modules/ref-case-file/schema'
import { addDays, calendarDay, daysBetween } from '@/shared/lib/day'
import type { DemoDomainFactory } from '../kit/domain'
import { fail, forbidden, json, notFound, readBody } from '../kit/http'
import { pick, seededRandom, seedFrom } from '../kit/random'
import { persisted } from '../kit/storage'

// Demo backend of the customer files reference (modules/ref-case-file): a
// home-services company's files, each with its equipment, visits, notes and
// attachments. Deterministic seed; persisted per browser; reset restores it.

const HOUR = 3_600_000
const DAY = 24 * HOUR
const topic = 'ref-case-file'

const areas: Area[] = [
  { id: 'nakheel', name: { en: 'Al Nakheel', ar: 'النخيل' } },
  { id: 'rawdah', name: { en: 'Al Rawdah', ar: 'الروضة' } },
  { id: 'yasmin', name: { en: 'Al Yasmin', ar: 'الياسمين' } },
  { id: 'malqa', name: { en: 'Al Malqa', ar: 'الملقا' } },
  { id: 'olaya', name: { en: 'Al Olaya', ar: 'العليا' } },
  { id: 'murooj', name: { en: 'Al Murooj', ar: 'المروج' } },
  { id: 'sahafa', name: { en: 'Al Sahafa', ar: 'الصحافة' } },
  { id: 'wurud', name: { en: 'Al Wurud', ar: 'الورود' } },
]
export const technicians = [
  'Karim Saleh',
  'سارة العتيبي',
  'Omar Haddad',
  'ليلى منصور',
  'Diego Silva',
  'يوسف الحربي',
  'Ines Duarte',
  'نورة القحطاني',
]
const parts: { id: string; name: Bilingual; unitMinor: number }[] = [
  {
    id: 'filter',
    name: { en: 'Air filter', ar: 'فلتر هواء' },
    unitMinor: 4_500,
  },
  {
    id: 'capacitor',
    name: { en: 'Run capacitor', ar: 'مكثف تشغيل' },
    unitMinor: 9_500,
  },
  {
    id: 'gas',
    name: { en: 'Refrigerant top-up', ar: 'تعبئة غاز تبريد' },
    unitMinor: 22_000,
  },
  {
    id: 'thermostat',
    name: { en: 'Thermostat', ar: 'منظم حرارة' },
    unitMinor: 18_000,
  },
  {
    id: 'element',
    name: { en: 'Heating element', ar: 'عنصر تسخين' },
    unitMinor: 26_000,
  },
  {
    id: 'anode',
    name: { en: 'Anode rod', ar: 'قضيب أنود' },
    unitMinor: 12_000,
  },
  {
    id: 'pump',
    name: { en: 'Drain pump', ar: 'مضخة تصريف' },
    unitMinor: 31_000,
  },
  {
    id: 'gasket',
    name: { en: 'Door gasket', ar: 'جلدة باب' },
    unitMinor: 14_500,
  },
  {
    id: 'fan',
    name: { en: 'Fan motor', ar: 'محرك مروحة' },
    unitMinor: 38_000,
  },
  {
    id: 'board',
    name: { en: 'Control board', ar: 'لوحة تحكم' },
    unitMinor: 64_000,
  },
  {
    id: 'valve',
    name: { en: 'Inlet valve', ar: 'صمام دخول' },
    unitMinor: 11_000,
  },
]
const brands = [
  'Coolwave',
  'Nordhaus',
  'Aquaterm',
  'Lumenta',
  'Kesta',
  'Arctiva',
]
const models: Record<EquipmentKind, string[]> = {
  'air-conditioner': ['Split 18 Inverter', 'Split 24 Pro', 'Window 12'],
  'water-heater': ['80 L Vertical', '50 L Slim', 'Instant 9 kW'],
  'washing-machine': ['Front 9 kg', 'Front 7 kg', 'Top 12 kg'],
  refrigerator: ['Twin Door 520 L', 'French Door 600 L', 'Single 300 L'],
  dishwasher: ['Built-in 14 place', 'Freestanding 12 place'],
  oven: ['Built-in 72 L', 'Range 90 cm'],
}
/** Parts a technician typically fits on each kind of unit. */
const partsFor: Record<EquipmentKind, string[]> = {
  'air-conditioner': ['filter', 'capacitor', 'gas', 'fan', 'board'],
  'water-heater': ['element', 'anode', 'thermostat', 'valve'],
  'washing-machine': ['pump', 'gasket', 'valve', 'board'],
  refrigerator: ['gas', 'thermostat', 'fan', 'gasket'],
  dishwasher: ['pump', 'valve', 'gasket'],
  oven: ['element', 'thermostat', 'board'],
}
const symptoms: Record<EquipmentKind, Finding[]> = {
  'air-conditioner': ['not-cooling', 'noise', 'leak', 'dirty-filter'],
  'water-heater': ['not-heating', 'leak', 'error-code'],
  'washing-machine': ['leak', 'noise', 'error-code', 'worn-part'],
  refrigerator: ['not-cooling', 'noise', 'worn-part'],
  dishwasher: ['leak', 'error-code', 'no-power'],
  oven: ['not-heating', 'no-power', 'error-code'],
}
const latinFirst = [
  'Maya',
  'Tom',
  'Elena',
  'Ravi',
  'Lucas',
  'Noah',
  'Aisha',
  'Leila',
  'Owen',
  'Priya',
  'Chen',
  'Sara',
  'Mona',
  'Yousef',
  'Nadia',
  'Karim',
  'Hana',
]
const latinLast = [
  'Mansour',
  'Becker',
  'Price',
  'Nair',
  'Haddad',
  'Farouk',
  'Silva',
  'Duarte',
  'Wei',
  'Saleh',
  'Morgan',
]
const arabicFirst = [
  'سعود',
  'أمل',
  'بندر',
  'غادة',
  'فيصل',
  'دانة',
  'عبدالله',
  'فاطمة',
  'محمد',
  'نوف',
  'خالد',
  'ريم',
  'سلطان',
  'هيفاء',
  'ماجد',
  'لمى',
  'تركي',
  'جود',
]
const arabicLast = [
  'الحربي',
  'العمري',
  'الشهري',
  'البقمي',
  'الشمري',
  'الدوسري',
  'العنزي',
  'الغامدي',
  'الزهراني',
  'المطيري',
  'السبيعي',
  'القرني',
]
const workEn: Record<VisitReason, string[]> = {
  maintenance: [
    'Cleaned the unit, replaced the filter and checked pressures.',
    'Seasonal service: cleaned coils, tested the thermostat, all within range.',
  ],
  repair: [
    'Found a failed part, replaced it and tested a full cycle.',
    'Traced the fault to wiring at the control board; repaired and tested.',
  ],
  installation: [
    'Installed the unit, levelled it and walked the customer through the controls.',
  ],
  inspection: [
    'Inspected the unit before the warranty ends; no defects found.',
  ],
  warranty: [
    'Warranty claim: replaced the faulty part at no charge and logged the serial.',
  ],
}
const workAr: Record<VisitReason, string[]> = {
  maintenance: [
    'تنظيف الجهاز وتغيير الفلتر وفحص الضغط.',
    'صيانة موسمية: تنظيف الملفات واختبار منظم الحرارة، وكل القراءات سليمة.',
  ],
  repair: [
    'وُجدت قطعة تالفة، تم تغييرها واختبار دورة تشغيل كاملة.',
    'العطل في توصيلات لوحة التحكم؛ تم الإصلاح والاختبار.',
  ],
  installation: ['تم تركيب الجهاز وضبط استوائه وشرح طريقة الاستخدام للعميل.'],
  inspection: ['فحص الجهاز قبل انتهاء الضمان؛ لا توجد عيوب.'],
  warranty: [
    'مطالبة ضمان: تم تغيير القطعة المعيبة دون رسوم وتسجيل الرقم التسلسلي.',
  ],
}
const notesEn = [
  'Prefers morning visits before 11.',
  'Building has a service lift; use the side entrance.',
  'Asked for a quote to replace the old unit next year.',
  'Customer reports the noise returns on hot afternoons.',
]
const notesAr = [
  'يفضّل الزيارات الصباحية قبل الساعة 11.',
  'يوجد مصعد خدمة؛ استخدم المدخل الجانبي.',
  'طلب عرض سعر لاستبدال الجهاز القديم العام القادم.',
  'يذكر العميل أن الصوت يعود في فترة الظهيرة الحارة.',
]
const attachmentNames = [
  ['warranty-card.pdf', 'application/pdf', 182_000],
  ['unit-label.jpg', 'image/jpeg', 940_000],
  ['quote-replacement.pdf', 'application/pdf', 120_000],
  ['before-after.jpg', 'image/jpeg', 1_620_000],
] as const

const planCover: Record<Plan, number> = {
  none: 0,
  basic: 0,
  plus: 50,
  premium: 100,
}

/** The same charge rule as the module's rules.ts, as the backend applies it. */
function charges(
  lines: { quantity: number; unitMinor: number }[],
  laborMinor: number,
  coveredParts: boolean,
  plan: Plan,
) {
  const partsMinor = lines.reduce(
    (sum, line) => sum + line.quantity * line.unitMinor,
    0,
  )
  const coveredMinor =
    (coveredParts ? partsMinor : 0) +
    Math.round((laborMinor * planCover[plan]) / 100)
  return { coveredMinor, chargedMinor: partsMinor + laborMinor - coveredMinor }
}
const iso = (time: number) => new Date(time).toISOString()

export function seedFiles(seededAt: number): CaseFile[] {
  const next = seededRandom(seedFrom('ref-case-file'))
  const today = calendarDay(seededAt)
  const between = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1))
  let visitNumber = 20_001
  const files: CaseFile[] = []
  const used = new Set<string>(['Hana Mansour'])
  for (let index = 0; index < 240; index++) {
    const story = index === 0
    const arabic = !story && next() < 0.5
    let customer = 'Hana Mansour'
    // Unique names; after a few clashes in one script, try the other one.
    for (let attempt = 0; !story && used.has(customer); attempt++)
      customer =
        arabic !== attempt > 12
          ? `${pick(next, arabicFirst)} ${pick(next, arabicLast)}`
          : `${pick(next, latinFirst)} ${pick(next, latinLast)}`
    used.add(customer)
    const sinceDays = story ? 900 : between(60, 2200)
    const since = addDays(today, -sinceDays)
    const plan: Plan = story
      ? 'plus'
      : pick(next, ['none', 'none', 'basic', 'plus', 'premium'])
    const kinds: EquipmentKind[] = story
      ? ['air-conditioner', 'water-heater']
      : Array.from({ length: between(1, 3) }, () =>
          pick(next, Object.keys(models) as EquipmentKind[]),
        ).filter((kind, position, list) => list.indexOf(kind) === position)
    const equipment: Equipment[] = kinds.map((kind, position) => {
      const age = story ? (position === 0 ? 300 : 800) : between(30, sinceDays)
      const installedOn = addDays(today, -age)
      const years = next() < 0.3 ? 5 : 2
      return {
        id: `eq-${index + 1}-${position + 1}`,
        kind,
        brand: pick(next, brands),
        model: pick(next, models[kind]),
        serial: `${kind.slice(0, 2).toUpperCase()}${between(100_000, 999_999)}`,
        installedOn,
        warrantyUntil: addDays(installedOn, years * 365),
      }
    })
    const visitTotal = story ? 3 : between(1, 6)
    const visits: Visit[] = []
    // Visit days spread over the customer's history, oldest first.
    const span = Math.min(sinceDays, 720)
    const days = story
      ? [300, 160, 45]
      : Array.from({ length: visitTotal }, () => between(1, span))
          .sort((a, b) => b - a)
          .filter((value, position, list) => list.indexOf(value) === position)
    // Many customers were seen this month, so follow-ups and stats are lively.
    if (!story && next() < 0.4)
      days[days.length - 1] = Math.min(days.at(-1)!, between(1, 30))
    for (let count = 0; count < days.length; count++) {
      // Working hours of that day (06:00-14:00 UTC, morning to afternoon locally).
      const at =
        Date.parse(`${calendarDay(seededAt - days[count]! * DAY)}T00:00:00Z`) +
        between(6, 14) * HOUR
      const unit = pick(next, equipment)
      const reason: VisitReason =
        count === 0 && story
          ? 'installation'
          : pick(next, [
              'maintenance',
              'maintenance',
              'repair',
              'repair',
              'inspection',
              'warranty',
            ])
      const lines =
        reason === 'inspection' || reason === 'installation'
          ? []
          : Array.from(
              { length: between(reason === 'maintenance' ? 0 : 1, 2) },
              () => {
                const id = pick(next, partsFor[unit.kind])
                const part = parts.find((item) => item.id === id)!
                return {
                  partId: part.id,
                  name: part.name,
                  quantity: between(1, 2),
                  unitMinor: part.unitMinor,
                }
              },
            )
      const laborMinor = pick(next, [15_000, 20_000, 25_000, 35_000])
      const day = calendarDay(at)
      const covered =
        reason === 'warranty' ||
        (unit.warrantyUntil !== null &&
          daysBetween(day, unit.warrantyUntil) >= 0)
      const outcome: VisitOutcome =
        !story && (reason === 'repair' || reason === 'warranty')
          ? pick(next, ['resolved', 'resolved', 'follow-up', 'parts-ordered'])
          : 'resolved'
      const latin = !/[؀-ۿ]/.test(customer)
      visits.unshift({
        id: `v-${visitNumber}`,
        reference: `VS-${visitNumber++}`,
        at: iso(at),
        technician: pick(next, technicians),
        reason,
        equipmentId: unit.id,
        findings:
          reason === 'repair' || reason === 'warranty'
            ? [pick(next, symptoms[unit.kind])]
            : reason === 'maintenance' && next() < 0.5
              ? ['dirty-filter']
              : [],
        findingsNote: '',
        work: pick(next, (latin ? workEn : workAr)[reason]),
        parts: lines,
        laborMinor,
        ...charges(lines, laborMinor, covered, plan),
        outcome,
        followUpOn: null,
      })
    }
    // The latest visit decides the file's status and next follow-up.
    const closed = !story && next() < 0.07
    const latest = visits[0]
    let nextFollowUp: string | null = null
    // Older promised returns were kept long ago; only recent ones stay open.
    if (latest && daysBetween(calendarDay(latest.at), today) > 35)
      latest.outcome = 'resolved'
    if (!closed && latest && latest.outcome !== 'resolved') {
      // One to four weeks after that visit: recent ones are planned, older overdue.
      nextFollowUp = addDays(
        calendarDay(latest.at),
        pick(next, [7, 10, 14, 21, 28]),
      )
      latest.followUpOn = nextFollowUp
    }
    const latin = !/[؀-ۿ]/.test(customer)
    const notes = Array.from(
      { length: story ? 2 : between(0, 2) },
      (_, position) => ({
        id: `n-${index + 1}-${position + 1}`,
        at: iso(
          seededAt - between(3, Math.max(4, Math.min(sinceDays, 400))) * DAY,
        ),
        author: pick(next, technicians),
        text: pick(next, latin ? notesEn : notesAr),
      }),
    ).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    const attachments = Array.from(
      { length: story ? 2 : between(0, 2) },
      (_, position) => {
        const [name, type, size] =
          attachmentNames[(index + position) % attachmentNames.length]!
        return {
          id: `att-${index + 1}-${position + 1}`,
          name,
          type,
          size,
          addedAt: iso(
            seededAt - between(5, Math.max(6, Math.min(sinceDays, 500))) * DAY,
          ),
          addedBy: pick(next, technicians),
        }
      },
    )
    const area = story ? areas[0]! : pick(next, areas)
    const updatedAt = iso(
      Math.max(
        Date.parse(`${since}T08:00:00Z`),
        ...visits.map((visit) => Date.parse(visit.at)),
        ...notes.map((note) => Date.parse(note.at)),
      ),
    )
    files.push({
      id: `cf-${index + 1}`,
      reference: `CF-${1001 + index}`,
      customer,
      phone: `+966 5${between(0, 9)} ${between(100, 999)} ${between(1000, 9999)}`,
      email: latin
        ? `${customer.toLowerCase().replace(/\s+/g, '.')}@example.com`
        : null,
      area,
      address: { building: between(1, 140), street: between(1, 60) },
      since,
      plan,
      planUntil: plan === 'none' ? null : addDays(today, between(20, 330)),
      flags: story
        ? ['call-ahead', 'pets']
        : (['priority', 'pets', 'gate-code', 'call-ahead'] as const).filter(
            () => next() < 0.15,
          ),
      status: closed ? 'closed' : nextFollowUp ? 'follow-up' : 'active',
      equipment,
      equipmentKinds: equipment.map((unit) => unit.kind),
      visits,
      visitCount: visits.length,
      lastVisitAt: visits[0]?.at ?? null,
      nextFollowUp,
      attachments,
      notes,
      updatedAt,
      version: 1,
    })
  }
  return files
}

const summary = (file: CaseFile): FileSummary => ({
  id: file.id,
  reference: file.reference,
  customer: file.customer,
  phone: file.phone,
  area: file.area,
  plan: file.plan,
  status: file.status,
  equipmentKinds: file.equipmentKinds,
  visitCount: file.visitCount,
  lastVisitAt: file.lastVisitAt,
  nextFollowUp: file.nextFollowUp,
  updatedAt: file.updatedAt,
})

function followState(file: CaseFile, today: string) {
  if (!file.nextFollowUp || file.status === 'closed') return 'none'
  const days = daysBetween(today, file.nextFollowUp)
  return days < 0 ? 'overdue' : days <= 7 ? 'due' : 'scheduled'
}

function matches(
  file: CaseFile,
  search: FileSearch,
  today: string,
  skip?: 'status' | 'plan' | 'area',
) {
  const q = search.q.toLocaleLowerCase()
  const digits = search.q.replace(/\D/g, '')
  if (
    q &&
    !file.customer.toLocaleLowerCase().includes(q) &&
    !file.reference.toLowerCase().includes(q) &&
    !file.area.name.en.toLowerCase().includes(q) &&
    !file.area.name.ar.includes(search.q) &&
    !(digits.length >= 3 && file.phone.replace(/\D/g, '').includes(digits))
  )
    return false
  if (
    skip !== 'status' &&
    search.status.length &&
    !search.status.includes(file.status)
  )
    return false
  if (skip !== 'plan' && search.plan.length && !search.plan.includes(file.plan))
    return false
  if (
    skip !== 'area' &&
    search.area.length &&
    !search.area.includes(file.area.id)
  )
    return false
  if (search.follow !== 'all' && followState(file, today) !== search.follow)
    return false
  return true
}

export const createCaseFiles: DemoDomainFactory = ({
  storage,
  key,
  clock,
  notify,
}) => {
  const store = persisted({
    storage,
    key: key('case-files', 1),
    seed: () => seedFiles(clock.seededAt),
    schema: z.array(caseFileSchema),
  })
  let files = store.load()
  const today = () => calendarDay(clock.now())
  const save = (file: CaseFile) => {
    store.save(files)
    notify({ topic, ids: [file.id] })
    return json(file)
  }
  const touch = (file: CaseFile) => {
    file.version++
    file.updatedAt = iso(clock.now())
  }

  return {
    grants: {
      editor: [
        'ref-case-file.read',
        'ref-case-file.record-visit',
        'ref-case-file.annotate',
      ],
      viewer: ['ref-case-file.read'],
    },
    reset() {
      files = store.reset()
    },
    async handle(request, url, actor, allowed) {
      const path = url.pathname
      if (!path.startsWith('/ref/case-files')) return undefined
      if (!allowed('ref-case-file.read')) return forbidden()
      const method = request.method
      if (path === '/ref/case-files' && method === 'GET') {
        const search = fromFileQuery(url.searchParams)
        const day = today()
        const found = files.filter((file) => matches(file, search, day))
        const order = (file: CaseFile) => file.lastVisitAt ?? file.updatedAt
        found.sort((a, b) =>
          search.sort === 'customer'
            ? a.customer.localeCompare(b.customer)
            : search.sort === 'follow-up'
              ? (a.nextFollowUp ?? '9999').localeCompare(
                  b.nextFollowUp ?? '9999',
                )
              : order(b).localeCompare(order(a)),
        )
        const count = <K extends string>(
          keys: readonly K[],
          value: (file: CaseFile) => K,
          skip: 'status' | 'plan',
        ) => {
          const result = Object.fromEntries(
            keys.map((key) => [key, 0]),
          ) as Record<K, number>
          for (const file of files)
            if (matches(file, search, day, skip)) result[value(file)]++
          return result
        }
        const month = day.slice(0, 7)
        return json({
          items: found
            .slice((search.page - 1) * search.size, search.page * search.size)
            .map(summary),
          total: found.length,
          facets: {
            status: count(fileStatuses, (file) => file.status, 'status'),
            plan: count(plans, (file) => file.plan, 'plan'),
            area: areas.map((area) => ({
              ...area,
              count: files.filter(
                (file) =>
                  file.area.id === area.id &&
                  matches(file, search, day, 'area'),
              ).length,
            })),
          },
          stats: {
            active: files.filter((file) => file.status !== 'closed').length,
            dueThisWeek: files.filter(
              (file) => followState(file, day) === 'due',
            ).length,
            overdue: files.filter(
              (file) => followState(file, day) === 'overdue',
            ).length,
            visitsThisMonth: files.reduce(
              (sum, file) =>
                sum +
                file.visits.filter(
                  (visit) => calendarDay(visit.at).slice(0, 7) === month,
                ).length,
              0,
            ),
          },
        })
      }
      if (path === '/ref/case-files/catalog' && method === 'GET')
        return json({ technicians, parts })
      const match = path.match(
        /^\/ref\/case-files\/([^/]+)(?:\/(visits|notes|attachments)(?:\/([^/]+))?)?$/,
      )
      if (!match) return notFound()
      const file = files.find(
        (item) => item.id === decodeURIComponent(match[1]!),
      )
      if (!file) return notFound()
      const [, , part, partId] = match
      if (!part && method === 'GET') return json(file)
      if (file.status === 'closed')
        return fail(
          409,
          'closed',
          'This file is closed; reopen it before adding to it.',
        )
      if (part === 'visits' && method === 'POST') {
        if (!allowed('ref-case-file.record-visit')) return forbidden()
        const body = await readBody(request, visitInput)
        if ('error' in body) return body.error
        const input = body.data
        if (input.version !== file.version)
          return fail(
            409,
            'conflict',
            'The file changed since the visit was started.',
          )
        const unit = file.equipment.find(
          (item) => item.id === input.equipmentId,
        )
        if (!unit)
          return fail(400, 'invalid', 'Unknown equipment.', {
            equipmentId: 'unknown',
          })
        if (!technicians.includes(input.technician))
          return fail(400, 'invalid', 'Unknown technician.', {
            technician: 'unknown',
          })
        const lines = input.parts.map((line) => {
          const item = parts.find((candidate) => candidate.id === line.partId)
          return (
            item && {
              partId: item.id,
              name: item.name,
              quantity: line.quantity,
              unitMinor: item.unitMinor,
            }
          )
        })
        if (lines.some((line) => !line))
          return fail(400, 'invalid', 'Unknown part.', { parts: 'unknown' })
        const day = today()
        const followUp =
          input.outcome === 'follow-up' || input.outcome === 'parts-ordered'
        if (
          followUp &&
          (!input.followUpOn || daysBetween(day, input.followUpOn) <= 0)
        )
          return fail(400, 'invalid', 'Choose a follow-up date after today.', {
            followUpOn: 'followUpPast',
          })
        const covered =
          input.reason === 'warranty' ||
          (unit.warrantyUntil !== null &&
            daysBetween(day, unit.warrantyUntil) >= 0)
        const reference = `VS-${1 + Math.max(...files.flatMap((item) => item.visits.map((visit) => Number(visit.reference.slice(3)))), 20_000)}`
        const visit: Visit = {
          id: `v-${reference.slice(3)}`,
          reference,
          at: iso(clock.now()),
          technician: input.technician,
          reason: input.reason,
          equipmentId: unit.id,
          findings: input.findings,
          findingsNote: input.findingsNote,
          work: input.work,
          parts: lines as Visit['parts'],
          laborMinor: input.laborMinor,
          ...charges(
            lines as Visit['parts'],
            input.laborMinor,
            covered,
            file.plan,
          ),
          outcome: input.outcome,
          followUpOn: followUp ? input.followUpOn : null,
        }
        file.visits.unshift(visit)
        file.visitCount = file.visits.length
        file.lastVisitAt = visit.at
        file.status = followUp ? 'follow-up' : 'active'
        file.nextFollowUp = visit.followUpOn
        touch(file)
        return save(file)
      }
      if (!allowed('ref-case-file.annotate')) return forbidden()
      if (part === 'notes' && method === 'POST') {
        const body = await readBody(request, noteInput)
        if ('error' in body) return body.error
        file.notes.unshift({
          id: `n-${clock.now()}-${file.notes.length + 1}`,
          at: iso(clock.now()),
          author: actor.user.name,
          text: body.data.text,
        })
        touch(file)
        return save(file)
      }
      if (part === 'attachments' && method === 'POST' && !partId) {
        const body = await readBody(request, attachInput)
        if ('error' in body) return body.error
        file.attachments.unshift({
          ...body.data,
          addedAt: iso(clock.now()),
          addedBy: actor.user.name,
        })
        touch(file)
        return save(file)
      }
      if (part === 'attachments' && method === 'DELETE' && partId) {
        const before = file.attachments.length
        file.attachments = file.attachments.filter(
          (item) => item.id !== decodeURIComponent(partId),
        )
        if (file.attachments.length === before) return notFound()
        touch(file)
        return save(file)
      }
      return notFound()
    },
  }
}
