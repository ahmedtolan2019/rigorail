import { useRef, useState } from 'react'
import {
  Link,
  getRouteApi,
  useNavigate,
  useParams,
} from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type UseFormRegister,
} from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CircleAlert,
  PackagePlus,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { addDays, calendarDay } from '@/shared/lib/day'
import { money, normalizeNumber } from '@/shared/lib/format'
import { parseMoney } from '@/shared/lib/money'
import { Alert, AlertTitle } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DatePicker } from '@/shared/ui/date-picker'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/ui/field'
import { FormActions } from '@/shared/ui/form-actions'
import { Illustration } from '@/shared/ui/illustration'
import { Input } from '@/shared/ui/input'
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from '@/shared/ui/modal'
import { MoneyInput } from '@/shared/ui/money-input'
import {
  DetailSkeleton,
  PageHeader,
  Section,
  backLinkClass,
} from '@/shared/ui/page'
import { RemoteCombobox } from '@/shared/ui/remote-combobox'
import { Failure } from '@/shared/ui/route-feedback'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Spinner } from '@/shared/ui/spinner'
import { Textarea } from '@/shared/ui/textarea'
import { UnsavedChangesGuard } from '@/shared/ui/unsaved-changes'
import { ns } from '../messages'
import { permissions } from '../permissions'
import { useBilingual } from '../bilingual'
import {
  catalogItem,
  detailOptions,
  procurementKeys,
  saveRequisition,
  searchCatalog,
} from '../queries'
import {
  FINANCE_APPROVAL_ABOVE_MINOR,
  approvalLevelsFor,
  inputTotal,
  isEditable,
  resourceOf,
} from '../rules'
import {
  departments,
  requisitionInput,
  sites,
  type CatalogItem,
  type LineInput,
  type Requisition,
  type RequisitionInput,
} from '../schema'

// Shared by /ref/procurement/new and /ref/procurement/$requisitionId/edit.
const listRoute = getRouteApi('/ref/procurement')
export default function RequisitionForm() {
  const { requisitionId } = useParams({ strict: false })
  const { api, session } = useServices()
  const query = useQuery({
    ...detailOptions(api, session.workspace.id, requisitionId ?? ''),
    enabled: Boolean(requisitionId),
  })
  if (requisitionId && query.isPending) return <DetailSkeleton />
  if (requisitionId && query.isError && !query.data)
    return (
      <Failure
        error={query.error}
        retry={() => void query.refetch()}
        layout="page"
      />
    )
  return (
    <AccessBoundary
      action={requisitionId ? permissions.edit : permissions.create}
      resource={query.data && resourceOf(query.data, session.workspace.id)}
    >
      <FormContent key={requisitionId ?? 'new'} record={query.data} />
    </AccessBoundary>
  )
}

const minorText = (minor: number) => (minor / 100).toFixed(2)

function FormContent({ record }: { record?: Requisition }) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const client = useQueryClient()
  const navigate = useNavigate()
  const search = listRoute.useSearch()
  const mobile = useIsMobile()
  const today = calendarDay(Date.now(), services.session.workspace.timeZone)
  const editable = isEditable(record)
  const [baseVersion] = useState(record?.version)
  const [adding, setAdding] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const form = useForm<RequisitionInput>({
    resolver: zodResolver(requisitionInput),
    defaultValues: {
      title: record?.title ?? '',
      site: record?.site ?? 'harbour-hotel',
      department: record?.department ?? 'housekeeping',
      neededBy: record?.neededBy ?? addDays(today, 10),
      justification: record?.justification ?? '',
      lines:
        record?.lines.map((line) => ({
          code: line.code,
          name: line.name,
          unit: line.unit,
          quantity: String(line.quantity),
          price: minorText(line.estimateMinor),
        })) ?? [],
    },
  })
  const lines = useFieldArray({ control: form.control, name: 'lines' })
  const watched = useWatch({ control: form.control, name: 'lines' })
  const total = inputTotal(watched)
  const finance = approvalLevelsFor(total).includes('finance')
  const dirty = form.formState.isDirty
  const errors = form.formState.errors

  const mutation = useMutation({
    mutationFn: (values: RequisitionInput) =>
      saveRequisition(
        services.api,
        {
          title: values.title,
          site: values.site,
          department: values.department,
          neededBy: values.neededBy,
          justification: values.justification,
          lines: values.lines.map((line) => ({
            code: line.code,
            quantity: Number(line.quantity),
            estimateMinor: parseMoney(line.price) ?? 0,
          })),
        },
        record && baseVersion !== undefined
          ? { id: record.id, version: baseVersion }
          : undefined,
      ),
  })
  async function save(values: RequisitionInput) {
    setServerError(null)
    try {
      const result = await mutation.mutateAsync(values)
      form.reset(values)
      await client.invalidateQueries({
        queryKey: procurementKeys.all(services.session.workspace.id),
      })
      toast.success(t('savedDraft', { reference: result.reference }))
      await navigate({
        to: '/ref/procurement/$requisitionId',
        params: { requisitionId: result.id },
        search,
        ignoreBlocker: true,
      })
    } catch (error) {
      setServerError(error)
      if (error instanceof ApiError && error.status === 403)
        void services.refreshSession()
    }
  }
  const locked = !editable || mutation.isPending
  const addLine = (item: CatalogItem, quantity: string, price: string) => {
    const existing = watched.findIndex((line) => line.code === item.code)
    if (existing >= 0) {
      const sum = Number(watched[existing]!.quantity || 0) + Number(quantity)
      form.setValue(`lines.${existing}.quantity`, String(sum), {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      })
    } else
      lines.append(
        { code: item.code, name: item.name, unit: item.unit, quantity, price },
        { shouldFocus: false },
      )
    void form.trigger('lines')
  }
  const addButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={locked}
      onClick={() => setAdding(true)}
      data-guide="ref-procurement.add-line"
    >
      <PackagePlus data-icon="inline-start" />
      {t('addLine')}
    </Button>
  )
  const linesError = errors.lines?.root ?? errors.lines

  return (
    <>
      <Link className={backLinkClass} to="/ref/procurement" search={search}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToList')}
      </Link>
      <PageHeader
        title={
          record
            ? t('editTitle', { reference: record.reference })
            : t('newRequisition')
        }
        screenTitle={record ? record.reference : t('newRequisition')}
        description={t('formHint')}
      />
      <form
        className="flex max-w-4xl flex-col gap-6"
        noValidate
        onSubmit={form.handleSubmit(save)}
      >
        {serverError !== null && <Failure error={serverError} />}
        {Object.keys(errors).length > 0 && (
          <Alert variant="destructive" role="alert">
            <CircleAlert />
            <AlertTitle>{t('formErrors')}</AlertTitle>
          </Alert>
        )}
        <Section title={t('basics')} description={t('basicsHint')}>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.title)}>
              <FieldLabel htmlFor="requisition-title">
                {t('titleField')}
              </FieldLabel>
              <Input
                id="requisition-title"
                data-guide="ref-procurement.title"
                readOnly={locked}
                dir="auto"
                autoComplete="off"
                placeholder={t('titlePlaceholder')}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'title-error' : undefined}
                {...form.register('title')}
              />
              {errors.title && (
                <FieldError id="title-error">{t('titleError')}</FieldError>
              )}
            </Field>
            <div className="grid gap-6 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="requisition-site">{t('site')}</FieldLabel>
                <Controller
                  control={form.control}
                  name="site"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={locked}
                    >
                      <SelectTrigger
                        id="requisition-site"
                        data-guide="ref-procurement.site"
                        className="w-full"
                        onBlur={field.onBlur}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sites.map((site) => (
                          <SelectItem key={site} value={site}>
                            {t(`site_${site}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="requisition-department">
                  {t('department')}
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="department"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={locked}
                    >
                      <SelectTrigger
                        id="requisition-department"
                        className="w-full"
                        onBlur={field.onBlur}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((department) => (
                          <SelectItem key={department} value={department}>
                            {t(`department_${department}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field data-invalid={Boolean(errors.neededBy)}>
                <FieldLabel htmlFor="requisition-needed">
                  {t('neededBy')}
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="neededBy"
                  render={({ field }) => (
                    <DatePicker
                      id="requisition-needed"
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? '')}
                      min={today}
                      disabled={locked}
                      invalid={Boolean(errors.neededBy)}
                    />
                  )}
                />
                {errors.neededBy && (
                  <FieldError>{t('neededByError')}</FieldError>
                )}
              </Field>
            </div>
            <Field data-invalid={Boolean(errors.justification)}>
              <FieldLabel htmlFor="requisition-justification">
                {t('justification')}
              </FieldLabel>
              <Textarea
                id="requisition-justification"
                readOnly={locked}
                dir="auto"
                rows={3}
                placeholder={t('justificationPlaceholder')}
                {...form.register('justification')}
              />
              <FieldDescription>{t('justificationHint')}</FieldDescription>
            </Field>
          </FieldGroup>
        </Section>
        <Section
          title={t('lines')}
          description={t('linesHint')}
          action={lines.fields.length > 0 && addButton}
          flush
          data-guide="ref-procurement.lines"
        >
          {lines.fields.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 pt-2 pb-8 text-center">
              <Illustration name="empty" className="h-28" />
              <p className="font-medium">{t('noLines')}</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {t('noLinesHint')}
              </p>
              {addButton}
            </div>
          ) : mobile ? (
            <ul className="divide-y border-t">
              {lines.fields.map((field, index) => (
                <LineCard
                  key={field.id}
                  index={index}
                  line={field}
                  control={form.control}
                  register={form.register}
                  locked={locked}
                  invalid={errors.lines?.[index]}
                  onRemove={() => lines.remove(index)}
                />
              ))}
            </ul>
          ) : (
            <LineGrid
              fields={lines.fields}
              control={form.control}
              register={form.register}
              locked={locked}
              errors={errors.lines}
              onRemove={(index) => lines.remove(index)}
            />
          )}
          {linesError?.message === 'lines' && (
            <FieldError className="px-4 pb-4 sm:px-5">
              {t('linesError')}
            </FieldError>
          )}
          <div className="flex flex-col gap-2 border-t bg-muted/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 md:rounded-b-xl">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <span data-guide="ref-procurement.approval-hint">
                {t(finance ? 'needsFinance' : 'needsDepartment', {
                  amount: money(FINANCE_APPROVAL_ABOVE_MINOR),
                })}
              </span>
            </p>
            <p className="flex items-baseline justify-between gap-3 sm:justify-end">
              <span className="text-sm text-muted-foreground">
                {t('estimatedTotal')}
              </span>
              <bdi
                className="text-xl font-semibold tabular-nums"
                aria-live="polite"
              >
                {money(total)}
              </bdi>
            </p>
          </div>
        </Section>
        <FormActions
          status={
            dirty && (
              <>
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-warning"
                />
                {t('unsaved')}
              </>
            )
          }
        >
          <Button variant="ghost" asChild className="max-sm:hidden">
            <Link to="/ref/procurement" search={search}>
              {t('cancel')}
            </Link>
          </Button>
          <Button
            type="submit"
            data-guide="ref-procurement.save"
            disabled={locked}
          >
            {mutation.isPending && <Spinner data-icon="inline-start" />}
            {t(mutation.isPending ? 'saving' : 'saveDraft')}
          </Button>
        </FormActions>
      </form>
      <AddLine
        open={adding}
        onOpenChange={setAdding}
        onAdd={(item, quantity, price) => {
          addLine(item, quantity, price)
          setAdding(false)
        }}
      />
      {/* Asks before in-app navigation, browser back or closing the tab. */}
      <UnsavedChangesGuard when={dirty || mutation.isPending} />
    </>
  )
}

type LineErrors = Partial<Record<keyof LineInput, unknown>> | undefined
type FieldRow = LineInput & { id: string }

/** Desktop: one row per line with quantity and estimate edited in place. */
function LineGrid({
  fields,
  control,
  register,
  locked,
  errors,
  onRemove,
}: {
  fields: FieldRow[]
  control: Control<RequisitionInput>
  register: UseFormRegister<RequisitionInput>
  locked: boolean
  errors?: (LineErrors | undefined)[] | object
  onRemove: (index: number) => void
}) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const rowErrors = Array.isArray(errors) ? (errors as LineErrors[]) : []
  return (
    <table className="w-full border-t text-sm">
      <caption className="sr-only">{t('lines')}</caption>
      <thead className="text-xs text-muted-foreground">
        <tr className="border-b">
          <th scope="col" className="px-5 py-2 text-start font-medium">
            {t('item')}
          </th>
          <th scope="col" className="w-28 px-2 py-2 text-start font-medium">
            {t('quantity')}
          </th>
          <th scope="col" className="w-44 px-2 py-2 text-start font-medium">
            {t('unitEstimate')}
          </th>
          <th scope="col" className="w-32 px-2 py-2 text-end font-medium">
            {t('lineTotal')}
          </th>
          <th scope="col" className="w-14 px-2 py-2">
            <span className="sr-only">{t('remove')}</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {fields.map((field, index) => {
          const error = rowErrors[index]
          const label = name(field.name)
          return (
            <tr key={field.id} className="align-top">
              <td className="px-5 py-3">
                <span dir="auto" className="block font-medium">
                  {label}
                </span>
                <span className="text-xs text-muted-foreground">
                  <bdi>{field.code}</bdi> · {t(`unit_${field.unit}`)}
                </span>
              </td>
              <td className="px-2 py-2">
                <Input
                  inputMode="numeric"
                  dir="ltr"
                  readOnly={locked}
                  className="tabular-nums"
                  aria-label={t('quantityOf', { item: label })}
                  aria-invalid={Boolean(error?.quantity)}
                  {...register(`lines.${index}.quantity`)}
                />
              </td>
              <td className="px-2 py-2">
                <MoneyInput
                  readOnly={locked}
                  aria-label={t('estimateOf', { item: label })}
                  aria-invalid={Boolean(error?.price)}
                  {...register(`lines.${index}.price`)}
                />
              </td>
              <td className="px-2 py-3 text-end">
                <LineTotal control={control} index={index} />
              </td>
              <td className="px-2 py-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={locked}
                  onClick={() => onRemove(index)}
                  aria-label={t('removeLine', { item: label })}
                >
                  <Trash2 />
                </Button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** Phone: a card per line, quantity and estimate side by side. */
function LineCard({
  index,
  line,
  control,
  register,
  locked,
  invalid,
  onRemove,
}: {
  index: number
  line: FieldRow
  control: Control<RequisitionInput>
  register: UseFormRegister<RequisitionInput>
  locked: boolean
  invalid?: LineErrors
  onRemove: () => void
}) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const label = name(line.name)
  return (
    <li className="grid gap-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p dir="auto" className="font-medium leading-snug">
            {label}
          </p>
          <p className="text-xs text-muted-foreground">
            <bdi>{line.code}</bdi> · {t(`unit_${line.unit}`)}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-me-2 -mt-1 size-11 shrink-0"
          disabled={locked}
          onClick={onRemove}
          aria-label={t('removeLine', { item: label })}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
        <Field data-invalid={Boolean(invalid?.quantity)}>
          <FieldLabel htmlFor={`line-${line.id}-quantity`} className="text-xs">
            {t('quantity')}
          </FieldLabel>
          <Input
            id={`line-${line.id}-quantity`}
            inputMode="numeric"
            dir="ltr"
            readOnly={locked}
            className="h-11 tabular-nums"
            aria-invalid={Boolean(invalid?.quantity)}
            {...register(`lines.${index}.quantity`)}
          />
        </Field>
        <Field data-invalid={Boolean(invalid?.price)}>
          <FieldLabel htmlFor={`line-${line.id}-price`} className="text-xs">
            {t('unitEstimate')}
          </FieldLabel>
          <MoneyInput
            id={`line-${line.id}-price`}
            readOnly={locked}
            className="h-11"
            aria-invalid={Boolean(invalid?.price)}
            {...register(`lines.${index}.price`)}
          />
        </Field>
      </div>
      <p className="flex justify-between text-sm">
        <span className="text-muted-foreground">{t('lineTotal')}</span>
        <LineTotal control={control} index={index} />
      </p>
    </li>
  )
}

function LineTotal({
  control,
  index,
}: {
  control: Control<RequisitionInput>
  index: number
}) {
  const line = useWatch({ control, name: `lines.${index}` })
  return (
    <bdi className="font-medium tabular-nums">
      {money(line ? inputTotal([line]) : 0)}
    </bdi>
  )
}

/** Picks a catalog item with server search, then its quantity and estimate. */
function AddLine({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (item: CatalogItem, quantity: string, price: string) => void
}) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const name = useBilingual()
  const [item, setItem] = useState<CatalogItem | null>(null)
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('')
  const [tried, setTried] = useState(false)
  // Each opening starts clean.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setItem(null)
      setQuantity('1')
      setPrice('')
      setTried(false)
    }
  }
  const quantityOk = /^\d{1,5}$/.test(quantity) && Number(quantity) > 0
  const priceOk = (parseMoney(price) ?? 0) > 0
  // Items seen in search results, so a picked code resolves to its catalog entry.
  const found = useRef(new Map<string, CatalogItem>()).current
  const toOption = (entry: CatalogItem) => {
    found.set(entry.code, entry)
    return {
      value: entry.code,
      label: name(entry.name),
      description: `${entry.code} · ${t(`unit_${entry.unit}`)} · ${money(entry.typicalMinor)}`,
    }
  }
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{t('addLine')}</ModalTitle>
          <ModalDescription>{t('addLineHint')}</ModalDescription>
        </ModalHeader>
        <form
          className="grid gap-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setTried(true)
            if (item && quantityOk && priceOk) onAdd(item, quantity, price)
          }}
        >
          <Field data-invalid={tried && !item}>
            {/* The label opens the picker, so presenter cycles can target it.
                Only an empty picker is a target: a sheet still closing after
                "Add" must not count as the next one being open. */}
            {item ? (
              <FieldLabel htmlFor="line-item">{t('item')}</FieldLabel>
            ) : (
              <FieldLabel
                htmlFor="line-item"
                data-guide="ref-procurement.line-item"
              >
                {t('item')}
              </FieldLabel>
            )}
            <RemoteCombobox
              id="line-item"
              value={item?.code ?? null}
              invalid={tried && !item}
              onChange={(code) => {
                const entry = code ? (found.get(code) ?? null) : null
                setItem(entry)
                if (entry) setPrice(minorText(entry.typicalMinor))
              }}
              queryKey={procurementKeys.catalog(services.session.workspace.id)}
              search={async (query, signal) => {
                const result = await searchCatalog(services.api, query, signal)
                return {
                  options: result.items.map(toOption),
                  total: result.total,
                }
              }}
              lookup={async (code, signal) =>
                toOption(await catalogItem(services.api, code, signal))
              }
              placeholder={t('itemPlaceholder')}
              searchPlaceholder={t('itemSearch')}
              emptyText={t('itemNone')}
            />
            {tried && !item && <FieldError>{t('itemError')}</FieldError>}
          </Field>
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4">
            <Field data-invalid={tried && !quantityOk}>
              <FieldLabel htmlFor="line-quantity">
                {item ? t(`unitCount_${item.unit}`) : t('quantity')}
              </FieldLabel>
              <Input
                id="line-quantity"
                data-guide="ref-procurement.line-quantity"
                inputMode="numeric"
                dir="ltr"
                className="tabular-nums"
                value={quantity}
                aria-invalid={tried && !quantityOk}
                onChange={(event) =>
                  setQuantity(normalizeNumber(event.target.value))
                }
              />
            </Field>
            <Field data-invalid={tried && !priceOk}>
              <FieldLabel htmlFor="line-price">{t('unitEstimate')}</FieldLabel>
              <MoneyInput
                id="line-price"
                value={price}
                aria-invalid={tried && !priceOk}
                onChange={(event) => setPrice(event.target.value)}
              />
            </Field>
          </div>
          {tried && (!quantityOk || !priceOk) && (
            <FieldError>{t('lineError')}</FieldError>
          )}
          {item && quantityOk && priceOk && (
            <p className="flex justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <span className="text-muted-foreground">{t('lineTotal')}</span>
              <bdi className="font-semibold tabular-nums">
                {money(Number(quantity) * (parseMoney(price) ?? 0))}
              </bdi>
            </p>
          )}
          <ModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" data-guide="ref-procurement.line-add">
              <PackagePlus data-icon="inline-start" />
              {t('addToRequisition')}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  )
}
