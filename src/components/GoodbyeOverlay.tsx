"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { NAV_DONE_EVENT, SESSION_ENDED_EVENT } from "@/lib/nav-events"
import { cn } from "@/lib/utils"

/** Shortest time the goodbye stays up (the text and stamp have landed by then). */
const MIN_MS = 2100
/** Lifts anyway after this, if the home page never seems to arrive. */
const MAX_MS = 6000

/**
 * The goodbye after "Terminar sessão" (in the root layout, so it outlives the
 * header button that started it): a black curtain drops over the page,
 * "Até à próxima, João!" and a "Sessão terminada" stamp land on it, and it
 * lifts once the signed-out home page is underneath (never before MIN_MS).
 * With reduced motion it fades in and out instead.
 */
export function GoodbyeOverlay() {
  const pathname = usePathname()
  const [name, setName] = useState<string | null>(null)
  const [phase, setPhase] = useState<"in" | "out">("in")
  const startedAt = useRef(0)
  const [homeReady, setHomeReady] = useState(false)

  useEffect(() => {
    const onEnded = (e: Event) => {
      const first = (e as CustomEvent<{ name?: string }>).detail?.name?.trim().split(/\s+/)[0]
      startedAt.current = Date.now()
      setHomeReady(false)
      setPhase("in")
      setName(first ?? "")
    }
    // Already on the home page: it only refreshes, and says so with NAV_DONE
    const onDone = () => setHomeReady(true)
    window.addEventListener(SESSION_ENDED_EVENT, onEnded)
    window.addEventListener(NAV_DONE_EVENT, onDone)
    return () => {
      window.removeEventListener(SESSION_ENDED_EVENT, onEnded)
      window.removeEventListener(NAV_DONE_EVENT, onDone)
    }
  }, [])

  // Signing out from another page ends on "/" once the home page is in
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    if (name !== null && pathname === "/") setHomeReady(true)
  }

  // Lift when the home page is underneath and the goodbye has been seen
  useEffect(() => {
    if (name === null || phase === "out") return
    const elapsed = Date.now() - startedAt.current
    const wait = homeReady ? Math.max(0, MIN_MS - elapsed) : Math.max(0, MAX_MS - elapsed)
    const timer = setTimeout(() => setPhase("out"), wait)
    return () => clearTimeout(timer)
  }, [name, phase, homeReady])

  if (name === null) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-[60] grid place-items-center overflow-hidden border-b-[10px] border-yellow bg-ink px-6 text-center text-paper",
        phase === "in" ? "bye-in" : "bye-out",
      )}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && phase === "out") setName(null)
      }}
    >
      {/* Poster rays in yellow, turning slowly behind everything */}
      <div
        aria-hidden="true"
        className="bye-rays pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[max(160vw,160vh)] -translate-x-1/2 -translate-y-1/2"
      />
      <div className="relative">
        <Image
          src="/logo-mark.png"
          alt=""
          width={600}
          height={471}
          sizes="240px"
          // Loaded right away so it is there when the curtain drops
          loading="eager"
          className="bye-logo mx-auto mb-6 h-auto w-40 drop-shadow-[0_6px_0_rgb(0_0_0/0.35)] sm:w-56"
        />
        <p className="bye-text font-display print-shadow text-[clamp(2.25rem,9vw,4.5rem)] leading-none text-paper">
          Até à próxima{name ? `, ${name}` : ""}!
        </p>
        <p className="bye-stamp caps mx-auto mt-8 w-fit -rotate-6 rounded-md border-[3px] border-yellow px-4 py-1.5 text-xl text-yellow sm:text-2xl">
          ★ Sessão terminada ★
        </p>
        <p className="bye-text mt-6 text-sm text-paper/70 [animation-delay:0.5s]">
          Para voltar, entra com o código, o Face ID ou o Google.
        </p>
      </div>
    </div>
  )
}
