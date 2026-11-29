"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarPlus, Fingerprint, MailCheck, UserRound, X, Zap } from "lucide-react"
import { WelcomeCard } from "@/components/WelcomeCard"
import { WELCOME_COOKIE } from "@/lib/welcome"
import { cn } from "@/lib/utils"

/** The short tour behind "Ver como funciona": the parts of the site that matter. */
const STEPS = [
  {
    icon: CalendarCheck,
    title: "Marca em um minuto",
    body: "Em Marcar, escolhes o serviço, a cidade, o dia e a hora. Pagas só no fim do corte.",
  },
  {
    icon: MailCheck,
    title: "A hora fica guardada",
    body: "Assim que marcas, a hora fica reservada para ti. Quando a marcação for confirmada, recebes um email com a localização.",
  },
  {
    icon: UserRound,
    title: "Tudo na tua conta",
    body: "Em Conta, no topo da página, vês a próxima marcação, guardas no calendário ou cancelas, com pelo menos 12 horas de antecedência. No telemóvel, está no menu amarelo.",
  },
  {
    icon: Zap,
    title: "Marcação express",
    body: "Depois da primeira marcação, a tua conta mostra o teu costume e as próximas vagas que lhe servem. Voltas a marcar num instante.",
  },
  {
    icon: Fingerprint,
    title: "Entra mais depressa",
    body: "Na tua conta podes ativar o Face ID ou a impressão digital. Da próxima vez entras com um toque, sem código por email.",
  },
] as const

type Welcome = { visits: number; name: string }

/** Reads the cookie set when the account was created, once (it's removed). */
function takeWelcome(): Welcome | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${WELCOME_COOKIE}=([^;]*)`))
  if (!match) return null
  document.cookie = `${WELCOME_COOKIE}=; Max-Age=0; path=/`
  let raw = match[1]
  try {
    raw = decodeURIComponent(raw)
  } catch {}
  const dot = raw.indexOf(".")
  return { visits: Number(raw.slice(0, dot)) || 0, name: raw.slice(dot + 1).trim() }
}

/**
 * The welcome right after creating an account (in the root layout, so it
 * shows on whatever page the sign-up went on to, e.g. back into a booking).
 * Same curtain as the goodbye (GoodbyeOverlay.tsx): it drops, says hello,
 * shows the client card in 3D (front, then the stamps and rules on the
 * back: WelcomeCard.tsx), and offers a short tour of the
 * site ("Ver como funciona", optional but pulsing). It stays until closed;
 * then it lifts and the page is as it was. In the bottom-right corner, all
 * along: "Fazer a minha primeira marcação", which lifts it and goes to booking
 * (or just lifts it, when the sign-up came from the middle of a booking).
 */
export function WelcomeOverlay() {
  const pathname = usePathname()
  const router = useRouter()
  const [welcome, setWelcome] = useState<Welcome | null>(null)
  const [phase, setPhase] = useState<"in" | "out">("in")
  // null: the welcome itself; a number: that step of the tour
  const [step, setStep] = useState<number | null>(null)
  const ref = useRef<HTMLDialogElement>(null)

  // The account is created by a server action that then goes to another page
  useEffect(() => {
    const found = takeWelcome()
    if (!found) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser has the cookie
    setWelcome(found)
    setPhase("in")
    setStep(null)
  }, [pathname])

  // A modal <dialog>: focus stays inside and the page behind can't be used;
  // the page doesn't scroll behind it either
  useEffect(() => {
    const dialog = ref.current
    if (!welcome || !dialog) return
    if (!dialog.open) dialog.showModal()
    const root = document.documentElement
    const before = root.style.overflow
    root.style.overflow = "hidden"
    return () => {
      root.style.overflow = before
    }
  }, [welcome])

  // Switching between the welcome and the tour starts at the top again
  const scroller = useRef<HTMLDivElement>(null)
  const inTour = step !== null
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, left: 0 })
  }, [inTour])

  if (!welcome) return null
  const close = () => setPhase("out")
  const book = () => {
    // Signed up halfway through a booking: it carries on underneath
    if (!pathname.startsWith("/marcar")) router.push("/marcar")
    close()
  }

  return (
    <dialog
      ref={ref}
      aria-label="Conta criada"
      // Esc lifts the curtain like the buttons do
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && phase === "out") {
          ref.current?.close()
          setWelcome(null)
        }
      }}
      className={cn(
        "fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-clip border-0 border-b-[10px] border-yellow bg-ink p-0 text-paper backdrop:bg-transparent",
        phase === "in" ? "bye-in" : "bye-out",
      )}
    >
      {/* Poster rays in yellow, turning slowly behind everything */}
      <div
        aria-hidden="true"
        className="bye-rays pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[max(160vw,160vh)] -translate-x-1/2 -translate-y-1/2"
      />
      {/* No sideways scrolling: the card turning in 3D reaches a little past the sides */}
      <div ref={scroller} className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain">
        {/* Room at the bottom for the booking button in the corner */}
        <div className="grid min-h-full place-items-center px-5 pt-8 pb-28 text-center sm:pt-10">
          {step === null ? (
            <div key="hello" className="relative w-full max-w-md lg:max-w-4xl">
              <Image
                src="/logo-mark.png"
                alt=""
                width={600}
                height={471}
                sizes="160px"
                loading="eager"
                className="bye-logo mx-auto mb-4 h-auto w-24 drop-shadow-[0_6px_0_rgb(0_0_0/0.35)] sm:w-32 [@media(max-height:820px)]:hidden"
              />
              <p className="bye-text font-display print-shadow text-[clamp(2.25rem,9vw,3.75rem)] leading-none text-paper">
                Olá{welcome.name ? `, ${welcome.name}` : ""}!
              </p>
              <p className="bye-stamp caps mx-auto mt-6 w-fit -rotate-6 rounded-md border-[3px] border-yellow px-4 py-1.5 text-lg text-yellow sm:text-xl">
                ★ Conta criada ★
              </p>

              {/* The card spins in, says hello on its front, then turns to the
                  stamps; on wide screens the words and buttons sit beside it */}
              <div className="mt-7 sm:mt-10">
                <WelcomeCard visits={welcome.visits}>
                  <div className="bye-text mt-6 flex flex-col items-center gap-2 sm:mt-9 sm:gap-3 lg:mt-7 lg:items-start [animation-delay:1.3s]">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setStep(0)}
                      className="btn welcome-pulse"
                    >
                      Ver como funciona <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      className="rounded-md px-3 py-1.5 font-semibold text-paper/80 underline-offset-4 transition hover:text-paper hover:underline lg:-ml-3"
                    >
                      Agora não
                    </button>
                  </div>
                </WelcomeCard>
              </div>
            </div>
          ) : (
            <Tour step={step} setStep={setStep} onDone={close} />
          )}
        </div>
      </div>

      {/* The way on: booking, in the corner and above everything */}
      <div className="bye-text pointer-events-none absolute right-4 bottom-5 left-4 flex justify-end sm:right-8 sm:bottom-8 [animation-delay:1.5s]">
        <button
          type="button"
          onClick={book}
          className="btn pointer-events-auto px-5 py-3.5 text-base shadow-[5px_5px_0_var(--paper)] hover:shadow-[6px_6px_0_var(--paper)] active:shadow-[1px_1px_0_var(--paper)] sm:px-7 sm:py-4 sm:text-lg"
        >
          <CalendarPlus className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-hidden="true" />
          {welcome.visits > 0 ? "Fazer uma marcação" : "Fazer a minha primeira marcação"}
        </button>
      </div>
    </dialog>
  )
}

/** One step of the tour on a poster card, with back / next. */
function Tour({
  step,
  setStep,
  onDone,
}: {
  step: number
  setStep: (s: number | null) => void
  onDone: () => void
}) {
  const { icon: Icon, title, body } = STEPS[step]
  const last = step === STEPS.length - 1

  return (
    <div
      role="group"
      aria-roledescription="passo"
      aria-label={`Passo ${step + 1} de ${STEPS.length}`}
      className="relative w-full max-w-md rounded-xl border-2 border-ink bg-paper text-left text-ink shadow-[6px_6px_0_var(--yellow)]"
    >
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink bg-yellow px-5 py-2.5">
        <span className="caps text-sm">
          Como funciona · {step + 1}/{STEPS.length}
        </span>
        <button
          type="button"
          onClick={onDone}
          aria-label="Fechar"
          title="Fechar"
          className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-ink/10"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Keyed so each step slides in */}
      <div key={step} className="welcome-step p-5 sm:p-6">
        <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-ink bg-yellow shadow-[3px_3px_0_var(--ink)]">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-3xl leading-tight">{title}</h2>
        <p className="mt-2 leading-relaxed text-ink/80">{body}</p>
      </div>

      <div className="flex items-center justify-between gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
        <ol className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className={cn("h-2 rounded-full border-2 border-ink transition-all", i === step ? "w-6 bg-ink" : "w-2")}
            />
          ))}
        </ol>
        <div className="flex gap-2">
          <button
            type="button"
            // The first step goes back to the welcome
            onClick={() => setStep(step === 0 ? null : step - 1)}
            aria-label="Anterior"
            title="Anterior"
            className="btn-ghost h-10 w-10 p-0"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => (last ? onDone() : setStep(step + 1))}
            className="btn btn-sm h-10"
          >
            {last ? "Feito" : "Seguinte"}
            {!last && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  )
}
