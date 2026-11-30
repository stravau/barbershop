import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { InstagramIcon } from "@/components/InstagramIcon"
import { NextBookingBar, AccountSummaryProvider, HeroCta } from "@/components/home/AccountSummary"
import { StampCard } from "@/components/home/StampCard"
import { HeroIntro } from "@/components/home/HeroIntro"
import { WeekStrip, type WeekStripDay } from "@/components/home/WeekStrip"
import { OpenNow } from "@/components/home/OpenNow"
import { StickyCta } from "@/components/home/StickyCta"
import { ReelsPhone, ReelsRow } from "@/components/home/ReelsShowcase"
import { REELS } from "@/lib/reels"
import { STAMPS_TO_FREE } from "@/lib/loyalty"
import { nextFreeCut, type FreeSlot } from "@/lib/next-slot"
import { getAccountSummary, type AccountSummary } from "@/lib/account-summary"
import { unstable_cache } from "next/cache"
import { PriceBoard } from "@/components/PriceBoard"
import { LOCATIONS, weeklyHours } from "@/lib/schedule"
import { getServiceItem, formatPriceShort } from "@/lib/services"
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site"
import { barbershopJsonLd } from "@/lib/structured-data"
import { TransitionLink } from "@/components/PageTransition"

const TAGLINE = "Corte, barba e sobrancelha."
const CUT = getServiceItem("corte")

// "Próxima vaga" is the same for everyone: worked out at most once a minute
// (a slot needs at least an hour's notice anyway)
const cachedNextFreeCut = unstable_cache(() => nextFreeCut(), ["home-next-free-cut"], { revalidate: 60 })

export default async function HomePage() {
  // The page must still render if the agenda can't be read
  const nextSlot = await cachedNextFreeCut().catch(() => null)
  // Not awaited: streamed to the parts that show the client's bits
  const summary = getAccountSummary().catch((): AccountSummary => ({ signedIn: false }))
  return (
    <AccountSummaryProvider summary={summary}>
      <main>
        {/* Hours, prices and links for search engines */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(barbershopJsonLd()).replace(/</g, "\\u003c") }}
        />
        {/* From md up the first screen is all cream: the bar and the hero fill the
            height under the header (70px) and the hero's content sits centred,
            so the next section only starts below the fold */}
        {/* Phones: the quick facts run in a strip stuck under the header */}
        <Marquee items={["Pagas no fim", `${STAMPS_TO_FREE + 1}.º corte grátis`, "Setúbal e Lisboa", CUT ? `Corte a ${formatPriceShort(CUT.priceEur)}` : null]} />
        <div className="flex min-h-[calc(100svh-62px-38px)] flex-col sm:min-h-[calc(100svh-70px-38px)] md:min-h-[calc(100svh-70px)]">
          <NextBookingBar />
          <Hero nextSlot={nextSlot} />
        </div>
        <HeroIntro />
        <StickyCta nextSlot={nextSlot} />
        <InstagramReels />
        <PricesAndHowItWorks />
        <Timetable />
        <LoyaltyCard />
        <Rules />
      </main>
    </AccountSummaryProvider>
  )
}

function Hero({ nextSlot }: { nextSlot: FreeSlot | null }) {
  const cut = getServiceItem("corte")

  return (
    // With the express box (signed-in client) the hero is taller; from md up it
    // then scales with the screen height so all of it fits on the first screen
    // (sizes only shrink as much as needed — tall screens keep them).
    <section className="hero-scroll group/hero relative isolate flex flex-1 items-center overflow-hidden">
      {/* Poster rays centred on the first screen's cream area (clipped by the section) */}
      <div
        aria-hidden="true"
        className="sunburst hero-zoom pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[max(150vw,150vh)] -translate-x-1/2 -translate-y-1/2"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 py-10 sm:px-6 md:grid-cols-[1.15fr_1fr] md:self-stretch md:py-16 md:group-has-[[data-express]]/hero:pt-[clamp(1rem,4vh,5rem)] md:group-has-[[data-express]]/hero:pb-[clamp(1.25rem,4vh,6rem)]">
        {/* (On phones under ~400px the name and tagline shrink to fit the width.)
            Everything is centred under the name. From md up the grid column
            is exactly as wide as "TARZAN'S" (its min-content). */}
        <div className="flex flex-col items-center text-center">
          {/* "Barbershop" is sized in em so it scales with "TARZAN'S", and
              the inline-flex column centres it under the name */}
          {/* Phones: the "Corte 10 €" sticker sits in the free corner beside "Barbershop" */}
          <div className="relative">
          <h1 className="inline-flex flex-col items-center text-[clamp(3.5rem,11vw,7.25rem)] leading-[0.9] max-[380px]:text-[calc((100vw-2rem)/5.7)] md:group-has-[[data-express]]/hero:text-[clamp(3.5rem,min(11vw,calc(27.5vh-5.15rem)),7.25rem)]">
            <span className="print-shadow hero-anim">TARZAN&apos;S</span>
            <span className="font-script hero-anim mt-[0.02em] -rotate-2 text-[0.66em] leading-none text-jungle [--d:.12s]">
              Barbershop
            </span>
          </h1>
          {cut && <CutPrice price={cut.priceEur} small className="sticker-anim -right-1 -bottom-5 [--d:.6s] md:hidden" />}
          </div>

          <p className="font-display hero-anim mt-9 text-2xl [--d:.22s] max-[400px]:text-[calc((100vw-2rem)/14.8)] sm:text-3xl md:group-has-[[data-express]]/hero:mt-[clamp(0.75rem,3vh,2.25rem)]">{TAGLINE}</p>
          <p className="hero-anim mt-4 max-w-md text-lg leading-relaxed text-ink/80 [--d:.3s] md:group-has-[[data-express]]/hero:mt-[clamp(0.5rem,1.5vh,1rem)]">
            Setúbal durante a semana, Lisboa à sexta e ao sábado.
            Marca em menos de 1&nbsp;minuto.
          </p>

          {/* Same width as the tagline (an invisible copy of it sizes this
              column), centred under "Barbershop" */}
          <div className="hero-anim mt-9 grid w-max max-w-full justify-items-center [--d:.42s] md:group-has-[[data-express]]/hero:mt-[clamp(0.75rem,3vh,2.25rem)]">
            <span
              aria-hidden="true"
              className="font-display invisible h-0 overflow-hidden whitespace-nowrap text-2xl max-[400px]:text-[calc((100vw-2rem)/14.8)] sm:text-3xl"
            >
              {TAGLINE}
            </span>
            <HeroCta nextSlot={nextSlot} />
            <Link href="#precos" className="link mt-4 font-semibold md:group-has-[[data-express]]/hero:mt-[clamp(0.5rem,1.5vh,1rem)]">
              Ver preços
            </Link>
            <OpenNow className="mt-4 md:group-has-[[data-express]]/hero:mt-[clamp(0.5rem,1.5vh,1rem)]" />
          </div>
        </div>

        {/* From md up: a phone playing the Instagram videos. It takes no room
            in the layout: this box is the column, stretched to the hero's
            height (a size container; --h adds back the grid's padding), and
            the phone is drawn over it, centred, 95% as tall as the hero with
            its tilt and shadow. Its width follows from the 9:16 screen; it may
            reach into the gap on the left and the page margin on the right,
            keeping room for the sticker. */}
        <div className="hero-anim relative hidden self-stretch [container-type:size] [--d:.2s] md:block">
          <div className="absolute top-1/2 left-[max(-28px,calc((100cqw-var(--w))/2))] w-(--w) -translate-y-1/2 [--h:calc(100cqh+8rem)] [--w:min(calc((var(--h)*0.93-34px)*0.5625+24px),calc(100cqw+28px+(100vw-min(100vw,72rem))/2+1.5rem-48px))] md:group-has-[[data-express]]/hero:[--h:calc(100cqh+clamp(1rem,4vh,5rem)+clamp(1.25rem,4vh,6rem))]">
            <ReelsPhone reels={REELS} />
            {cut && <CutPrice price={cut.priceEur} className="sticker-anim top-6 -right-10 [--d:.6s]" />}
          </div>
        </div>

      </div>
    </section>
  )
}

/**
 * Phones: a dark strip stuck under the header with the quick facts (two
 * copies of the list slide left for a seamless loop). 38px tall: the first
 * screen's height accounts for it.
 */
function Marquee({ items }: { items: (string | null)[] }) {
  const list = items.filter((i): i is string => !!i)
  return (
    <div
      aria-label={list.join(", ")}
      className="sticky top-[62px] z-20 h-[38px] overflow-hidden border-b-2 border-ink bg-ink text-paper sm:top-[70px] md:hidden"
    >
      <div className="flex h-full w-max animate-[marquee_20s_linear_infinite] items-center motion-reduce:animate-none">
        {[0, 1].map((copy) => (
          <span key={copy} aria-hidden="true" className="caps flex shrink-0 items-center gap-4 pr-4 text-sm">
            {list.map((item) => (
              <span key={item} className="flex items-center gap-4">
                {item}
                <span className="text-yellow">★</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The round "Corte 10 €" sticker on the hero picture. */
function CutPrice({ price, className, small = false }: { price: number; className: string; small?: boolean }) {
  return (
    <div
      className={`absolute z-10 grid ${small ? "h-[4.5rem] w-[4.5rem]" : "h-28 w-28"} rotate-[10deg] place-items-center rounded-full border-2 border-ink bg-yellow text-center shadow-[3px_3px_0_var(--ink)] ${className}`}
    >
      <div>
        <div className="caps text-xs">Corte</div>
        <div className={`font-display ${small ? "text-xl" : "text-[1.9rem]"} leading-none`}>{formatPriceShort(price)}</div>
      </div>
    </div>
  )
}

function PricesAndHowItWorks() {
  return (
    <section id="precos" className="scroll-mt-20">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 py-16 sm:px-6 md:grid-cols-[1.2fr_1fr] md:gap-16 md:py-24">
        <div>
          <PriceBoard />
        </div>

        <div>
          <h2 className="text-4xl sm:text-5xl">Como funciona</h2>
          <ol className="mt-9 space-y-8">
            <HowStep n={1} title="Escolhes o horário">
              Serviço, cidade, dia e hora. Demora um minuto.
            </HowStep>
            <HowStep n={2} title="Recebes a confirmação">
              Por email, normalmente em poucas horas, com a localização e
              todos os detalhes.
            </HowStep>
            <HowStep n={3} title="Pagas no fim">
              Em MB WAY ou dinheiro. Nada é cobrado antecipadamente.
            </HowStep>
          </ol>
        </div>
      </div>
    </section>
  )
}

function HowStep({
  n,
  title,
  children,
}: {
  n: number
  title: string
  children: React.ReactNode
}) {
  return (
    <li className="flex gap-5">
      <span className="font-display grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-ink bg-yellow text-2xl">
        {n}
      </span>
      <div>
        <h3 className="text-2xl">{title}</h3>
        <p className="mt-1.5 text-lg leading-relaxed text-ink/80">{children}</p>
      </div>
    </li>
  )
}

// The Instagram band. Phones: the row of videos to swipe (on desktop they
// play in the phone in the hero, so here it's just the link).
function InstagramReels() {
  return (
    <section aria-labelledby="cortes" className="overflow-hidden border-y-2 border-ink bg-yellow">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:flex md:items-center md:justify-between md:gap-6 md:py-7">
        <div className="md:flex md:items-center md:gap-4">
          <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-ink bg-paper shadow-[3px_3px_0_var(--ink)] md:grid">
            <InstagramIcon className="h-7 w-7" />
          </span>
          <div>
            <h2 id="cortes" className="text-3xl">
              <span className="md:hidden">Vê o antes e o depois</span>
              <span className="hidden md:inline">Segue no Instagram!</span>
            </h2>
            <p className="mt-1">
              Os últimos cortes e novidades em{" "}
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="font-bold underline underline-offset-4">
                @{INSTAGRAM_HANDLE}
              </a>
              .
            </p>
          </div>
        </div>
        <div className="mt-6 md:hidden">
          <ReelsRow reels={REELS} />
        </div>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="btn mt-2 shrink-0 bg-ink text-yellow md:mt-0">
          <InstagramIcon className="h-5 w-5" /> Visitar o Instagram
        </a>
      </div>
    </section>
  )
}

/** Monday to Saturday, the open days only, with each day's city and hours. */
function weekDays(): WeekStripDay[] {
  const full = { Seg: "Segunda", Ter: "Terça", Qua: "Quarta", Qui: "Quinta", Sex: "Sexta", Sáb: "Sábado", Dom: "Domingo" } as Record<string, string>
  const byLocation = LOCATIONS.map((loc) => ({ loc, week: weeklyHours(loc.id) }))
  return byLocation[0].week.flatMap((d, i) => {
    const open = byLocation.find((l) => l.week[i].hours.length > 0)
    return open
      ? [{ dow: d.dow, name: full[d.day] ?? d.day, city: open.loc.name, lisboa: open.loc.id === "lisboa", hours: open.week[i].hours }]
      : []
  })
}

function Timetable() {
  return (
    <section id="horario" className="scroll-mt-20 bg-jungle text-paper">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="print-shadow-ink text-4xl text-yellow sm:text-5xl">Onde e quando</h2>
            <p className="mt-3 max-w-xl text-lg leading-relaxed text-paper/80">
              Setúbal durante a semana, Lisboa à sexta e ao sábado. A localização exata segue no email de
              confirmação.
            </p>
          </div>
          <TransitionLink href="/marcar" className="btn shrink-0 self-start md:self-auto">
            Ver horários livres
          </TransitionLink>
        </div>

        {/* The week as a strip of day tickets (one city a day) */}
        <div className="mt-8">
          <WeekStrip days={weekDays()} />
        </div>
      </div>
    </section>
  )
}

function LoyaltyCard() {
  return (
    <section className="depth-scroll">
      {/* Title and text on the left, the card beside them, centred on each other */}
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_1fr] md:gap-14 md:py-24">
          <div>
            {/* Phones: one line, scaled with the screen; from md up it wraps in its column */}
            <h2 className="whitespace-nowrap text-[clamp(1.25rem,7.2vw,3rem)] md:whitespace-normal md:text-5xl md:text-balance">
              O sétimo corte é grátis
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink/80">
              Recebes o cartão de cliente na primeira visita e cada corte vale
              um carimbo. Junta seis e o sétimo fica de oferta.
            </p>
            <p className="mt-3 text-sm text-muted">Válido apenas para o primeiro cartão.</p>
          </div>

          {/* Drifts a little as the section scrolls by */}
          <div className="depth mx-auto w-full max-w-[440px] [--depth-from:14px] [--depth-to:-14px] [--depth-rot-from:3deg] [--depth-rot-to:-1deg]">
            <StampCard />
          </div>
      </div>
    </section>
  )
}

function Rules() {
  const rules = [
    {
      title: "Atrasos",
      body: "Com mais de 20 minutos de atraso, a marcação pode ser cancelada para não prejudicar os clientes seguintes.",
    },
    {
      title: "Cancelamentos",
      body: "Cancela com pelo menos 12 horas de antecedência, pelo link no email de confirmação. Cancelamentos tardios e faltas repetidas podem impedir marcações futuras.",
    },
  ]

  return (
    <section className="border-t-2 border-ink bg-paper-dark">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <h2 className="text-4xl sm:text-5xl">Atrasos e cancelamentos</h2>

        <ol className="mt-10 grid gap-x-14 gap-y-9 md:grid-cols-2">
          {rules.map((r, i) => (
            <li
              key={r.title}
              className="flex gap-5 border-t-2 border-ink pt-5"
            >
              <span className="font-display w-10 shrink-0 text-4xl leading-none text-jungle">
                {i + 1}.
              </span>
              <div>
                <h3 className="text-2xl">{r.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/80">{r.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-4 border-t-2 border-ink pt-8">
          <p className="font-display text-2xl">Tudo combinado?</p>
          <TransitionLink href="/marcar" className="btn">
            Marcar corte <ArrowRight className="h-5 w-5" />
          </TransitionLink>
        </div>
      </div>
    </section>
  )
}
