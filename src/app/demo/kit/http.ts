import type { z } from 'zod'

/** A JSON response, as the real backend sends it. */
export const json = (body: unknown, status = 200) =>
  Response.json(body, { status })

/** No content (204), for deletes and commands without a body. */
export const empty = () => new Response(null, { status: 204 })

/**
 * The error shape of the API contract (`docs/backend-contract.md`): a message for
 * logs, a stable `code` the UI maps to copy, and optional field errors.
 */
export const fail = (
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) => json({ message, code, ...(fields ? { fields } : {}) }, status)

export const notFound = () => fail(404, 'not_found', 'Not found.')
export const forbidden = () =>
  fail(403, 'forbidden', 'Your current access does not allow this action.')

/**
 * Reads and validates a JSON body. Returns the data, or a 400 response with field
 * errors that the handler returns as is.
 */
export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { error: Response }> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return { error: fail(400, 'invalid', 'The request body is not JSON.') }
  }
  const parsed = schema.safeParse(body)
  if (parsed.success) return { data: parsed.data }
  const fields: Record<string, string> = {}
  for (const issue of parsed.error.issues)
    fields[issue.path.join('.') || 'body'] ??= issue.message
  return { error: fail(400, 'invalid', 'Some fields need attention.', fields) }
}

/** Simulated network latency that stops as soon as the request is cancelled. */
export function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}
