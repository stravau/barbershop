import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CalendarPlus, Clock, MapPin, RotateCcw } from "lucide-react"
import type { Booking } from "@/generated/prisma"
import { prisma } from "@/lib/prisma"
import { requireClient } from "@/lib/client-auth"
import { clientHabit, suggestSlots } from "@/lib/express"
import { formatPrice, validateSelection } from "@/lib/services"
import { formatLisbon } from "@/lib/tz"
import { STAMPS_TO_FREE, cardMessage, happened, stamps } from "@/lib/loyalty"
import { getLocationAddress, mapsUrl } from "@/lib/addresses"
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, whatsappUrl } from "@/lib/site"
import { everyText, untilText, visitRhythm, type Rhythm } from "@/lib/visit-rhythm"
import { cn } from "@/lib/utils"
import { Card, Notice } from "@/app/conta/_components/ContaShell"
import { ExpressFrame } from "@/app/conta/_components/ExpressFrame"
import { ExpressCardSkeleton } from "@/app/conta/_components/Skeletons"
import { ExpressSlot } from "@/components/ExpressSlot"
import { InView } from "@/components/InView"
import { InstagramIcon } from "@/components/InstagramIcon"
import { PasskeySetupCard } from "@/components/PasskeyButtons"
import { TransitionLink } from "@/components/PageTransition"

export const metadata: Metadata = { title: "A minha conta", robots: "noindex" }
export const dynamic = "force-dynamic"

const ERRORS: Record<string, string> = {
  ocupado: "Esse horário já não está livre. Escolhe outro.",
  falhou: "Não foi possível fazer o pedido. Tenta outra vez.",
  "sem-historico": "Ainda não temos marcações tuas para sugerir.",
}

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]

const cityName = (location: string) => (location === "lisboa" ? "Lisboa" : "Setúbal")

interface PageProps {
  searchParams: Promise<{ erro?: string }>
}

/**
 * Client area home, in the order a returning client looks for things: the
 * next booking, a way to book something new, "is it time again?" with their
 * usual times, the loyalty card, their last visit (to repeat it) and how to
 * reach the barber.
 */
export default async function ContaPage({ searchParams }: PageProps) {
  const { client } = await requireClient()
  const sp = await searchParams
  const now = new Date()

  const [bookings, passkeyCount] = await Promise.all([
    prisma.booking.findMany({ where: { clientId: client.id }, orderBy: { startUtc: "asc" } }),
    prisma.clientPasskey.count({ where: { clientId: client.id } }),
  ])
  const upcoming = bookings.filter(
    (b) => b.startUtc >= now && (b.status === "PENDING" || b.status === "CONFIRMED"),
  )
  const visitsDone = bookings.filter((b) => happened(b, now))
  const lastVisit = visitsDone.at(-1) ?? null
  // "Está na hora?" only makes sense with nothing booked yet
  const rhythm = upcoming.length === 0 ? visitRhythm(visitsDone.map((b) => b.startUtc), now) : null

  return (
    <>
      {sp.erro && ERRORS[sp.erro] && <Notice tone="error">{ERRORS[sp.erro]}</Notice>}

      <div className="space-y-8">
        {upcoming[0] && (
          <NextBookingCard booking={upcoming[0]} others={upcoming.length - 1} now={now} />
        )}

        <NewBooking quiet={upcoming.length > 0} />

        {/* "Entra mais depressa com Face ID" until they have one (more devices: Os meus dados) */}
        <PasskeySetupCard skip={passkeyCount > 0} />

        {/* The suggestions check the agenda: they stream in, the rest shows at once */}
        <Suspense fallback={<ExpressCardSkeleton />}>
          <ExpressCard clientId={client.id} preferredLocation={client.preferredLocation} rhythm={rhythm} />
        </Suspense>

        <LoyaltyCard visits={stamps(bookings, now)} />

        {lastVisit && <LastVisit booking={lastVisit} />}

        <Contacts />
      </div>
    </>
  )
}

/**
 * The next booking, as a ticket: the day and a countdown on the left, the
 * time on the stub. Address, calendar and cancel right there.
 */
function NextBookingCard({
  booking,
  others,
  now,
}: {
  booking: Booking
  others: number
  now: Date
}) {
  const city = cityName(booking.location)
  const confirmed = booking.status === "CONFIRMED"
  const address = confirmed ? getLocationAddress(booking.location) : null
  const pageUrl = `/marcacao/${booking.id}?token=${booking.clientToken}`

  return (
    <section aria-labelledby="proxima" className="overflow-hidden rounded-lg border-2 border-ink bg-jungle text-paper shadow-[6px_6px_0_var(--ink)]">
      <div className="flex items-stretch">
        <div className="min-w-0 flex-1 px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-center gap-2">
            <p id="proxima" className="caps text-xs text-paper/70">
              A tua próxima marcação
            </p>
            <span
              className={cn(
                "caps rounded-full border-2 px-2 py-px text-xs",
                confirmed ? "border-paper bg-success" : "border-ink bg-yellow text-ink",
              )}
            >
              {confirmed ? "Confirmada" : "Pendente"}
            </span>
          </div>
          <p className="font-display mt-2 text-2xl first-letter:uppercase sm:text-3xl">
            {formatLisbon(booking.startUtc, "EEEE, d 'de' MMMM").replace("-feira", "")}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-yellow">
            <Clock className="h-4 w-4" aria-hidden="true" />
            {untilText(booking.startUtc, now)}
          </p>
          <p className="mt-2 text-paper/85">
            {booking.serviceName} · {formatPrice(booking.servicePrice)} · {city}
          </p>
        </div>
        {/* The stub: the time, past a dashed tear line with notches */}
        <div className="relative flex shrink-0 items-center border-l-2 border-dashed border-paper/40 px-4 sm:px-6">
          <span aria-hidden="true" className="absolute -top-2 -left-[9px] h-4 w-4 rounded-full border-2 border-ink bg-paper" />
          <span aria-hidden="true" className="absolute -bottom-2 -left-[9px] h-4 w-4 rounded-full border-2 border-ink bg-paper" />
          <span className="font-display text-4xl tabular-nums sm:text-5xl">{formatLisbon(booking.startUtc, "HH:mm")}</span>
        </div>
      </div>

      <div className="border-t-2 border-ink bg-paper px-5 py-4 text-ink sm:px-6">
        {address ? (
          <a
            href={mapsUrl(address, city)}
            target="_blank"
            rel="noopener"
            className="link inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {address}, {city}
          </a>
        ) : (
          <p className="text-sm text-muted">A morada chega por email quando a marcação for confirmada.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {confirmed && (
            <a href={`/api/bookings/${booking.id}/ics?token=${booking.clientToken}`} className="btn-ghost px-3 py-1.5 text-sm">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Calendário
            </a>
          )}
          <Link href={pageUrl} className="btn-ghost px-3 py-1.5 text-sm">
            Detalhes
          </Link>
          <Link href={`${pageUrl}&cancelar=1`} className="btn-ghost border-danger px-3 py-1.5 text-sm text-danger hover:bg-danger/5">
            Cancelar
          </Link>
        </div>
        {others > 0 && (
          <Link href="/conta/marcacoes" className="link mt-3 inline-flex items-center gap-1 text-sm font-semibold">
            {others === 1 ? "Tens mais 1 marcação" : `Tens mais ${others} marcações`}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  )
}

/** The big "Nova marcação" button; calmer when there's already a booking above. */
function NewBooking({ quiet }: { quiet: boolean }) {
  return (
    <div>
      <TransitionLink href="/marcar" className={cn("btn h-14 w-full text-lg", !quiet && "btn-live")}>
        Nova marcação <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </TransitionLink>
      <p className="mt-2 text-center text-sm text-muted">Qualquer serviço, cidade e hora.</p>
    </div>
  )
}

/** "Marcação express": the usual booking and the next free times that fit it. */
async function ExpressCard({
  clientId,
  preferredLocation,
  rhythm,
}: {
  clientId: string
  preferredLocation: string | null
  /** Null when there's a booking already (or no visit yet) */
  rhythm: Rhythm | null
}) {
  const habit = await clientHabit(clientId, preferredLocation)
  const suggestions = habit ? await suggestSlots(habit) : []

  const city = habit?.location === "lisboa" ? "Lisboa" : "Setúbal"

  return (
    <ExpressFrame>
      {rhythm && rhythm.daysSince > 0 && <TimeForACut rhythm={rhythm} />}
      {habit ? (
        <>
          {/* The usual booking, read like a receipt line (not buttons) */}
          <p className="border-b-2 border-dashed border-ink/20 bg-paper-dark/50 px-5 py-3 text-sm sm:px-6">
            <span className="caps mr-2 text-xs text-muted">O teu costume</span>
            <strong>{habit.serviceName}</strong> · {formatPrice(habit.priceEur)} · {city}
            {habit.weekday !== null && (
              <span className="text-ink/70">
                {" "}
                · normalmente {habit.weekday === 0 || habit.weekday === 6 ? "ao" : "à"} {WEEKDAYS[habit.weekday]}
              </span>
            )}
          </p>
          <div className="p-5 sm:p-6">
            {suggestions.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {suggestions.map((s) => {
                  const d = new Date(s.startIso)
                  return (
                    <li key={s.startIso}>
                      <ExpressSlot
                        variant="wide"
                        startIso={s.startIso}
                        day={formatLisbon(d, "EEEE, dd 'de' MMMM").replace("-feira", "")}
                        weekday={formatLisbon(d, "EEEE").replace("-feira", "")}
                        date={formatLisbon(d, "d MMM").toLowerCase().replace(".", "")}
                        time={formatLisbon(d, "HH:mm")}
                        serviceName={habit.serviceName}
                        priceEur={habit.priceEur}
                        city={city}
                      />
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-ink/80">Não há horas livres para o teu costume nas próximas 3 semanas.</p>
            )}
          </div>
          <p className="border-t-2 border-dashed border-ink/20 px-5 py-3.5 text-xs text-muted sm:px-6">
            Escolhe uma hora e confirma. Recebes a morada por email quando for confirmada.
          </p>
        </>
      ) : (
        <p className="p-5 text-ink/80 sm:p-6">
          Depois da tua primeira marcação, aparecem aqui o teu serviço e as tuas horas habituais
          para marcares com um toque.
        </p>
      )}
    </ExpressFrame>
  )
}

/** "Está na hora!" — days since the last visit and the client's usual gap. */
function TimeForACut({ rhythm }: { rhythm: Rhythm }) {
  const since = rhythm.daysSince === 1 ? "Passou 1 dia" : `Já passaram ${rhythm.daysSince} dias`
  return (
    <div className={cn("border-b-2 border-ink px-5 py-3.5 sm:px-6", rhythm.due ? "bg-yellow" : "bg-yellow/25")}>
      <p className="font-display text-xl">{rhythm.due ? "Está na hora!" : "Está na hora?"}</p>
      <p className="mt-0.5 text-sm">
        {since} desde a tua última visita.
        {rhythm.every && <> Costumas vir {everyText(rhythm.every)}.</>}
      </p>
    </div>
  )
}

/** `visits`: stamps on the card (cuts that happened, see lib/loyalty.ts). */
function LoyaltyCard({ visits }: { visits: number }) {
  const stamped = Math.min(visits, STAMPS_TO_FREE)
  const freeUsed = visits > STAMPS_TO_FREE
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl sm:text-3xl">Cartão de cliente</h2>
        <span className="caps text-sm tabular-nums">
          {stamped}/{STAMPS_TO_FREE}
        </span>
      </div>
      {/* Six stamps, then the free 7th cut; they land one by one */}
      <InView
        as="ol"
        className="mt-5 grid max-w-sm grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.7fr)] gap-2"
        aria-label={`${stamped} de ${STAMPS_TO_FREE} carimbos; o sétimo corte é grátis`}
      >
        {Array.from({ length: STAMPS_TO_FREE + 1 }, (_, i) => {
          const isFree = i === STAMPS_TO_FREE
          const isStamped = isFree ? freeUsed : i < stamped
          return (
            <li
              key={i}
              style={{ "--i": i } as React.CSSProperties}
              className={
                isFree
                  ? cn("grid place-items-center rounded-full border-2 border-ink bg-yellow", freeUsed && "stamp-in")
                  : isStamped
                    ? "stamp-in grid aspect-square place-items-center rounded-full border-2 border-jungle bg-jungle/90 text-paper"
                    : "grid aspect-square place-items-center rounded-full border-2 border-dashed border-ink/30"
              }
            >
              {isStamped ? (
                <span className="text-lg leading-none">★</span>
              ) : isFree ? (
                <span className="caps text-xs leading-none">Grátis</span>
              ) : null}
            </li>
          )
        })}
      </InView>
      <p className="mt-4 font-semibold">{cardMessage(visits)}</p>
      <p className="mt-1 text-xs text-muted">Cada corte feito vale um carimbo. Válido apenas para o primeiro cartão.</p>
    </Card>
  )
}

/** The last visit, with a button to book the same again. */
function LastVisit({ booking }: { booking: Booking }) {
  const services = booking.serviceId.split("+")
  const repeatHref = validateSelection(services).ok
    ? `/marcar?${new URLSearchParams({ services: services.join(","), cidade: booking.location, passo: "quando" })}`
    : "/marcar"
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="caps text-xs text-muted">A tua última visita</p>
        <p className="font-display mt-1 text-xl">{booking.serviceName}</p>
        <p className="text-sm text-ink/80">
          {formatLisbon(booking.startUtc, "d 'de' MMMM")} · {cityName(booking.location)} · {formatPrice(booking.servicePrice)}
        </p>
      </div>
      <TransitionLink href={repeatHref} className="btn-ghost shrink-0 px-4 py-2 text-sm">
        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Repetir
      </TransitionLink>
    </Card>
  )
}

/** WhatsApp, Instagram and the hours, for anything the site doesn't answer. */
function Contacts() {
  const whatsapp = whatsappUrl("Olá! Tenho uma pergunta sobre a minha marcação.")
  return (
    <section aria-labelledby="contactos">
      <p id="contactos" className="caps text-sm text-muted">
        Falar com o barbeiro
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener" className="btn-whatsapp px-4 py-2 text-sm">
            WhatsApp
          </a>
        )}
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="btn-ghost px-4 py-2 text-sm">
          <InstagramIcon className="h-4 w-4" /> @{INSTAGRAM_HANDLE}
        </a>
        <Link href="/#horario" className="btn-ghost px-4 py-2 text-sm">
          <Clock className="h-4 w-4" aria-hidden="true" /> Horário
        </Link>
      </div>
    </section>
  )
}
