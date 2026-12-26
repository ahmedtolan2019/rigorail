// Drives the real UI with synthetic events, the way a person would. Radix listens
// to pointer events, so clicks send the full pointer and mouse sequence.

export interface DriveOptions {
  /** Skip typing and animation delays (self-check, reduced motion). */
  instant?: boolean
  /** Stops waiting early when the cycle is paused or stopped. */
  signal?: AbortSignal
}

export class DriveError extends Error {}

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })

/** Polls `find` until it returns a value; throws a DriveError after `timeout` ms. */
export async function waitFor<T>(
  find: () => T | null | undefined | false,
  {
    timeout = 5000,
    signal,
    message = 'Timed out',
  }: {
    timeout?: number
    signal?: AbortSignal
    message?: string
  } = {},
): Promise<T> {
  const end = Date.now() + timeout
  for (;;) {
    const value = find()
    if (value) return value
    if (Date.now() > end) throw new DriveError(message)
    await delay(50, signal)
  }
}

export function isVisible(element: Element) {
  return (
    element.isConnected &&
    element.getClientRects().length > 0 &&
    !element.closest('[inert],[hidden]')
  )
}

export function isEnabled(element: Element) {
  return (
    !element.matches(':disabled') &&
    element.getAttribute('aria-disabled') !== 'true' &&
    !element.hasAttribute('data-disabled')
  )
}

function center(element: Element) {
  const rect = element.getBoundingClientRect()
  return {
    clientX: Math.round(rect.left + rect.width / 2),
    clientY: Math.round(rect.top + rect.height / 2),
  }
}

function pointer(type: string, element: Element, buttons: number) {
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: 0,
    buttons,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    ...center(element),
  }
  if (typeof PointerEvent === 'function') return new PointerEvent(type, init)
  // Older test DOMs: a MouseEvent carrying the pointer fields Radix reads.
  const event = new MouseEvent(type, init)
  for (const key of ['pointerId', 'pointerType', 'isPrimary'] as const)
    Object.defineProperty(event, key, { value: init[key] })
  return event
}

function mouse(type: string, element: Element, buttons: number) {
  return new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: 0,
    buttons,
    ...center(element),
  })
}

/** pointerdown, mousedown, pointerup, mouseup, click: what Radix and React expect. */
export function click(element: Element) {
  element.dispatchEvent(pointer('pointermove', element, 0))
  element.dispatchEvent(pointer('pointerdown', element, 1))
  element.dispatchEvent(mouse('mousedown', element, 1))
  element.dispatchEvent(pointer('pointerup', element, 0))
  element.dispatchEvent(mouse('mouseup', element, 0))
  // HTMLElement.click() also runs activation behavior (form submit, links).
  if (element instanceof HTMLElement) element.click()
  else element.dispatchEvent(mouse('click', element, 0))
}

function editable(element: Element) {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  )
    return element
  const inner = element.querySelector('input, textarea')
  if (inner instanceof HTMLInputElement || inner instanceof HTMLTextAreaElement)
    return inner
  throw new DriveError('The target is not a text field')
}

function setValue(
  field: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  // The prototype setter bypasses React's value tracking, so the input event counts.
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Types `value` into a text field character by character (instantly when asked). */
export async function fill(
  element: Element,
  value: string,
  { instant, signal }: DriveOptions = {},
) {
  const field = editable(element)
  if (field.readOnly || field.disabled)
    throw new DriveError('The text field is read-only')
  if (instant) {
    setValue(field, value)
  } else {
    setValue(field, '')
    for (let index = 1; index <= value.length; index++) {
      await delay(28, signal)
      setValue(field, value.slice(0, index))
    }
  }
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

const normalize = (text: string | null) =>
  (text ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase()

function findOption(text: string) {
  const options = [...document.querySelectorAll('[role="option"]')].filter(
    isVisible,
  )
  const wanted = normalize(text)
  return (
    options.find((option) => normalize(option.textContent) === wanted) ??
    options.find((option) => normalize(option.textContent).includes(wanted))
  )
}

/** Opens the picker behind `trigger` and picks the option with visible `text`. */
export async function choose(
  trigger: Element,
  text: string,
  { signal }: DriveOptions = {},
) {
  click(trigger)
  const option = await waitFor(() => findOption(text), {
    timeout: 3000,
    signal,
    message: `Option "${text}" did not appear`,
  })
  click(option)
  const closed = () => !option.isConnected || !isVisible(option)
  try {
    await waitFor(closed, { timeout: 600, signal })
  } catch (error) {
    if (!(error instanceof DriveError)) throw error
    // Radix Select ignores a pointer release right where it opened (the selected
    // item sits over the trigger); the keyboard path picks the same item.
    option.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(closed, {
      timeout: 1500,
      signal,
      message: `Option "${text}" could not be picked`,
    })
  }
}
