// The two maps in the first screen: one project at prompt 1, 50, 250 and 1,000,
// once with nothing asking for order and once with Rigorail.
//
// `from-N` is the stop where an element arrives and `lit-N` a stop whose prompt
// touches it. styles.css shows and lights them from the chosen radio button, so
// the maps need no script.

// [file, the stop where it appears, the stops whose prompt touches it]
const files = [
  ['OrdersTable.tsx', 1, [1, 3, 4]],
  ['useOrders.ts', 1, [1, 4]],
  ['api.ts', 1, [1, 4]],
  ['ReportsPage.tsx', 2, [2, 3]],
  ['fetchOrders.ts', 2, [2, 4]],
  ['OrdersTable2.tsx', 2, [2, 3, 4]],
  ['Modal.tsx', 2, [3]],
  ['utils.ts', 2, []],
  ['OrderModal.tsx', 3, [3]],
  ['helpers.ts', 3, []],
  ['InvoicesTable.tsx', 3, [3]],
  ['orders-api.ts', 3, [4]],
  ['formatDate.ts', 3, []],
  ['types.ts', 3, [4]],
  ['date-utils.ts', 3, []],
  ['OrdersTableNew.tsx', 4, [4]],
  ['useOrdersNew.ts', 4, [4]],
  ['utils2.ts', 4, []],
  ['ModalV2.tsx', 4, []],
  ['types-new.ts', 4, [4]],
  ['fetcher.ts', 4, []],
  ['ConfirmModal.tsx', 4, []],
  ['FinalTable.tsx', 4, [4]],
  ['useFetch.ts', 4, []],
]

// What `npm run module:create` writes in every folder, and the example's folders.
const parts = ['pages/', 'queries.ts', 'schema.ts', 'messages.ts']
const folders = [
  ['orders', 1],
  ['reports', 2],
  ['invoices', 3],
  ['customers', 3],
  ['suppliers', 4],
  ['account', 4],
]
const touched = {
  'orders/pages/': [1, 4],
  'orders/queries.ts': [1],
  'orders/schema.ts': [1, 4],
  'orders/messages.ts': [1, 3],
  'orders/public.ts': [1, 2],
  'reports/pages/': [2],
  'reports/messages.ts': [3],
  'invoices/messages.ts': [3],
  'customers/messages.ts': [3],
  contract: [4],
}

/** How many files each stop lights up, for the captions' test. */
export const litFiles = (stop) =>
  files.filter(([, , stops]) => stops.includes(stop)).length

const round = (number) => Math.round(number * 10) / 10
const classes = (...names) => names.filter(Boolean).join(' ')
const from = (stop) => (stop > 1 ? `from-${stop}` : '')
const lit = (stops = []) => stops.map((stop) => `lit-${stop}`).join(' ')

const box = (name, x, y, width, height, radius = 5) =>
  `<rect class="${name}" x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${height}" rx="${radius}" />`
const label = (name, x, y, text) =>
  `<text class="${name}" x="${round(x)}" y="${round(y)}">${text}</text>`

/** Same numbers on every build, so the drawing changes only with this file. */
function numbers(seed) {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

/** Files in no order, each importing whatever was closest to hand. */
function tangle({ name, width, perRow, rowHeight, letter, seed }) {
  const random = numbers(seed)
  const count = files.length
  const chip = 25
  const order = files
    .map((_, index) => [random(), index])
    .sort(([a], [b]) => a - b)
    .map(([, index]) => index)
  const chips = []
  for (let row = 0; row * perRow < count; row++) {
    const line = order.slice(row * perRow, (row + 1) * perRow)
    const widths = line.map((index) => files[index][0].length * letter + 14)
    const free = width - 2 - widths.reduce((sum, item) => sum + item, 0)
    // The free space of a row is shared out unevenly between its files.
    const shares = [...line, 0].map((_, i) => (i ? 0.6 : 0.1) + random())
    const total = shares.reduce((sum, share) => sum + share, 0)
    let x = 1
    line.forEach((index, i) => {
      x += (free * shares[i]) / total
      chips[index] = {
        x,
        y: 2 + row * rowHeight + random() * (rowHeight - chip - 8),
        width: widths[i],
      }
      x += widths[i]
    })
  }
  const centre = ({ x, y, width: size }) => [x + size / 2, y + chip / 2]
  const wires = chips.flatMap((item, index) => {
    const imports = index === 0 ? 0 : 1 + (index > 3) + (index > 10)
    return Array.from({ length: imports }, () => {
      const [x1, y1] = centre(item)
      const [x2, y2] = centre(chips[Math.floor(random() * index)])
      const bendX = (x1 + x2) / 2 + (random() - 0.5) * width * 0.24
      const bendY = (y1 + y2) / 2 + (random() - 0.5) * 90
      return `<path class="${classes('wire', from(files[index][1]))}" d="M${round(x1)} ${round(y1)}Q${round(bendX)} ${round(bendY)} ${round(x2)} ${round(y2)}" />`
    })
  })
  const names = chips.map(({ x, y, width: size }, index) => {
    const [file, stop, stops] = files[index]
    return `<g class="${classes('file', from(stop), lit(stops))}">${box('', x, y, size, chip)}${label('', x + 7, y + 17, file)}</g>`
  })
  const height = Math.ceil(count / perRow) * rowHeight
  return `<svg class="${name}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${wires.join('')}${names.join('')}</svg>`
}

/** One folder per business area, joined only at public.ts. */
function layers({ name, width, perRow, gap, bar, rail, line }) {
  const column = (width - gap * (perRow - 1)) / perRow
  const head = 28
  const door = line + 5
  const tall = head + parts.length * line + door + 7
  const rows = Math.ceil(folders.length / perRow)
  const top = bar + rail
  const shared = top + rows * (tall + rail)
  const contract = shared + bar + 16
  const drawn = folders.map(([folder, stop], index) => {
    const row = Math.floor(index / perRow)
    const x = (index % perRow) * (column + gap)
    const y = top + row * (tall + rail)
    const middle = round(x + column / 2)
    const doorTop = y + head + parts.length * line
    const inside = [...parts, 'public.ts'].map((file, slot) => {
      const isDoor = slot === parts.length
      const slotTop = isDoor ? doorTop : y + head + slot * line
      const height = isDoor ? door : line - 4
      return `<g class="${classes(isDoor ? 'door' : 'part', lit(touched[`${folder}/${file}`]))}">${box('', x + 6, slotTop, column - 12, height, 4)}${label('', middle, slotTop + height / 2 + 4, file)}</g>`
    })
    // The first two folders show the rule: through the door, or not at all.
    const rule =
      index === 1
        ? `<path class="link" d="M${round(x - gap - 6)} ${doorTop + door / 2}H${round(x + 6)}" /><g class="halt"><circle cx="${round(x - gap / 2)}" cy="${y + head + line / 2 - 2}" r="8.5" /><path d="M${round(x - gap / 2 - 3)} ${y + head + line / 2 - 5}l6 6m0 -6l-6 6" /></g>`
        : ''
    return `<g class="${from(stop)}"><path class="rail" d="M${middle} ${y - rail}v${rail}M${middle} ${y + tall}v${rail}" />${box('folder', x, y, column, tall, 6)}${label('name', middle, y + 19, folder)}${inside.join('')}${rule}</g>`
  })
  const slab = (y, text, extra = '') =>
    `<g class="${classes('slab', extra)}">${box('', 0, y, width, bar, 6)}${label('', 14, y + bar / 2 + 5, text)}</g>`
  return `<svg class="${name}" viewBox="0 0 ${width} ${contract + bar}" aria-hidden="true"><path class="agreed" d="M${width / 2} ${shared + bar}V${contract}" />${slab(0, 'src/app')}${drawn.join('')}${slab(shared, 'src/shared')}${slab(contract, 'contracts/openapi.yaml', `contract ${lit(touched.contract)}`)}</svg>`
}

export const tangleMaps = () =>
  tangle({
    name: 'wide',
    width: 566,
    perRow: 4,
    rowHeight: 62,
    letter: 7.1,
    seed: 23,
  }) +
  tangle({
    name: 'tall',
    width: 350,
    perRow: 3,
    rowHeight: 46,
    letter: 6.35,
    seed: 23,
  })

export const layerMaps = () =>
  layers({
    name: 'wide',
    width: 566,
    perRow: 6,
    gap: 14,
    bar: 38,
    rail: 20,
    line: 30,
  }) +
  layers({
    name: 'tall',
    width: 350,
    perRow: 3,
    gap: 14,
    bar: 34,
    rail: 12,
    line: 25,
  })
