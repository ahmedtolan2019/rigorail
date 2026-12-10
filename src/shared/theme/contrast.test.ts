// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// WCAG AA (4.5:1) for every text token on the surfaces it is used on, in every
// palette src/index.css defines. A palette edit that breaks one fails here first.
const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')

function block(selector: string) {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`index.css has no ${selector} block`)
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(
      ([, name, value]) => [name!, value!.toLowerCase()],
    ),
  )
}

const light = block(':root')
const dark = { ...light, ...block('.dark') }
const palettes = {
  light,
  dark,
  'indigo light': { ...light, ...block(":root[data-brand='indigo']") },
  'indigo dark': { ...dark, ...block(".dark[data-brand='indigo']") },
}

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]
const luminance = ([r, g, b]: Rgb) => {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}
const ratio = (a: Rgb, b: Rgb) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high! + 0.05) / (low! + 0.05)
}
/** A translucent tint (`bg-success/12`) over a surface. */
const tint = (color: Rgb, surface: Rgb, alpha: number): Rgb =>
  color.map((channel, index) =>
    Math.round(channel * alpha + surface[index]! * (1 - alpha)),
  ) as Rgb

// [text token, surface token]
const pairs = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['muted-foreground', 'muted'],
  ['primary', 'background'],
  ['primary', 'card'],
  ['sidebar-foreground', 'sidebar'],
  ['sidebar-primary-foreground', 'sidebar-primary'],
  ['sidebar-accent-foreground', 'sidebar-accent'],
  ...['destructive', 'success', 'warning', 'info'].flatMap((token) => [
    [token, 'background'],
    [token, 'card'],
  ]),
] as const
// Status badges, alerts and highlighted destructive menu items: semantic text on
// its own tint, at the strongest resting tints in use (/15 light, /20 dark).
const tints = ['destructive', 'success', 'warning', 'info', 'primary'] as const

for (const [name, palette] of Object.entries(palettes)) {
  const alpha = name.includes('dark') ? 0.2 : 0.15
  test(`${name} palette: text tokens meet 4.5:1 on their surfaces`, () => {
    const failures: string[] = []
    const check = (label: string, text: Rgb, surface: Rgb) => {
      const value = ratio(text, surface)
      if (value < 4.5) failures.push(`${label} ${value.toFixed(2)}:1`)
    }
    for (const [text, surface] of pairs)
      check(
        `${text} on ${surface}`,
        rgb(palette[text]!),
        rgb(palette[surface]!),
      )
    for (const token of tints)
      for (const surface of ['background', 'card'] as const)
        check(
          `${token} on ${token}/${alpha * 100} over ${surface}`,
          rgb(palette[token]!),
          tint(rgb(palette[token]!), rgb(palette[surface]!), alpha),
        )
    expect(failures).toEqual([])
  })
}
