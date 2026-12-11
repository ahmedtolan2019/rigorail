/**
 * The reference dev server that Playwright starts next to the plain one
 * (playwright.config.ts). Only it registers the deep reference modules
 * (src/app/reference.ts); use it with `test.use({ baseURL: referenceURL })`.
 */
export const referenceURL = 'http://127.0.0.1:4174'
