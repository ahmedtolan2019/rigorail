# Porting to Expo

A guide for an agent building a native app (Expo, React Native) next to this one.
The template ships no native code and no native dependencies. Instead, it keeps
the business core in plain TypeScript that a native app copies unchanged, and it
names a native counterpart for every web pattern. Build the native app as a
separate project that mimics this one screen by screen.

## What to copy unchanged

A file is portable by its path. `npm run check:architecture` enforces it:

- A portable file is `.ts`, never `.tsx`.
- It imports only other portable files and these packages: `zod`,
  `@tanstack/react-query`, `i18next`, `date-fns`, `zustand`, `clsx`,
  `tailwind-merge`. The list lives in `scripts/architecture-rules.mjs`.
- It never references a browser global: `document`, `window`, `localStorage`,
  `sessionStorage`, `navigator`, `location`, `history`, `matchMedia`,
  `BroadcastChannel`, `indexedDB` or `HTMLElement`. Types count too, because the
  copied file must still typecheck.

The portable paths:

| Path                                                                                             | What it holds                                                    |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `modules/*/schema.ts`                                                                            | Zod records, inputs, list search, money helpers                  |
| `modules/*/queries.ts`                                                                           | Query keys, query options and mutations over `ApiClient`         |
| `modules/*/rules.ts`                                                                             | Business decisions: next action, editability, save preconditions |
| `modules/*/permissions.ts`                                                                       | Permission ids and definitions                                   |
| `modules/*/{i18n,messages,permission-labels}.ts`                                                 | English and Arabic dictionaries                                  |
| `modules/*/presenter.ts`                                                                         | Presenter notes and cycles (drive an in-app tour)                |
| `modules/*/paths.ts`, `modules/*/domain/**`                                                      | Plain values and domain logic                                    |
| `shared/api/{client,contract,error-feedback,openapi.gen,services-model}.ts`                      | `ApiClient`, the API contract, error categories, `Services` type |
| `shared/auth/model.ts`, `shared/capabilities/model.ts`                                           | Session, grants, `AuthorizationAdapter`, capabilities            |
| `shared/uploads/model.ts`, `shared/realtime/events.ts`, `shared/data-table/saved-views-model.ts` | Upload contract, realtime events, saved views                    |
| `shared/config/**`, `shared/lib/**`, `shared/presenter/**`                                       | Business configuration, formatting, date ranges, presenter model |
| `shared/i18n/{core,common,formatter}.ts`                                                         | The i18next instance, shared strings, bidi formatter             |
| `app/demo/**`                                                                                    | The offline demo backend: transport, domain handlers, demo kit   |

Print the exact current list with `node scripts/architecture.mjs --portable`.
Everything else is web-only: every `.tsx`, every `hooks.ts` (the React side of a
shared folder, such as `shared/config/hooks.ts`), `modules/*/{routes,public}.ts`,
`shared/ui/**`, `shared/data-table/**` (except the saved views model),
`shared/hooks/**`, `shared/i18n/web.ts`, `shared/preferences/**`,
`shared/theme/**`, `shared/routing/**`, `shared/shortcuts/**` and `app/**`
except the demo backend.

Every other `.ts` file under `modules/` must say which side it is on: either a
portable name above, a web-only role (`routes.ts`, `public.ts`, `*.check.ts`) or a
first line `// Web-only: <reason>`. The audit fails on an unclassified file, so a
new helper is never silently left out of the portable core.

The rule for new code is the same on both platforms: pages render; rules and
queries decide. A decision that lives in a `.tsx` page has to be rewritten for
native, so move it into `rules.ts` with a unit test.

## Decide these first

- **Session auth.** The web client sends `credentials: 'include'` and relies on an
  HttpOnly session cookie. Native apps need a token flow (for example OAuth with
  PKCE and a refresh token in SecureStore). Agree it with the backend before
  building screens, then give `ApiClient` a transport that adds the token.
- **Right-to-left.** The web sets `<html dir>` in `shared/i18n/web.ts`. Native uses
  `I18nManager.forceRTL` and needs an app reload after switching language. Write a
  `native.ts` binding next to `core.ts` that does this and stores the language in
  AsyncStorage.
- **Intl on Hermes.** `shared/lib/format.ts` uses `Intl.NumberFormat` (currency,
  compact notation, `formatToParts`), `Intl.DateTimeFormat` with `timeZone` and
  `Intl.RelativeTimeFormat`. Check each on the target Hermes version with Arabic
  and English before relying on it; add a polyfill only for what fails.
- **Demo data.** The demo backend (`app/demo/**`) is portable: it answers
  `Request` objects with `Response` objects (`Response.json`) and receives its
  storage as a `KeyValueStore` (`app/demo/kit/storage.ts`). Give it a synchronous
  cache over AsyncStorage or MMKV, check that the native runtime provides
  `Request`, `Response` and `URL`, and the same offline demo runs on the phone.
- **Uploads.** `Uploader` takes a web `File`. A native picker returns a URI;
  adapt it to a `Blob` in the native uploader and keep the same ticket contract.

## Web pattern to native pattern

| Web (this template)                                            | Native (Expo)                                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Routes in `modules/*/routes.ts` with `validateSearch`          | Expo Router files; validate `useLocalSearchParams()` with the same zod schema     |
| Phone tab bar and More sheet (`app/phone-shell.tsx`)           | A `(tabs)` layout; overflow items in a More tab or sheet                          |
| Stack header with back (`useScreen`)                           | `Stack` screen options: `title`, `headerRight` for the actions menu               |
| `Modal` (a bottom sheet on phones)                             | A bottom sheet, or a screen with `presentation: 'formSheet'`                      |
| `ActionMenu` (an action sheet on phones)                       | `ActionSheetIOS` or an action sheet component                                     |
| `ConfirmAction`                                                | A confirm sheet, or `Alert.alert` with a destructive button                       |
| `DataTable` with `mobileCard`                                  | `FlatList` or FlashList with the card as `renderItem`                             |
| Pagination and rows per page                                   | The same query options through `useInfiniteQuery`, loading more on `onEndReached` |
| `FormActions` save bar above the keyboard                      | A footer in `KeyboardAvoidingView`                                                |
| React Hook Form with `zodResolver`                             | Unchanged; the same schemas and resolvers                                         |
| Tokens in `src/index.css` (light, dark, brands)                | A NativeWind theme or a typed theme object with the same names and values         |
| Toasts (`sonner`)                                              | A native toast                                                                    |
| `FileUpload`                                                   | Document or image picker feeding the same `Uploader` contract                     |
| Excel export and print                                         | Generate the file and hand it to the share sheet; `expo-print` for printing       |
| `data-guide` attributes                                        | `testID`                                                                          |
| Presenter notes and cycles (`modules/*/presenter.ts`)          | The same metadata driving an in-app tour                                          |
| Skeletons that mirror the layout; spinners only inside buttons | Same rule                                                                         |

## Order of work

1. Copy the portable files and their packages, then typecheck them alone.
2. Write the native i18n binding and the auth transport.
3. Build the shell: tabs, stacks, the More screen.
4. Port one module end to end (requests): list, detail, form, using its `rules.ts`
   and `queries.ts` unchanged.
5. Port the remaining modules the same way.
