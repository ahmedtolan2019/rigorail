import { z } from 'zod'

/**
 * Free-text search kept in the URL (`?q=`). The router parses `?q=1042` as a
 * number, so references, codes and phone numbers typed or shared as links are
 * turned back into text instead of being dropped.
 */
export const searchText = z
  .preprocess(
    (value) => (typeof value === 'number' ? String(value) : (value ?? '')),
    z.string().trim().max(120),
  )
  .catch('')
