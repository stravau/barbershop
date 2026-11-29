"use client"

import { useEffect, useState } from "react"
import { RotateCcw } from "lucide-react"
import { InstagramIcon } from "@/components/InstagramIcon"
import { Wordmark } from "@/components/Wordmark"
import { STAMPS_TO_FREE, cardMessage } from "@/lib/loyalty"
import { INSTAGRAM_HANDLE } from "@/lib/site"
import { cn } from "@/lib/utils"

type Side = "front" | "back"

/** How long the front stays before the card turns by itself (after it lands). */
const AUTO_FLIP_MS = 5000

/**
 * The printed client card (design/cartao-de-visita) in 3D, for the welcome
 * after creating an account. It spins in on its front, which says hello;
 * then it turns to the back, the stamp card, with the client's own stamps
 * and the rules. Tapping it (or "Frente" / "Verso") turns it either way;
 * touching it first stops the automatic turn. Styles: .bcard-* in globals.css.
 */
export function WelcomeCard({ visits, children }: { visits: number; children?: React.ReactNode }) {
  const [side, setSide] = useState<Side>("front")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => setSide("back"), AUTO_FLIP_MS)
    return () => clearTimeout(timer)
  }, [touched])

  const show = (s: Side) => {
    setTouched(true)
    setSide(s)
  }
  const stamped = Math.min(visits, STAMPS_TO_FREE)

  return (
    // Wide screens: the card on the left, what it means (and the buttons, as children) on the right
    <div className="flex flex-col items-center lg:grid lg:grid-cols-[440px_minmax(0,22rem)] lg:items-center lg:justify-center lg:gap-14">
      <div className="bcard-scene w-[min(440px,calc(100vw-3.5rem))]">
        <div className="bcard-enter">
          <div className="bcard-sway">
            <button
              type="button"
              onClick={() => show(side === "front" ? "back" : "front")}
              aria-label={side === "front" ? "Virar o cartão para o verso" : "Virar o cartão para a frente"}
              data-side={side}
              className="bcard-flip block w-full cursor-pointer"
            >
              <CardFront />
              <CardBack stamped={stamped} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center lg:items-start lg:text-left">
        {/* Which side: also turns it */}
        <div
          className="mt-6 flex items-center sm:mt-8 lg:mt-0 gap-1 rounded-full border-2 border-paper/30 p-1"
          role="group"
          aria-label="Lado do cartão"
        >
          {(["front", "back"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => show(s)}
              className={cn(
                "caps rounded-full px-4 py-1 text-sm transition",
                side === s ? "bg-yellow text-ink" : "text-paper/70 hover:text-paper",
              )}
            >
              {s === "front" ? "Frente" : "Verso"}
            </button>
          ))}
        </div>

        {/* What the side showing means; keyed so it slides in when the card turns */}
        <div key={side} aria-live="polite" className="welcome-step mt-5 max-w-sm lg:min-h-[11.5rem]">
          {side === "front" ? (
            <>
              <p className="font-display text-2xl leading-tight text-yellow">Este é o teu cartão</p>
              <p className="mt-2 leading-relaxed text-paper/80">
                A partir de hoje tens cartão de cliente. Fica guardado na tua conta, por isso não há cartão para perder.
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-2xl leading-tight text-yellow">Cada corte, um carimbo</p>
              <p className="mt-2 leading-relaxed text-paper/80">
                Depois de cada corte, o carimbo aparece sozinho na tua conta. Ao fim de {STAMPS_TO_FREE}, o{" "}
                {STAMPS_TO_FREE + 1}.º corte é grátis.
                {visits > 0 && (
                  <>
                    {" "}
                    Já trazes {stamped} {stamped === 1 ? "carimbo" : "carimbos"} de cortes anteriores.{" "}
                    {cardMessage(visits)}
                  </>
                )}
              </p>
              <p className="mt-2 text-xs text-paper/60">Válido apenas para o primeiro cartão.</p>
            </>
          )}
          {!touched && side === "front" && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-paper/60">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Toca no cartão para o virar
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}

/** Front: the ribbon logo on cream, a frame with stars, barber-pole bands. */
function CardFront() {
  return (
    <span className="bcard-face bcard-front" aria-hidden="true">
      <svg className="bcard-rays" viewBox="-100 -100 200 200">
        <defs>
          <radialGradient id="bcard-ray-fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="80">
            <stop offset="0.1" stopColor="var(--paper-dark)" />
            <stop offset="1" stopColor="var(--paper-dark)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path fill="url(#bcard-ray-fade)" d={RAYS} />
      </svg>
      <span className="bcard-pole bcard-pole-top" />
      <span className="bcard-pole bcard-pole-bottom" />
      <span
        className="bcard-line"
        style={{
          top: "calc(var(--mm) * 4.45)",
          left: "calc(var(--mm) * 6.6)",
          right: "calc(var(--mm) * 6.6)",
        }}
      />
      <span
        className="bcard-line"
        style={{
          bottom: "calc(var(--mm) * 4.45)",
          left: "calc(var(--mm) * 6.6)",
          right: "calc(50% + var(--mm) * 7.6)",
        }}
      />
      <span
        className="bcard-line"
        style={{
          bottom: "calc(var(--mm) * 4.45)",
          right: "calc(var(--mm) * 6.6)",
          left: "calc(50% + var(--mm) * 7.6)",
        }}
      />
      <span className="bcard-line bcard-line-v" style={{ left: "calc(var(--mm) * 4.05)" }} />
      <span className="bcard-line bcard-line-v" style={{ right: "calc(var(--mm) * 4.05)" }} />
      {[
        [4.2, 4.6],
        [80.8, 4.6],
        [4.2, 50.4],
        [80.8, 50.4],
      ].map(([x, y]) => (
        <span
          key={`${x}-${y}`}
          className="bcard-corner"
          style={{
            left: `calc(var(--mm) * ${x})`,
            top: `calc(var(--mm) * ${y})`,
          }}
        >
          ★
        </span>
      ))}
      <span className="bcard-est caps">
        <span>Est.</span>
        <Emblem />
        <span>2020</span>
      </span>
      <span className="bcard-logo">
        <Wordmark variant="banner" />
      </span>
      <span className="bcard-where caps">
        Setúbal
        <svg className="bcard-stache" viewBox="0 0 64 22">
          <path
            fill="currentColor"
            d="M32 8.6 C28.4 3.6 20.6 3.4 15.6 8 C11.6 11.8 6.6 12.8 2 9.2 C3 16.4 10.4 20.6 18.4 17.8 C24.4 15.8 29 12.8 32 11.8 C35 12.8 39.6 15.8 45.6 17.8 C53.6 20.6 61 16.4 62 9.2 C57.4 12.8 52.4 11.8 48.4 8 C43.4 3.4 35.6 3.6 32 8.6 Z"
          />
        </svg>
        Lisboa
      </span>
      <svg className="bcard-comb" viewBox="0 0 80 15">
        <g fill="currentColor">
          <rect x="0" y="0" width="80" height="5.6" rx="2.2" />
          {Array.from({ length: 26 }, (_, i) => (
            <rect key={i} x={3 + i * 2.9} y="5" width="1.5" height={i % 2 ? 7.4 : 9} rx=".7" />
          ))}
        </g>
      </svg>
    </span>
  )
}

/** Back: the stamp card (the client's own stamps), the rule, the contacts. */
function CardBack({ stamped }: { stamped: number }) {
  return (
    <span className="bcard-face bcard-back" aria-hidden="true">
      <span className="bcard-head" />
      <span className="bcard-foot" />
      <span className="bcard-wordmark">
        <span className="font-display print-shadow">TARZAN&apos;S</span>
        <span className="font-script bcard-wordmark-script">Barbershop</span>
      </span>
      <span className="bcard-label caps">Cartão de cliente</span>
      <span className="bcard-stamps">
        {Array.from({ length: STAMPS_TO_FREE }, (_, i) =>
          i < stamped ? (
            <span key={i} className="bcard-stamp bcard-stamp-on">
              ★
            </span>
          ) : (
            <span key={i} className="bcard-stamp">
              <span className="bcard-stamp-n">{i + 1}</span>
            </span>
          ),
        )}
        <span className="bcard-stamp bcard-free">
          <span>
            <span className="bcard-free-t caps">Grátis</span>
            <span className="bcard-free-s caps">{STAMPS_TO_FREE + 1}.º corte</span>
          </span>
        </span>
      </span>
      <span className="bcard-rule">
        Cada corte, um carimbo. <b>Ao {STAMPS_TO_FREE + 1}.º não pagas.</b>
      </span>
      <span className="bcard-contacts">
        <span className="bcard-book caps">Marca online</span>
        <span className="bcard-site">tarzansbarbershop.com</span>
        <span className="bcard-social">
          <InstagramIcon className="bcard-social-icon" />@{INSTAGRAM_HANDLE}
        </span>
      </span>
      <span className="bcard-qr">
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG */}
        <img src="/qr-site.svg" alt="" />
      </span>
    </span>
  )
}

/** Crossed razor and scissors (ink, paper outlines) */
function Emblem() {
  return (
    <svg className="bcard-emblem" viewBox="0 0 64 64">
      <g transform="rotate(45 32 32)" stroke="var(--paper)" strokeWidth="1.6" strokeLinejoin="round">
        <rect x="28.8" y="33" width="6.4" height="27" rx="3.2" fill="currentColor" />
        <path
          d="M29.2 34 L29.2 10 C29.2 6.5 31.2 4.5 34.2 4.5 L39 4.5 C40.4 4.5 41 5.8 40.4 7.4 L35.6 34 Z"
          fill="currentColor"
        />
        <circle cx="32" cy="34" r="1.4" fill="var(--paper)" stroke="none" />
      </g>
      <g transform="rotate(-45 32 32)" stroke="var(--paper)" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M24 3 C27.5 11 31.5 22 35.4 33 L31 34.6 C28 23 25.4 12 24 3 Z" fill="currentColor" />
        <path d="M40 3 C36.5 11 32.5 22 28.6 33 L33 34.6 C36 23 38.6 12 40 3 Z" fill="currentColor" />
        <path d="M33.2 33 L38.2 46" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M30.8 33 L25.8 46" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="24.6" cy="52" r="5.4" fill="none" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="39.4" cy="52" r="5.4" fill="none" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="32" cy="32.6" r="1.6" fill="var(--paper)" stroke="none" />
      </g>
    </svg>
  )
}

const RAYS =
  "M0 0L100.00 0.00L99.14 13.05ZM0 0L96.59 25.88L92.39 38.27ZM0 0L86.60 50.00L79.34 60.88ZM0 0L70.71 70.71L60.88 79.34ZM0 0L50.00 86.60L38.27 92.39ZM0 0L25.88 96.59L13.05 99.14ZM0 0L0.00 100.00L-13.05 99.14ZM0 0L-25.88 96.59L-38.27 92.39ZM0 0L-50.00 86.60L-60.88 79.34ZM0 0L-70.71 70.71L-79.34 60.88ZM0 0L-86.60 50.00L-92.39 38.27ZM0 0L-96.59 25.88L-99.14 13.05ZM0 0L-100.00 0.00L-99.14 -13.05ZM0 0L-96.59 -25.88L-92.39 -38.27ZM0 0L-86.60 -50.00L-79.34 -60.88ZM0 0L-70.71 -70.71L-60.88 -79.34ZM0 0L-50.00 -86.60L-38.27 -92.39ZM0 0L-25.88 -96.59L-13.05 -99.14ZM0 0L-0.00 -100.00L13.05 -99.14ZM0 0L25.88 -96.59L38.27 -92.39ZM0 0L50.00 -86.60L60.88 -79.34ZM0 0L70.71 -70.71L79.34 -60.88ZM0 0L86.60 -50.00L92.39 -38.27ZM0 0L96.59 -25.88L99.14 -13.05Z"
