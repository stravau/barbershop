"use client"

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, ChevronRight, Check, AlertCircle, CalendarPlus } from "lucide-react"
import {
  BOOKING_WINDOW_DAYS,
  DAY_SHORT,
  LOCATIONS,
  openDaysSummary,
  upcomingOpenDates,
  ymdDayOfWeek,
  ymdPlusDays,
  type LocationId,
} from "@/lib/schedule"
import {
  SERVICES,
  buildCombo,
  validateSelection,
  formatPrice,
  priceInSelection,
  listPrice,
  parseServicesParam,
  type ServiceId,
  type Combo,
} from "@/lib/services"
import { formatLisbon } from "@/lib/tz"
import { whatsappUrl } from "@/lib/site"
import { gcalAddUrl } from "@/lib/booking-links"
import { BACK_PILL, BackLink, isSignInPath } from "@/components/BackLink"
import { hasNavigatedInApp, previousInAppPath } from "@/components/TopLoader"
import { cn } from "@/lib/utils"
import { Spinner } from "@/components/Spinner"

// The flow lives in the URL (?services=…&cidade=…&dia=…&hora=…&passo=…):
// the phone's back button goes back a step, and signing in on the last step
// comes back to it with everything still chosen.
type Step = "servico" | "quando" | "confirmar"

interface Choice {
  services: ServiceId[]
  location?: LocationId
  date?: string
  slotIso?: string
}

interface SuccessPayload {
  bookingId: string
  clientToken: string
  whenLocal: string
  serviceName: string
  priceEur: number
  location: LocationId
  startUtcIso: string
  durationMin: number
  email: string
}

type Account =
  | { signedIn: false }
  | { signedIn: true; name: string; phone: string; email: string }

/** Signed in? null while asking. Asked once for the whole flow. */
function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null)
  useEffect(() => {
    fetch("/api/conta/sessao", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: Account) => setAccount(s))
      .catch(() => setAccount({ signedIn: false }))
  }, [])
  return account
}

/** Sign in (or register) and come back to this same step, with the choice in the URL. */
function goToSignIn(): void {
  const here = `${window.location.pathname}${window.location.search}`
  window.location.href = `/conta/entrar?next=${encodeURIComponent(here)}`
}

/** Days shown before "Ver mais dias". */
const DAYS_SHOWN = 14
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
/** Notes survive going back a step and the trip to the sign-in page. */
const NOTES_KEY = "marcar-notas"

const todayLisbon = () => formatLisbon(new Date(), "yyyy-MM-dd")
const noonUtc = (ymd: string) => new Date(`${ymd}T12:00:00Z`)

const STEPS: Step[] = ["servico", "quando", "confirmar"]

const STEP_LABEL: Record<Step, string> = {
  servico: "Serviço",
  quando: "Cidade, dia e hora",
  confirmar: "Confirmar",
}

const cityName = (id: LocationId) => (id === "lisboa" ? "Lisboa" : "Setúbal")
const otherCity = (id: LocationId): LocationId => (id === "lisboa" ? "setubal" : "lisboa")

function readNotes(): string {
  try {
    return sessionStorage.getItem(NOTES_KEY) ?? ""
  } catch {
    return ""
  }
}

function writeNotes(notes: string): void {
  try {
    if (notes) sessionStorage.setItem(NOTES_KEY, notes)
    else sessionStorage.removeItem(NOTES_KEY)
  } catch {}
}

/** The query string of a step's URL, normalised for comparing. */
const searchKey = (urlOrSearch: string) => new URLSearchParams(urlOrSearch.split("?")[1] ?? "").toString()

/**
 * Steps this page opened by moving forward (their query strings). "Voltar"
 * on one of them can just go back in the history — the entry before it is
 * the previous step. In memory only: after a reload, or when arriving from
 * another page (e.g. the price table straight to step 2), it's empty.
 */
const pushedSteps = new Set<string>()

function choiceUrl(choice: Choice, step: Step): string {
  const q = new URLSearchParams()
  if (choice.services.length > 0) q.set("services", choice.services.join(","))
  if (choice.location) q.set("cidade", choice.location)
  if (choice.date) q.set("dia", choice.date)
  if (choice.slotIso) q.set("hora", choice.slotIso)
  q.set("passo", step)
  return `/marcar?${q}`
}

export default function MarcarPage() {
  return (
    <Suspense fallback={<MarcarFallback />}>
      <MarcarFlow />
    </Suspense>
  )
}

function MarcarFallback() {
  return (
    <main role="status" className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-20 text-muted sm:px-6">
      <Spinner /> A carregar…
    </main>
  )
}

function MarcarFlow() {
  const params = useSearchParams()
  const router = useRouter()
  const [success, setSuccess] = useState<SuccessPayload | null>(null)
  const account = useAccount()

  // Everything chosen so far comes from the URL
  const services = parseServicesParam(params.get("services")) as ServiceId[]
  const servicesOk = services.length > 0 && validateSelection(services).ok
  const cidade = params.get("cidade")
  const location = cidade === "lisboa" || cidade === "setubal" ? cidade : undefined
  const dia = params.get("dia") ?? ""
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : undefined
  const hora = params.get("hora") ?? ""
  const slotIso = !Number.isNaN(Date.parse(hora)) ? hora : undefined
  const choice: Choice = { services: servicesOk ? services : [], location, date, slotIso }

  const passo = params.get("passo")
  const step: Step =
    !servicesOk || passo === "servico"
      ? "servico"
      : passo === "confirmar" && location && slotIso
        ? "confirmar"
        : "quando"

  // A new step: start at its title (screen readers too)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.getElementById("marcar-passo")?.focus({ preventScroll: true })
  }, [step, success])

  const current = () => searchKey(window.location.search)
  /** Forward to a new step = a new history entry, so the phone's back button returns. */
  const goTo = (next: Choice, nextStep: Step) => {
    const url = choiceUrl(next, nextStep)
    pushedSteps.add(searchKey(url))
    router.push(url)
  }
  /** Choices inside a step (city, day) only update the URL. */
  const update = (next: Choice) => {
    const url = choiceUrl(next, step)
    if (pushedSteps.has(current())) pushedSteps.add(searchKey(url))
    router.replace(url, { scroll: false })
  }
  /**
   * "Voltar" goes back to where the visitor was: the previous step when this
   * one was opened from it, else the page they came from (e.g. the price
   * table on the home page). Only when that's a sign-in page, or there's no
   * page before (opened from a link, a reload), does the previous step
   * replace this one. Never a new history entry — that made "Voltar" and the
   * back button send each other round in circles between two steps.
   */
  const back = (prev: Choice, prevStep: Step) => {
    if (pushedSteps.has(current()) || (hasNavigatedInApp() && !isSignInPath(previousInAppPath()))) router.back()
    else router.replace(choiceUrl(prev, prevStep))
  }

  return (
    <main>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-8">
          {/* Later steps have their own "Voltar" (to the previous step) */}
          {/* (After signing in it goes home: see BackLink) */}
          {step === "servico" && !success && <BackLink href="/" />}
          <h1 className="print-shadow text-5xl sm:text-6xl">Marcar</h1>
          {!success && <StepProgress step={step} />}
        </div>

        {/* Said from the start, so it's never a surprise at the last step
            (which has its own reminder) */}
        {!success && step !== "confirmar" && account?.signedIn === false && <SignInNotice />}

        <div className="overflow-hidden rounded-lg border-2 border-ink bg-card p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8">
          {/* Keyed by step: each one slides in as it opens */}
          <div key={success ? "enviado" : step} className="step-in">
          {success ? (
            <SuccessStep
              payload={success}
              onReset={() => {
                setSuccess(null)
                router.push("/marcar")
              }}
            />
          ) : step === "servico" ? (
            <ServicesStep
              initial={choice.services}
              onPick={(picked) => goTo({ ...choice, services: picked, slotIso: undefined }, "quando")}
            />
          ) : step === "quando" ? (
            <WhenStep
              services={choice.services}
              location={location}
              date={date}
              onBack={() => back(choice, "servico")}
              onLocation={(id) => update({ ...choice, location: id, date: undefined, slotIso: undefined })}
              onDate={(d) => update({ ...choice, date: d, slotIso: undefined })}
              onPick={(picked) => goTo({ ...choice, slotIso: picked }, "confirmar")}
            />
          ) : (
            <ConfirmStep
              account={account}
              choice={choice as Required<Choice>}
              onBack={() => back({ ...choice, slotIso: undefined }, "quando")}
              onPickAnother={() => back({ ...choice, slotIso: undefined }, "quando")}
              onSuccess={(payload) => {
                writeNotes("")
                setSuccess(payload)
                // Back from here goes to the choices, not to this (sent) step
                router.replace("/marcar?passo=enviado", { scroll: true })
              }}
            />
          )}
          </div>
        </div>
      </div>
    </main>
  )
}

/** Signed out on steps 1 and 2: an account is needed, and they can sign in right away. */
function SignInNotice() {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-md border-2 border-ink bg-yellow/25 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
      <div>
        <p className="font-semibold">Para marcar, precisas de entrar na tua conta.</p>
        <p className="mt-0.5 text-sm text-ink/80">
          Basta o teu email. Podes entrar já ou só no fim, sem perderes o que escolheste.
        </p>
      </div>
      <button type="button" onClick={goToSignIn} className="btn btn-sm shrink-0 self-start sm:self-auto">
        Entrar agora
      </button>
    </div>
  )
}

function StepProgress({ step }: { step: Step }) {
  const n = STEPS.indexOf(step) + 1
  return (
    <div className="mt-5">
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-ink">
            {/* Fills from the left when the step is reached */}
            <span
              className={cn(
                "block h-full origin-left bg-yellow transition-transform duration-500 ease-out motion-reduce:transition-none",
                i < n ? "scale-x-100" : "scale-x-0",
              )}
            />
          </span>
        ))}
      </div>
      <p className="caps mt-2 text-sm text-muted">
        Passo {n} de {STEPS.length} · {STEP_LABEL[step]}
      </p>
    </div>
  )
}

// ---------- STEP 1: services (multi-select) ----------
// Read like the shop's price board: a name, dotted leader and price per line.
// Picking one stamps a tick beside it and runs a marker under the name; the
// receipt below adds the lines up (combo discount included).
function ServicesStep({
  initial,
  onPick,
}: {
  initial: ServiceId[]
  onPick: (s: ServiceId[]) => void
}) {
  const [selected, setSelected] = useState<Set<ServiceId>>(new Set(initial))

  const validation = useMemo(() => validateSelection([...selected]), [selected])
  const combo = useMemo(
    () => (validation.ok && selected.size > 0 ? buildCombo([...selected]) : null),
    [validation, selected],
  )
  // In the menu's order, not the order they were tapped
  const picked = SERVICES.filter((s) => selected.has(s.id as ServiceId))
  const saving = combo ? listPrice(combo.itemIds) - combo.priceEur : 0

  function toggle(id: ServiceId) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div>
      <StepTitle>Que serviços queres?</StepTitle>
      <p className="mb-5 text-muted">
        Toca para escolher, podes juntar vários. Juntos saem mais baratos.
      </p>

      <ul className="border-y-2 border-ink">
        {SERVICES.map((s, i) => {
          const id = s.id as ServiceId
          const isSelected = selected.has(id)
          const conflict = id === "alinhamento" && selected.has("corte")
          const price = priceInSelection([...selected], id)
          const hasDiscount = !conflict && price < s.priceEur - 0.01

          return (
            <li key={s.id} className={cn(i > 0 && "border-t-2 border-dashed border-ink/15")}>
              <button
                type="button"
                onClick={() => toggle(id)}
                aria-pressed={isSelected}
                className={cn(
                  "group -mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-md px-2 py-4 text-left transition-colors hover:bg-ink/[0.04] sm:gap-4",
                  conflict && !isSelected && "opacity-45",
                )}
              >
                {/* The tick, stamped in when picked */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors",
                    isSelected
                      ? "pick-stamp -rotate-6 border-ink bg-ink text-yellow"
                      : "border-dashed border-ink/35 group-hover:border-ink",
                  )}
                >
                  {isSelected && <Check className="h-4 w-4" strokeWidth={3.5} />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="caps relative isolate text-xl sm:text-2xl">
                      {/* Marker stroke under the name */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute -inset-x-1 bottom-[0.08em] -z-10 h-[0.45em] origin-left -skew-x-6 rounded-sm bg-yellow transition-transform duration-300 ease-out motion-reduce:transition-none",
                          isSelected ? "scale-x-100" : "scale-x-0",
                        )}
                      />
                      {s.name}
                    </span>
                    <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.3em] border-b-2 border-dotted border-ink/30" />
                    <span className="shrink-0 whitespace-nowrap text-right">
                      {hasDiscount && (
                        <span className="mr-1.5 text-sm text-muted line-through">{formatPrice(s.priceEur)}</span>
                      )}
                      <span className="font-display text-xl sm:text-2xl">{formatPrice(hasDiscount ? price : s.priceEur)}</span>
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    {conflict ? "Já vem incluído no corte." : `${s.description} ${s.durationMin} min.`}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {!validation.ok && selected.size > 0 && (
        <div className="mt-5 flex gap-3 rounded-md border-2 border-danger/50 bg-danger/5 p-3 text-sm text-danger">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{validation.error}</span>
        </div>
      )}

      {/* The receipt: one line per service, the combo discount, the total */}
      <div className="mt-7 drop-shadow-[3px_3px_0_var(--ink)]">
        <div className="receipt border-2 border-b-0 border-ink bg-[#fffdf6] px-5 pt-4 pb-7">
          <p className="caps flex items-center justify-between text-xs text-muted">
            <span>O teu pedido</span>
            <span>Tarzan&apos;s ★</span>
          </p>
          {picked.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Ainda nada. Escolhe um serviço acima.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm tabular-nums">
              {picked.map((s) => (
                <li key={s.id} className="receipt-line flex justify-between gap-4">
                  <span className="caps">{s.name}</span>
                  <span>{formatPrice(s.priceEur)}</span>
                </li>
              ))}
              {saving > 0.005 && (
                <li key={`desconto-${saving}`} className="receipt-line flex justify-between gap-4 font-semibold text-jungle">
                  <span>Desconto por juntar</span>
                  <span>−{formatPrice(saving)}</span>
                </li>
              )}
            </ul>
          )}
          <div className="mt-3 flex items-baseline justify-between border-t-2 border-dashed border-ink/30 pt-3">
            <span className="caps text-sm">Total{combo ? ` · ${combo.durationMin} min` : ""}</span>
            <span key={combo?.priceEur ?? 0} className="total-bump font-display text-3xl tabular-nums">
              {formatPrice(combo?.priceEur ?? 0)}
            </span>
          </div>
          <p className="mt-1 text-right text-xs text-muted">Pagas no fim, em MB WAY ou dinheiro.</p>
        </div>
      </div>

      <div className="mt-7 flex justify-end">
        <button
          disabled={!combo}
          onClick={() => combo && onPick([...selected])}
          className={cn("btn", combo && "btn-live")}
        >
          Continuar <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ---------- STEP 2: city, day and time ----------
function WhenStep({
  services,
  location,
  date,
  onBack,
  onLocation,
  onDate,
  onPick,
}: {
  services: ServiceId[]
  location?: LocationId
  date?: string
  onBack: () => void
  onLocation: (id: LocationId) => void
  onDate: (ymd: string) => void
  onPick: (slotIso: string) => void
}) {
  const combo = buildCombo(services)
  const [showAllDays, setShowAllDays] = useState(false)
  const counts = useDayCounts(location, services)

  const today = todayLisbon()
  // Only the days the barber is actually in the chosen city
  const days = useMemo(
    () => (location ? upcomingOpenDates(location, today, BOOKING_WINDOW_DAYS) : []),
    [location, today],
  )
  const loaded = counts !== undefined
  const hasRoom = (d: string) => !counts || (counts[d] ?? 0) > 0
  // The day asked for, else (once we know) the first day with free times
  const activeDate = date && days.includes(date) ? date : loaded ? days.find(hasRoom) : undefined
  const activeIdx = activeDate ? days.indexOf(activeDate) : -1
  const visibleDays =
    showAllDays || activeIdx >= DAYS_SHOWN ? days : days.slice(0, DAYS_SHOWN)
  const nextDay = activeIdx >= 0 ? days.slice(activeIdx + 1).find(hasRoom) : undefined
  const allFull = !!counts && days.length > 0 && !days.some(hasRoom)

  return (
    <div>
      <BackButton onClick={onBack} />
      <StepTitle>Onde e quando?</StepTitle>
      <p className="mb-6 text-sm text-muted">
        {combo.name} · {combo.durationMin} min · {formatPrice(combo.priceEur)}
      </p>

      <FieldLabel>Cidade</FieldLabel>
      <div className="grid grid-cols-2 gap-3">
        {LOCATIONS.map((loc) => {
          const selected = location === loc.id
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => {
                setShowAllDays(false)
                onLocation(loc.id)
              }}
              aria-pressed={selected}
              className={cn(
                "rounded-md border-2 p-4 text-left transition",
                selected
                  ? "border-ink bg-yellow/30 shadow-[3px_3px_0_var(--ink)]"
                  : "border-ink/50 bg-paper hover:border-ink",
              )}
            >
              <span className="font-display block text-2xl sm:text-3xl">{loc.name}</span>
              <span className="caps mt-1 block text-sm text-muted">
                {openDaysSummary(loc.id)}
              </span>
            </button>
          )
        })}
      </div>

      {location && (
        <>
          <FieldLabel className="mt-7">Dia</FieldLabel>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {visibleDays.map((d) => (
              <DayChip
                key={d}
                ymd={d}
                today={today}
                selected={d === activeDate}
                full={!hasRoom(d)}
                onClick={() => onDate(d)}
              />
            ))}
          </div>
          {visibleDays.length < days.length && (
            <button
              type="button"
              onClick={() => setShowAllDays(true)}
              className="link mt-3 text-sm font-semibold"
            >
              Ver mais dias
            </button>
          )}
        </>
      )}

      {location && allFull && (
        <div className="mt-7 rounded-md border-2 border-ink/20 bg-paper p-4">
          <p className="font-semibold">
            Não há horas livres em {cityName(location)} nos próximos {BOOKING_WINDOW_DAYS} dias.
          </p>
          <button type="button" onClick={() => onLocation(otherCity(location))} className="btn btn-sm mt-3">
            Ver {cityName(otherCity(location))}
          </button>
        </div>
      )}

      {location && !activeDate && !allFull && (
        <p className="mt-7 text-muted" role="status">A ver a agenda…</p>
      )}

      {location && activeDate && (
        <>
          <FieldLabel className="mt-7">
            Horas livres: {formatLisbon(noonUtc(activeDate), "EEEE, dd 'de' MMMM")}
          </FieldLabel>
          <DaySlots
            key={`${location}|${activeDate}`}
            location={location}
            date={activeDate}
            services={services}
            onPick={onPick}
            onNextDay={nextDay ? () => onDate(nextDay) : undefined}
            nextDayLabel={
              nextDay ? formatLisbon(noonUtc(nextDay), "EEEE, dd 'de' MMMM") : undefined
            }
            onOtherCity={() => onLocation(otherCity(location))}
          />
        </>
      )}
    </div>
  )
}

/**
 * Free times per day for the chosen city and services: undefined while
 * loading, null if they couldn't be loaded (then every day stays pickable
 * and each day's list still loads on its own).
 */
function useDayCounts(location: LocationId | undefined, services: ServiceId[]) {
  const key = location ? `${location}|${services.join(",")}` : ""
  const [state, setState] = useState<{ key: string; counts: Record<string, number> | null } | null>(null)

  useEffect(() => {
    if (!location) return
    let cancelled = false
    fetch(`/api/slots/dias?location=${location}&services=${services.join(",")}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { days: Record<string, number> }) => {
        if (!cancelled) setState({ key, counts: d.days })
      })
      .catch(() => {
        if (!cancelled) setState({ key, counts: null })
      })
    return () => {
      cancelled = true
    }
    // `key` stands for location + services
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state && state.key === key ? state.counts : undefined
}

function DayChip({
  ymd,
  today,
  selected,
  full,
  onClick,
}: {
  ymd: string
  today: string
  selected: boolean
  full: boolean
  onClick: () => void
}) {
  const d = noonUtc(ymd)
  const label =
    ymd === today
      ? "Hoje"
      : ymd === ymdPlusDays(today, 1)
        ? "Amanhã"
        : DAY_SHORT[ymdDayOfWeek(ymd)]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={full}
      aria-pressed={selected}
      aria-label={`${formatLisbon(d, "EEEE, d 'de' MMMM")}${full ? ", sem horas livres" : ""}`}
      className={cn(
        "rounded-md border-2 px-1 py-2 text-center transition",
        full
          ? "cursor-not-allowed border-ink/10 bg-paper-dark/40 text-muted"
          : selected
            ? "border-ink bg-yellow shadow-[3px_3px_0_var(--ink)]"
            : "border-ink/50 bg-paper hover:border-ink",
      )}
    >
      <span className="caps block text-xs">{label}</span>
      <span className={cn("font-display block text-2xl leading-tight", full && "line-through opacity-60")}>
        {d.getUTCDate()}
      </span>
      <span className="block text-xs text-muted">{full ? "cheio" : MONTH_SHORT[d.getUTCMonth()]}</span>
    </button>
  )
}

/** Free slots for one day. Remounted (via `key`) whenever the day or city changes. */
function DaySlots({
  location,
  date,
  services,
  onPick,
  onNextDay,
  nextDayLabel,
  onOtherCity,
}: {
  location: LocationId
  date: string
  services: ServiceId[]
  onPick: (slotIso: string) => void
  onNextDay?: () => void
  nextDayLabel?: string
  onOtherCity: () => void
}) {
  const [slots, setSlots] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const url = `/api/slots?location=${location}&date=${date}&services=${services.join(",")}`
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (!cancelled) setSlots(d.slots ?? [])
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [location, services, date, attempt])

  if (failed) {
    return (
      <div className="rounded-md border-2 border-danger/40 bg-danger/5 p-4 text-sm" role="alert">
        <p className="font-semibold">Não deu para carregar as horas livres.</p>
        <p className="mt-1 text-muted">Verifica a ligação à internet e tenta outra vez.</p>
        <button
          type="button"
          onClick={() => {
            setFailed(false)
            setSlots(null)
            setAttempt((n) => n + 1)
          }}
          className="btn btn-sm mt-3"
        >
          Tentar outra vez
        </button>
      </div>
    )
  }

  // While the day's times come in: their buttons' shapes, shimmering
  if (slots === null) {
    return (
      <div role="status">
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> A ver a agenda…
        </p>
        <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="bone block h-[50px] rounded-md" />
          ))}
        </div>
      </div>
    )
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-md border-2 border-ink/20 bg-paper p-4">
        <p className="font-semibold">Sem horas livres neste dia.</p>
        <p className="mt-1 text-sm text-muted">
          As horas já estão ocupadas ou o serviço não cabe nas que sobram.
        </p>
        <div className="mt-4 flex flex-col flex-wrap gap-3 sm:flex-row">
          {onNextDay && nextDayLabel && (
            <button type="button" onClick={onNextDay} className="btn btn-sm">
              Ver {nextDayLabel}
            </button>
          )}
          <button type="button" onClick={onOtherCity} className="btn-ghost px-4 py-1.5 text-sm">
            Tentar em {cityName(otherCity(location))}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {slots.map((iso) => (
        <button
          key={iso}
          type="button"
          onClick={() => onPick(iso)}
          className="rounded-md border-2 border-ink/50 bg-paper px-3 py-2.5 text-lg font-semibold tabular-nums transition hover:border-ink hover:bg-yellow"
        >
          {formatLisbon(new Date(iso), "HH:mm")}
        </button>
      ))}
    </div>
  )
}

// ---------- STEP 3: confirm (account details, notes, send) ----------
function ConfirmStep({
  account,
  choice,
  onBack,
  onPickAnother,
  onSuccess,
}: {
  account: Account | null
  choice: Required<Choice>
  onBack: () => void
  onPickAnother: () => void
  onSuccess: (p: SuccessPayload) => void
}) {
  // (Rendered in the browser only: the flow reads the URL inside <Suspense>)
  const [notes, setNotes] = useState(readNotes)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<{ text: string; taken?: boolean } | null>(null)
  const combo: Combo = useMemo(() => buildCombo(choice.services), [choice.services])

  const whenLocal = useMemo(
    () => formatLisbon(new Date(choice.slotIso), "EEEE, dd/MM/yyyy 'às' HH:mm"),
    [choice.slotIso],
  )

  function signIn() {
    writeNotes(notes.trim())
    goToSignIn()
  }

  async function send() {
    if (!account?.signedIn) return signIn()
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: choice.location,
          services: choice.services,
          startUtcIso: choice.slotIso,
          // The booking goes under the account; these only satisfy the schema
          client: { name: account.name, phone: account.phone, email: account.email },
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      // Session ended meanwhile: sign in again and come back
      if (res.status === 401 && json.signIn) return signIn()
      if (res.status === 409) {
        setError({ text: json.error ?? "Essa hora já não está disponível.", taken: true })
        return
      }
      if (!res.ok) {
        setError({ text: "Não deu para enviar o pedido. Tenta outra vez daqui a pouco." })
        return
      }
      onSuccess({
        bookingId: json.booking.id,
        clientToken: json.booking.clientToken,
        whenLocal: json.booking.whenLocal,
        serviceName: json.booking.service,
        priceEur: json.booking.priceEur,
        location: choice.location,
        startUtcIso: choice.slotIso,
        durationMin: combo.durationMin,
        email: account.email,
      })
    } catch {
      setError({ text: "Sem ligação. Verifica a internet e tenta outra vez." })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <BackButton onClick={onBack} />
      <StepTitle>Confere e envia</StepTitle>
      <div className="mt-5 space-y-2 rounded-md border-2 border-ink/20 bg-paper p-5">
        <Row label="Cidade" value={cityName(choice.location)} />
        <Row label="Serviço" value={`${combo.name} (${combo.durationMin} min)`} />
        <Row label="Preço" value={formatPrice(combo.priceEur)} />
        <Row label="Quando" value={whenLocal} />
        {account?.signedIn && (
          <>
            <div className="my-2 border-t border-ink/10" />
            <Row
              label="Nome"
              value={`${account.name} · ${account.phone.startsWith("351") ? account.phone.slice(3) : account.phone}`}
            />
            <Row label="Email" value={account.email} />
          </>
        )}
      </div>
      {account?.signedIn && (
        <p className="mt-2 text-xs text-muted">
          Dados da tua conta. Para os mudares, vai a{" "}
          <a href="/conta/dados" className="link">
            Os meus dados
          </a>
          .
        </p>
      )}

      <label className="mt-5 block">
        <span className="mb-1.5 block text-sm font-semibold">Notas (opcional)</span>
        <textarea
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value)
            // Kept for the way back from "Voltar" or from signing in
            writeNotes(e.target.value)
          }}
          maxLength={300}
          rows={2}
          placeholder="Ex.: o tipo de corte que queres"
          className="input"
        />
      </label>

      {account && !account.signedIn && (
        <div className="mt-5 rounded-md border-2 border-ink bg-yellow/25 p-4">
          <p className="font-semibold">Falta só entrares na tua conta.</p>
          <p className="mt-1 text-sm text-ink/80">
            Basta o teu email: recebes um código e voltas logo a este passo, com
            tudo o que escolheste.
          </p>
        </div>
      )}

      <p className="mt-4 text-sm text-muted">
        Pagas no fim, em <strong className="text-ink">MB WAY</strong> ou{" "}
        <strong className="text-ink">dinheiro</strong>. Depois de enviares o
        pedido, recebes a confirmação por email.
      </p>

      {error && (
        <div className="mt-4 rounded-md border-2 border-danger/40 bg-danger/5 p-3 text-sm" role="alert">
          <p className="font-semibold text-danger">{error.text}</p>
          {error.taken && (
            <button type="button" onClick={onPickAnother} className="btn btn-sm mt-3">
              Escolher outra hora
            </button>
          )}
        </div>
      )}

      {/* A taken time can only be changed, not sent again */}
      <div className={cn("mt-7 flex justify-end", error?.taken && "hidden")}>
        {account === null ? (
          <button disabled aria-busy="true" className="btn">
            <Spinner /> A carregar…
          </button>
        ) : account.signedIn ? (
          <button
            disabled={submitting}
            aria-busy={submitting}
            onClick={send}
            className="btn"
          >
            {submitting && <Spinner />}
            {submitting ? "A enviar…" : "Enviar pedido"}
          </button>
        ) : (
          <button onClick={signIn} className="btn">
            Entrar e enviar <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}

// ---------- done: success ----------
function SuccessStep({
  payload,
  onReset,
}: {
  payload: SuccessPayload
  onReset: () => void
}) {
  const whatsapp = whatsappUrl()
  const viewUrl = `/marcacao/${payload.bookingId}?token=${payload.clientToken}`
  const start = new Date(payload.startUtcIso)
  const city = cityName(payload.location)
  // Saved as provisional (the .ics says TENTATIVE): the location only comes with the confirmation
  const googleCalendar = gcalAddUrl({
    title: `Tarzan's Barbershop: ${payload.serviceName}`,
    start,
    end: new Date(start.getTime() + payload.durationMin * 60_000),
    details: `${payload.serviceName} (${payload.durationMin} min, ${formatPrice(payload.priceEur)}). Por confirmar.\n${window.location.origin}${viewUrl}`,
    location: city,
  })
  const icsHref = `/api/bookings/${payload.bookingId}/ics?token=${payload.clientToken}`
  return (
    <div>
      <div className="text-center">
      <p className="font-script -rotate-3 text-5xl text-jungle">Obrigado!</p>
      <h2 id="marcar-passo" tabIndex={-1} className="mt-4 text-3xl outline-none sm:text-4xl">
        Pedido enviado
      </h2>
      {/* The booking as a ticket: it drops in and its stub tears off a little */}
      <div className="ticket-in mx-auto mt-6 flex max-w-md items-stretch rounded-md border-2 border-ink bg-jungle text-left text-paper shadow-[4px_4px_0_var(--ink)]">
        <div className="min-w-0 flex-1 px-4 py-3.5">
          <p className="text-lg font-semibold first-letter:uppercase">{payload.whenLocal}</p>
          <p className="mt-0.5 text-sm text-paper/80">
            {payload.serviceName} · {formatPrice(payload.priceEur)} · {city}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="ticket-tear font-display -my-0.5 -mr-0.5 grid w-16 shrink-0 place-items-center rounded-r-md border-2 border-l-0 border-ink bg-yellow text-2xl text-ink [border-left:2px_dashed_var(--ink)]"
        >
          ★
        </div>
      </div>
      </div>

      {/* What happens next, the certain part first */}
      <ol aria-label="O que acontece a seguir" className="mx-auto mt-8 max-w-md">
        <NextStep done title="A hora fica guardada para ti">
          Mais ninguém a pode marcar enquanto esperas pela confirmação.
        </NextStep>
        <NextStep title="Recebes a confirmação por email">
          Costuma demorar poucas horas. Vai para <strong className="break-all text-ink">{payload.email}</strong>.
        </NextStep>
        <NextStep last title="Com ela, a localização">
          Vem no mesmo email, e fica também em &ldquo;Ver estado da marcação&rdquo;.
        </NextStep>
      </ol>

      <div className="mx-auto mt-6 max-w-md rounded-md border-2 border-dashed border-ink/50 p-4">
        <p className="caps flex items-center gap-1.5 text-xs text-muted">
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> Guardar no calendário
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <a href={googleCalendar} target="_blank" rel="noopener" className="btn-ghost px-3 py-1.5 text-sm">
            Google Calendar
          </a>
          <a href={icsHref} className="btn-ghost px-3 py-1.5 text-sm">
            iPhone / Outlook
          </a>
        </div>
      </div>

      <p className="mx-auto mt-4 max-w-md text-xs text-muted">
        O email não chegou? Espreita o spam e marca-o como &ldquo;não é spam&rdquo;.
      </p>

      <div className="text-center">
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <a href={viewUrl} className="btn-ghost">
          Ver estado da marcação
        </a>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener" className="btn-whatsapp">
            Falar no WhatsApp
          </a>
        )}
      </div>

      <button onClick={onReset} className="link mt-7 text-sm font-semibold">
        Fazer outra marcação
      </button>
      </div>
    </div>
  )
}

/** One line of "what happens next": a stamped tick once done, a dashed circle until then. */
function NextStep({
  title,
  children,
  done = false,
  last = false,
}: {
  title: string
  children: React.ReactNode
  done?: boolean
  last?: boolean
}) {
  return (
    <li className="flex gap-3">
      <div className="flex flex-col items-center" aria-hidden="true">
        <span
          className={cn(
            "grid h-7 w-7 shrink-0 place-items-center rounded-full border-2",
            done ? "-rotate-6 border-ink bg-ink text-yellow" : "border-dashed border-ink/50 bg-paper",
          )}
        >
          {done && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
        </span>
        {!last && <span className="my-1 w-0 flex-1 border-l-2 border-dashed border-ink/30" />}
      </div>
      <div className={cn("min-w-0 pt-0.5", !last && "pb-4")}>
        <p className="font-semibold">
          {title}
          <span className="sr-only">{done ? " (feito)" : " (a seguir)"}</span>
        </p>
        <p className="mt-0.5 text-sm text-ink/80">{children}</p>
      </div>
    </li>
  )
}

// ---------- atoms ----------
function StepTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 id="marcar-passo" tabIndex={-1} className="mb-2 text-2xl outline-none sm:text-3xl">
      {children}
    </h2>
  )
}

function FieldLabel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <p className={cn("caps mb-2.5 text-sm text-muted", className)}>{children}</p>
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={BACK_PILL}
    >
      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      Voltar
    </button>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}
