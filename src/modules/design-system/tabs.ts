// Web-only: tabs of the builder reference screen; never part of a product or a native app.
export const designSystemTabs = [
  'foundations',
  'components',
  'patterns',
  'illustrations',
  'catalog',
] as const
export type DesignSystemTab = (typeof designSystemTabs)[number]
