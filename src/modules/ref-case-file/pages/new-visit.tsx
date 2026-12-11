import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  Minus,
  Pencil,
  Plus,
  RotateCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { ApiError } from '@/shared/api/client'
import { AccessBoundary } from '@/shared/auth/access'
import { money } from '@/shared/lib/format'
import { parseMoney } from '@/shared/lib/money'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { DatePicker } from '@/shared/ui/date-picker'
import { DescriptionList } from '@/shared/ui/description-list'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shared/ui/field'
import { FormActions } from '@/shared/ui/form-actions'
import { MoneyInput } from '@/shared/ui/money-input'
import {
  DetailSkeleton,
  PageHeader,
  Section,
  backLinkClass,
} from '@/shared/ui/page'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Failure } from '@/shared/ui/route-feedback'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Spinner } from '@/shared/ui/spinner'
import { Stepper, type StepState } from '@/shared/ui/stepper'
import { Textarea } from '@/shared/ui/textarea'
import { UnsavedChangesGuard } from '@/shared/ui/unsaved-changes'
import { permissions } from '../permissions'
import {
  caseFileKeys,
  catalogOptions,
  fileOptions,
  recordVisit,
} from '../queries'
import {
  canRecordVisit,
  emptyVisitDraft,
  firstInvalidStep,
  isUnderWarranty,
  needsFollowUp,
  stepErrors,
  suggestedFollowUp,
  toVisitInput,
  visitCharges,
  visitSteps,
  type VisitDraft,
  type VisitErrors,
  type VisitStep,
} from '../rules'
import {
  findings,
  visitOutcomes,
  visitReasons,
  type CaseFile,
  type Catalog,
  type Plan,
} from '../schema'
import { ns } from '../messages'
import { OutcomeBadge } from '../presentation'
import { equipmentIcons, shortDay, today, useBilingual } from '../display'

const route = getRouteApi('/ref/case-files/$fileId/visits/new')

export default function NewVisitPage() {
  return (
    <AccessBoundary action={permissions.recordVisit}>
      <NewVisit />
    </AccessBoundary>
  )
}

function NewVisit() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const { fileId } = route.useParams()
  const search = route.useSearch()
  const scope = services.session.workspace.id
  const file = useQuery(fileOptions(services.api, scope, fileId))
  const catalog = useQuery(catalogOptions(services.api, scope))
  if (file.isPending || catalog.isPending) return <DetailSkeleton />
  if (file.isError || catalog.isError)
    return (
      <Failure
        error={file.error ?? catalog.error}
        retry={() => {
          void file.refetch()
          void catalog.refetch()
        }}
        layout="page"
      />
    )
  const back = (
    <Link
      className={backLinkClass}
      to="/ref/case-files/$fileId"
      params={{ fileId }}
      search={search}
    >
      <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
      <bdi>{file.data.customer}</bdi>
    </Link>
  )
  if (!canRecordVisit(file.data))
    return (
      <>
        {back}
        <PageHeader title={t('newVisit')} />
        <p className="flex items-center gap-2 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          <Lock aria-hidden="true" className="size-4" />
          {t('closedNoVisit')}
        </p>
      </>
    )
  return (
    <>
      {back}
      <Wizard file={file.data} catalog={catalog.data} />
    </>
  )
}

function Wizard({ file, catalog }: { file: CaseFile; catalog: Catalog }) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const client = useQueryClient()
  const navigate = route.useNavigate()
  const search = route.useSearch()
  const scope = services.session.workspace.id
  const [draft, setDraft] = useState<VisitDraft>(() => emptyVisitDraft(file))
  const [step, setStep] = useState<VisitStep>('reason')
  // Errors show once the person tried to leave a step, not while they type.
  const [checked, setChecked] = useState<Set<VisitStep>>(() => new Set())
  // The furthest step reached; steps up to it stay reachable from the stepper.
  const [reached, setReached] = useState(0)
  const day = today()
  const index = visitSteps.indexOf(step)
  const errors: VisitErrors = checked.has(step)
    ? stepErrors(step, draft, day)
    : {}
  const dirty = JSON.stringify(draft) !== JSON.stringify(emptyVisitDraft(file))
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  // Moving between steps puts focus on the new step's heading for screen readers.
  useEffect(() => {
    if (moved.current) heading.current?.focus()
    moved.current = true
  }, [step])
  const change = (patch: Partial<VisitDraft>) =>
    setDraft((current) => ({ ...current, ...patch }))
  const go = (next: VisitStep) => {
    setStep(next)
    setReached((current) => Math.max(current, visitSteps.indexOf(next)))
    window.scrollTo({ top: 0 })
  }
  const mutation = useMutation({
    mutationFn: () =>
      recordVisit(services.api, file.id, toVisitInput(draft, file.version)),
    onSuccess: async (next) => {
      client.setQueryData(caseFileKeys.file(scope, file.id), next)
      await client.invalidateQueries({
        queryKey: caseFileKeys.all(scope),
        refetchType: 'none',
      })
      toast.success(
        t('visitSaved', { reference: next.visits[0]?.reference ?? '' }),
      )
      await navigate({
        to: '/ref/case-files/$fileId',
        params: { fileId: file.id },
        search,
        ignoreBlocker: true,
      })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        void services.refreshSession()
    },
  })
  const next = () => {
    const problems = stepErrors(step, draft, day)
    setChecked((current) => new Set(current).add(step))
    if (Object.keys(problems).length > 0) {
      // Focus the first field that needs attention.
      // A radio group focuses its first choice; centered, clear of sticky bars.
      requestAnimationFrame(() => {
        const invalid = document.querySelector<HTMLElement>(
          '[data-step-panel] [aria-invalid="true"]',
        )
        const field =
          invalid?.getAttribute('role') === 'radiogroup'
            ? invalid.querySelector<HTMLElement>('[role="radio"]')
            : invalid
        field?.focus({ preventScroll: true })
        field?.scrollIntoView({ block: 'center' })
      })
      return
    }
    go(visitSteps[index + 1]!)
  }
  const save = () => {
    const invalid = firstInvalidStep(draft, day)
    if (invalid) {
      setChecked(new Set(visitSteps))
      go(invalid)
      return
    }
    mutation.mutate()
  }
  const stepState = (item: VisitStep, position: number): StepState => {
    if (item === step) return 'current'
    if (position > reached) return 'upcoming'
    if (checked.has(item) && Object.keys(stepErrors(item, draft, day)).length)
      return 'blocked'
    return position < index || position <= reached ? 'done' : 'upcoming'
  }
  const unit = file.equipment.find((item) => item.id === draft.equipmentId)
  const partPrice = (partId: string) =>
    catalog.parts.find((part) => part.id === partId)?.unitMinor ?? 0
  const charges = visitCharges({
    parts: draft.parts.map((part) => ({
      quantity: part.quantity,
      unitMinor: partPrice(part.partId),
    })),
    laborMinor: parseMoney(draft.labor) ?? 0,
    reason: draft.reason,
    underWarranty: isUnderWarranty(unit, day),
    plan: file.plan,
  })
  const conflict =
    mutation.error instanceof ApiError && mutation.error.status === 409

  return (
    <>
      <PageHeader
        title={t('newVisitFor', { name: file.customer })}
        screenTitle={t('newVisit')}
        description={t(`stepHint_${step}`)}
      />
      <div className="mb-5 max-w-3xl max-sm:hidden">
        <Stepper
          label={t('wizardLabel')}
          onSelect={(position) => go(visitSteps[position]!)}
          steps={visitSteps.map((item, position) => ({
            label: t(`step_${item}`),
            state: stepState(item, position),
          }))}
        />
      </div>
      {/* Phones: one line and a bar instead of five stacked steps. */}
      <div className="mb-4 grid max-w-3xl gap-2 sm:hidden">
        <p className="flex items-center justify-between text-sm">
          <span className="font-medium">{t(`step_${step}`)}</span>
          <span className="text-muted-foreground">
            {t('stepOf', { current: index + 1, total: visitSteps.length })}
          </span>
        </p>
        <span
          aria-hidden="true"
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${((index + 1) / visitSteps.length) * 100}%` }}
          />
        </span>
      </div>
      <form
        noValidate
        className="flex max-w-3xl flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault()
          if (step === 'review') save()
          else next()
        }}
      >
        <div data-step-panel className="grid gap-6">
          <h2 ref={heading} tabIndex={-1} className="sr-only">
            {t(`step_${step}`)}
          </h2>
          {step === 'reason' && (
            <ReasonStep
              file={file}
              catalog={catalog}
              draft={draft}
              errors={errors}
              change={change}
            />
          )}
          {step === 'findings' && (
            <FindingsStep draft={draft} errors={errors} change={change} />
          )}
          {step === 'work' && (
            <WorkStep
              catalog={catalog}
              draft={draft}
              errors={errors}
              change={change}
              charges={charges}
              plan={file.plan}
            />
          )}
          {step === 'outcome' && (
            <OutcomeStep draft={draft} errors={errors} change={change} />
          )}
          {step === 'review' && (
            <Review
              file={file}
              catalog={catalog}
              draft={draft}
              charges={charges}
              onEdit={go}
            />
          )}
        </div>
        {mutation.isError && (
          <div className="flex flex-col gap-3">
            {conflict ? (
              <p role="alert" className="text-sm text-destructive">
                {t('stale')}
              </p>
            ) : (
              <Failure error={mutation.error} />
            )}
            {conflict && (
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => {
                  mutation.reset()
                  void client.invalidateQueries({
                    queryKey: caseFileKeys.file(scope, file.id),
                  })
                }}
              >
                <RotateCw data-icon="inline-start" />
                {t('reload')}
              </Button>
            )}
          </div>
        )}
        <FormActions
          status={
            step === 'review' ? (
              <>
                <Check aria-hidden="true" className="size-4 text-success" />
                {t('reviewReady')}
              </>
            ) : (
              dirty && (
                <>
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-warning"
                  />
                  <span className="max-sm:sr-only">{t('unsavedLabel')}</span>
                </>
              )
            )
          }
        >
          {index > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="h-10"
              onClick={() => go(visitSteps[index - 1]!)}
              disabled={mutation.isPending}
            >
              <ArrowLeft data-icon="inline-start" className="rtl:rotate-180" />
              {t('previous')}
            </Button>
          )}
          {step === 'review' ? (
            <Button
              type="submit"
              className="h-10"
              data-guide="ref-case-file.save-visit"
              disabled={mutation.isPending}
            >
              {mutation.isPending && <Spinner data-icon="inline-start" />}
              {t(mutation.isPending ? 'saving' : 'saveVisit')}
            </Button>
          ) : (
            <Button
              type="submit"
              className="h-10"
              data-guide="ref-case-file.next"
            >
              {t('next')}
              <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
            </Button>
          )}
        </FormActions>
      </form>
      <UnsavedChangesGuard when={dirty || mutation.isPending} />
    </>
  )
}

interface StepProps {
  draft: VisitDraft
  errors: VisitErrors
  change: (patch: Partial<VisitDraft>) => void
}

/** A large tappable choice: the whole tile selects, not only the small dot. */
function ChoiceTile({
  id,
  value,
  'data-guide': guide,
  title,
  hint,
  icon,
  selected,
}: {
  id: string
  value: string
  'data-guide': string
  title: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  selected: boolean
}) {
  return (
    <label
      htmlFor={id}
      data-guide={guide}
      className={cn(
        'flex min-h-12 cursor-pointer gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-accent/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
        hint ? 'items-start' : 'items-center',
        selected && 'border-primary bg-primary/5',
      )}
    >
      <RadioGroupItem id={id} value={value} className={cn(hint && 'mt-0.5')} />
      {icon}
      <span className="grid min-w-0 gap-0.5">
        <span className="text-sm leading-snug font-medium">{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )
}

function ReasonStep({
  file,
  catalog,
  draft,
  errors,
  change,
}: StepProps & { file: CaseFile; catalog: Catalog }) {
  const { t } = useTranslation(ns)
  const day = today()
  return (
    <Section title={t('visitBasics')}>
      <div className="grid gap-6">
        <FieldSet data-invalid={Boolean(errors.reason)}>
          <FieldLegend variant="label">{t('reason')}</FieldLegend>
          <RadioGroup
            value={draft.reason}
            onValueChange={(reason) =>
              change({ reason: reason as VisitDraft['reason'] })
            }
            aria-invalid={Boolean(errors.reason)}
            className="grid gap-2 sm:grid-cols-3"
          >
            {visitReasons.map((reason) => (
              <ChoiceTile
                key={reason}
                id={`visit-reason-${reason}`}
                value={reason}
                data-guide="ref-case-file.reason"
                title={t(`reason_${reason}`)}
                selected={draft.reason === reason}
              />
            ))}
          </RadioGroup>
          {errors.reason && (
            <FieldError>{t(`error_${errors.reason}`)}</FieldError>
          )}
        </FieldSet>
        <FieldSet data-invalid={Boolean(errors.equipmentId)}>
          <FieldLegend variant="label">{t('whichUnit')}</FieldLegend>
          <RadioGroup
            value={draft.equipmentId}
            onValueChange={(equipmentId) => change({ equipmentId })}
            aria-invalid={Boolean(errors.equipmentId)}
            className="grid gap-2 sm:grid-cols-2"
          >
            {file.equipment.map((unit) => {
              const Icon = equipmentIcons[unit.kind]
              const covered = isUnderWarranty(unit, day)
              return (
                <ChoiceTile
                  key={unit.id}
                  id={`visit-unit-${unit.id}`}
                  value={unit.id}
                  data-guide="ref-case-file.unit"
                  selected={draft.equipmentId === unit.id}
                  icon={
                    <Icon
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    />
                  }
                  title={t(`kind_${unit.kind}`)}
                  hint={
                    <>
                      <bdi>
                        {unit.brand} {unit.model}
                      </bdi>
                      {covered && (
                        <span className="ms-1.5 inline-flex items-center gap-1 text-success">
                          <ShieldCheck aria-hidden="true" className="size-3" />
                          {t('underWarranty')}
                        </span>
                      )}
                    </>
                  }
                />
              )
            })}
          </RadioGroup>
          {errors.equipmentId && (
            <FieldError>{t(`error_${errors.equipmentId}`)}</FieldError>
          )}
        </FieldSet>
        <Field data-invalid={Boolean(errors.technician)}>
          <FieldLabel htmlFor="visit-technician">{t('technician')}</FieldLabel>
          <Select
            value={draft.technician}
            onValueChange={(technician) => change({ technician })}
          >
            <SelectTrigger
              id="visit-technician"
              data-guide="ref-case-file.technician"
              className="w-full sm:max-w-80"
              aria-invalid={Boolean(errors.technician)}
            >
              <SelectValue placeholder={t('pickTechnician')} />
            </SelectTrigger>
            <SelectContent>
              {catalog.technicians.map((name) => (
                <SelectItem key={name} value={name}>
                  <bdi>{name}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.technician && (
            <FieldError>{t(`error_${errors.technician}`)}</FieldError>
          )}
        </Field>
      </div>
    </Section>
  )
}

function FindingsStep({ draft, errors, change }: StepProps) {
  const { t } = useTranslation(ns)
  const optional = draft.reason !== 'repair' && draft.reason !== 'warranty'
  return (
    <Section title={t('step_findings')}>
      <div className="grid gap-6">
        <FieldSet data-invalid={Boolean(errors.findings)}>
          <FieldLegend variant="label" className="sr-only">
            {t('findings')}
          </FieldLegend>
          {optional && (
            <FieldDescription>{t('findingsOptional')}</FieldDescription>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {findings.map((finding) => {
              const checked = draft.findings.includes(finding)
              return (
                <label
                  key={finding}
                  data-guide="ref-case-file.finding"
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 transition-colors hover:bg-accent/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                    checked && 'border-primary bg-primary/5',
                  )}
                >
                  <Checkbox
                    checked={checked}
                    aria-invalid={Boolean(errors.findings)}
                    onCheckedChange={(value) =>
                      change({
                        findings: value
                          ? [...draft.findings, finding]
                          : draft.findings.filter((item) => item !== finding),
                      })
                    }
                  />
                  <span className="text-sm font-medium">
                    {t(`finding_${finding}`)}
                  </span>
                </label>
              )
            })}
          </div>
          {errors.findings && (
            <FieldError>{t(`error_${errors.findings}`)}</FieldError>
          )}
        </FieldSet>
        <Field data-invalid={Boolean(errors.findingsNote)}>
          <FieldLabel htmlFor="visit-findings-note">
            {t('findingsNote')}
          </FieldLabel>
          <Textarea
            id="visit-findings-note"
            dir="auto"
            rows={3}
            value={draft.findingsNote}
            aria-invalid={Boolean(errors.findingsNote)}
            onChange={(event) => change({ findingsNote: event.target.value })}
          />
          {errors.findingsNote && (
            <FieldError>{t(`error_${errors.findingsNote}`)}</FieldError>
          )}
        </Field>
      </div>
    </Section>
  )
}

function WorkStep({
  catalog,
  draft,
  errors,
  change,
  charges,
  plan,
}: StepProps & {
  catalog: Catalog
  charges: ReturnType<typeof visitCharges>
  plan: Plan
}) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const available = catalog.parts.filter(
    (part) => !draft.parts.some((line) => line.partId === part.id),
  )
  const setQuantity = (partId: string, quantity: number) =>
    change({
      parts: draft.parts.map((line) =>
        line.partId === partId ? { ...line, quantity } : line,
      ),
    })
  return (
    <Section title={t('step_work')}>
      <div className="grid gap-6">
        <Field data-invalid={Boolean(errors.work)}>
          <FieldLabel htmlFor="visit-work">{t('work')}</FieldLabel>
          <Textarea
            id="visit-work"
            data-guide="ref-case-file.work"
            dir="auto"
            rows={4}
            value={draft.work}
            placeholder={t('workPlaceholder')}
            aria-invalid={Boolean(errors.work)}
            onChange={(event) => change({ work: event.target.value })}
          />
          {errors.work && <FieldError>{t(`error_${errors.work}`)}</FieldError>}
        </Field>
        <FieldSet>
          <FieldLegend variant="label">{t('parts')}</FieldLegend>
          {draft.parts.length > 0 && (
            <ul className="divide-y rounded-lg border">
              {draft.parts.map((line, position) => {
                const part = catalog.parts.find(
                  (item) => item.id === line.partId,
                )
                if (!part) return null
                const label = name(part.name)
                const invalid = errors[`parts.${position}`]
                return (
                  <li
                    key={line.partId}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2"
                  >
                    <span className="grid min-w-0 flex-1 basis-40">
                      <span className="text-sm font-medium">{label}</span>
                      <bdi className="text-xs text-muted-foreground tabular-nums">
                        {money(part.unitMinor)}
                      </bdi>
                    </span>
                    <span
                      role="group"
                      aria-label={`${t('quantity')}: ${label}`}
                      className="flex items-center gap-1"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-9"
                        aria-label={`${t('quantity')} -1`}
                        disabled={line.quantity <= 1}
                        onClick={() =>
                          setQuantity(line.partId, line.quantity - 1)
                        }
                      >
                        <Minus />
                      </Button>
                      <output
                        aria-live="polite"
                        className={cn(
                          'w-8 text-center text-sm font-semibold tabular-nums',
                          invalid && 'text-destructive',
                        )}
                      >
                        {line.quantity}
                      </output>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-9"
                        aria-label={`${t('quantity')} +1`}
                        disabled={line.quantity >= 99}
                        onClick={() =>
                          setQuantity(line.partId, line.quantity + 1)
                        }
                      >
                        <Plus />
                      </Button>
                    </span>
                    <bdi className="w-24 text-end text-sm font-medium tabular-nums">
                      {money(line.quantity * part.unitMinor)}
                    </bdi>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 text-muted-foreground"
                      aria-label={t('removePart', { name: label })}
                      onClick={() =>
                        change({
                          parts: draft.parts.filter(
                            (item) => item.partId !== line.partId,
                          ),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
          <Select
            value=""
            onValueChange={(partId) =>
              change({ parts: [...draft.parts, { partId, quantity: 1 }] })
            }
            disabled={available.length === 0}
          >
            <SelectTrigger
              aria-label={t('addPart')}
              data-guide="ref-case-file.add-part"
              className="w-full sm:max-w-80 *:data-[slot=select-value]:flex-1"
            >
              <Plus aria-hidden="true" className="size-4" />
              <SelectValue placeholder={t('addPart')} />
            </SelectTrigger>
            <SelectContent>
              {available.map((part) => (
                <SelectItem key={part.id} value={part.id}>
                  {name(part.name)}
                  <bdi className="ms-auto ps-3 text-xs text-muted-foreground tabular-nums">
                    {money(part.unitMinor)}
                  </bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldSet>
        <Field data-invalid={Boolean(errors.labor)} className="sm:max-w-80">
          <FieldLabel htmlFor="visit-labor">{t('labor')}</FieldLabel>
          <div data-guide="ref-case-file.labor">
            <MoneyInput
              id="visit-labor"
              value={draft.labor}
              aria-invalid={Boolean(errors.labor)}
              aria-describedby="visit-labor-hint"
              onChange={(event) => change({ labor: event.target.value })}
            />
          </div>
          <FieldDescription id="visit-labor-hint">
            {t('laborHint')}
          </FieldDescription>
          {errors.labor && (
            <FieldError>{t(`error_${errors.labor}`)}</FieldError>
          )}
        </Field>
        <Totals charges={charges} plan={plan} />
      </div>
    </Section>
  )
}

/** Running totals: what the visit costs and who pays which part. */
function Totals({
  charges,
  plan,
}: {
  charges: ReturnType<typeof visitCharges>
  plan: Plan
}) {
  const { t } = useTranslation(ns)
  return (
    <dl
      aria-live="polite"
      data-guide="ref-case-file.totals"
      className="grid gap-1.5 rounded-lg bg-muted/60 p-4 text-sm"
    >
      <TotalLine label={t('partsTotal')} value={money(charges.partsMinor)} />
      <TotalLine label={t('labor')} value={money(charges.laborMinor)} />
      {charges.warrantyMinor > 0 && (
        <TotalLine
          label={t('coveredBy_warranty')}
          value={`- ${money(charges.warrantyMinor)}`}
          tone="success"
        />
      )}
      {charges.planMinor > 0 && (
        <TotalLine
          label={t('coveredBy_plan', { plan: t(`plan_${plan}`) })}
          value={`- ${money(charges.planMinor)}`}
          tone="success"
        />
      )}
      <TotalLine
        strong
        label={t('customerPays')}
        value={money(charges.chargedMinor)}
      />
    </dl>
  )
}

function TotalLine({
  label,
  value,
  strong,
  tone,
}: {
  label: string
  value: string
  strong?: boolean
  tone?: 'success'
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        strong && 'border-t pt-2 text-base font-semibold',
        tone === 'success' && 'text-success',
      )}
    >
      <dt>{label}</dt>
      <dd>
        <bdi className="tabular-nums">{value}</bdi>
      </dd>
    </div>
  )
}

function OutcomeStep({ draft, errors, change }: StepProps) {
  const { t } = useTranslation(ns)
  const day = today()
  return (
    <Section title={t('step_outcome')}>
      <div className="grid gap-6">
        <FieldSet data-invalid={Boolean(errors.outcome)}>
          <FieldLegend variant="label" className="sr-only">
            {t('outcome')}
          </FieldLegend>
          <RadioGroup
            value={draft.outcome}
            onValueChange={(value) => {
              const outcome = value as VisitDraft['outcome']
              // Propose a date the moment the outcome needs one; keep a chosen one.
              change({
                outcome,
                followUpOn: needsFollowUp(outcome)
                  ? (draft.followUpOn ?? suggestedFollowUp(outcome, day))
                  : null,
              })
            }}
            aria-invalid={Boolean(errors.outcome)}
            className="grid gap-2 sm:grid-cols-2"
          >
            {visitOutcomes.map((outcome) => (
              <ChoiceTile
                key={outcome}
                id={`visit-outcome-${outcome}`}
                value={outcome}
                data-guide="ref-case-file.outcome"
                title={t(`outcome_${outcome}`)}
                hint={t(`outcomeHint_${outcome}`)}
                selected={draft.outcome === outcome}
              />
            ))}
          </RadioGroup>
          {errors.outcome && (
            <FieldError>{t(`error_${errors.outcome}`)}</FieldError>
          )}
        </FieldSet>
        {needsFollowUp(draft.outcome) ? (
          <Field
            data-invalid={Boolean(errors.followUpOn)}
            className="sm:max-w-80"
          >
            <FieldLabel htmlFor="visit-follow-up">
              {t('followUpDate')}
            </FieldLabel>
            <div data-guide="ref-case-file.follow-up">
              <DatePicker
                id="visit-follow-up"
                value={draft.followUpOn}
                min={day}
                invalid={Boolean(errors.followUpOn)}
                aria-describedby="visit-follow-up-hint"
                onChange={(followUpOn) =>
                  change({ followUpOn: followUpOn ?? null })
                }
              />
            </div>
            <FieldDescription id="visit-follow-up-hint">
              {t('followUpHint')}
            </FieldDescription>
            {errors.followUpOn && (
              <FieldError>{t(`error_${errors.followUpOn}`)}</FieldError>
            )}
          </Field>
        ) : (
          draft.outcome && (
            <p className="text-sm text-muted-foreground">{t('noFollowUp')}</p>
          )
        )}
      </div>
    </Section>
  )
}

/** Everything the visit will add to the file, each part with a way back to edit it. */
function Review({
  file,
  catalog,
  draft,
  charges,
  onEdit,
}: {
  file: CaseFile
  catalog: Catalog
  draft: VisitDraft
  charges: ReturnType<typeof visitCharges>
  onEdit: (step: VisitStep) => void
}) {
  const { t, i18n } = useTranslation(ns)
  const name = useBilingual()
  const unit = file.equipment.find((item) => item.id === draft.equipmentId)
  const edit = (step: VisitStep) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-9"
      aria-label={t('editStep', { step: t(`step_${step}`) })}
      onClick={() => onEdit(step)}
    >
      <Pencil data-icon="inline-start" />
      {t('edit')}
    </Button>
  )
  return (
    <div data-guide="ref-case-file.review" className="grid gap-4">
      <Section title={t('visitBasics')} action={edit('reason')}>
        <DescriptionList
          columns={3}
          items={[
            {
              label: t('reason'),
              value: draft.reason ? t(`reason_${draft.reason}`) : '-',
            },
            {
              label: t('whichUnit'),
              value: unit ? (
                <>
                  {t(`kind_${unit.kind}`)}{' '}
                  <span className="text-muted-foreground">
                    <bdi>{unit.brand}</bdi>
                  </span>
                </>
              ) : (
                '-'
              ),
            },
            { label: t('technician'), value: <bdi>{draft.technician}</bdi> },
          ]}
        />
      </Section>
      <Section title={t('step_findings')} action={edit('findings')}>
        {draft.findings.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {draft.findings.map((finding) => (
              <li
                key={finding}
                className="inline-flex h-7 items-center rounded-md bg-muted px-2 text-xs font-medium"
              >
                {t(`finding_${finding}`)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noFindings')}</p>
        )}
        {draft.findingsNote.trim() && (
          <p dir="auto" className="mt-3 text-sm whitespace-pre-wrap">
            {draft.findingsNote}
          </p>
        )}
      </Section>
      <Section title={t('step_work')} action={edit('work')}>
        <div className="grid gap-4">
          <p dir="auto" className="text-sm whitespace-pre-wrap">
            {draft.work}
          </p>
          {draft.parts.length > 0 && (
            <ul className="grid gap-1 text-sm">
              {draft.parts.map((line) => {
                const part = catalog.parts.find(
                  (item) => item.id === line.partId,
                )
                return (
                  part && (
                    <li
                      key={line.partId}
                      className="flex justify-between gap-3"
                    >
                      <span>
                        {name(part.name)}{' '}
                        <span className="text-muted-foreground tabular-nums">
                          × {line.quantity}
                        </span>
                      </span>
                      <bdi className="tabular-nums">
                        {money(line.quantity * part.unitMinor)}
                      </bdi>
                    </li>
                  )
                )
              })}
            </ul>
          )}
          <Totals charges={charges} plan={file.plan} />
        </div>
      </Section>
      <Section title={t('step_outcome')} action={edit('outcome')}>
        <div className="flex flex-wrap items-center gap-3">
          {draft.outcome && <OutcomeBadge outcome={draft.outcome} />}
          {draft.followUpOn && needsFollowUp(draft.outcome) && (
            <span className="text-sm">
              {t('followUpOn', {
                date: shortDay(draft.followUpOn, i18n.language),
              })}
            </span>
          )}
        </div>
      </Section>
    </div>
  )
}
