import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '@/shared/api/client'
import type { Attachment } from '@/shared/uploads/model'
import {
  caseFileSchema,
  catalogSchema,
  fileListSchema,
  toFileQuery,
  type FileSearch,
  type NoteInput,
  type VisitInput,
} from './schema'

const base = '/ref/case-files'
const one = (id: string) => `${base}/${encodeURIComponent(id)}`

export const caseFileKeys = {
  all: (scope: string) => ['ref-case-file', scope] as const,
  list: (scope: string, search: FileSearch) =>
    ['ref-case-file', scope, 'list', search] as const,
  file: (scope: string, id: string) =>
    ['ref-case-file', scope, 'file', id] as const,
  catalog: (scope: string) => ['ref-case-file', scope, 'catalog'] as const,
}

export const listOptions = (
  api: ApiClient,
  scope: string,
  search: FileSearch,
) =>
  queryOptions({
    queryKey: caseFileKeys.list(scope, search),
    queryFn: ({ signal }) =>
      api.request(`${base}?${toFileQuery(search)}`, fileListSchema, { signal }),
  })
export const fileOptions = (api: ApiClient, scope: string, id: string) =>
  queryOptions({
    queryKey: caseFileKeys.file(scope, id),
    queryFn: ({ signal }) => api.request(one(id), caseFileSchema, { signal }),
  })
/** Technicians and the parts price list change rarely; keep them for 10 minutes. */
export const catalogOptions = (api: ApiClient, scope: string) =>
  queryOptions({
    queryKey: caseFileKeys.catalog(scope),
    queryFn: ({ signal }) =>
      api.request(`${base}/catalog`, catalogSchema, { signal }),
    staleTime: 600_000,
  })

/** Records a visit; the file comes back with the visit, new status and follow-up. */
export const recordVisit = (api: ApiClient, id: string, input: VisitInput) =>
  api.request(`${one(id)}/visits`, caseFileSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  })
export const addNote = (api: ApiClient, id: string, input: NoteInput) =>
  api.request(`${one(id)}/notes`, caseFileSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  })
/** Attaches a finished upload to the file. */
export const attachFile = (api: ApiClient, id: string, upload: Attachment) =>
  api.request(`${one(id)}/attachments`, caseFileSchema, {
    method: 'POST',
    body: JSON.stringify(upload),
  })
export const removeFile = (api: ApiClient, id: string, attachmentId: string) =>
  api.request(
    `${one(id)}/attachments/${encodeURIComponent(attachmentId)}`,
    caseFileSchema,
    { method: 'DELETE' },
  )
