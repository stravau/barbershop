"use client"

import { InView } from "@/components/InView"
import { cn } from "@/lib/utils"
import { STAMPS_TO_FREE } from "@/lib/loyalty"
import { INSTAGRAM_HANDLE } from "@/lib/site"

const TILT = ["-rotate-12", "rotate-6", "-rotate-3", "rotate-12", "-rotate-6", "rotate-3"]

/**
 * The loyalty card, drawn as the back of the printed business card
 * (design/cartao-de-visita on its branch): yellow strip, the wordmark, six
 * numbered stamp spots and the free 7th cut, the rule, and the ink footer
 * with the site, Instagram and a QR code. Same 85 × 55 proportions; every
 * size is a share of the card's width (cqw), so it scales as one piece.
 * The client's stamps land on the numbers.
 */
export function StampCardFace({ stamped, own, className }: { stamped: number; own: boolean; className?: string }) {
  const done = Math.min(stamped, STAMPS_TO_FREE)
  return (
    <div
      className={cn(
        "relative mx-auto aspect-[85/55] w-full max-w-[460px] rotate-2 overflow-hidden rounded-xl border-2 border-ink bg-[var(--card)] text-left text-ink shadow-[6px_6px_0_var(--ink)] [container-type:inline-size]",
        className,
      )}
    >
      {/* Yellow strip on top */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[4.7cqw] border-b-2 border-ink bg-yellow" />

      {/* The wordmark, with the print shadow */}
      <span className="absolute top-[8cqw] left-[5.2cqw] inline-flex flex-col items-start text-[8.1cqw] leading-none">
        <span className="font-display print-shadow">TARZAN&apos;S</span>
        <span className="font-script -mt-[0.28em] ml-[1.6em] -rotate-3 text-[0.8em] text-jungle">Barbershop</span>
      </span>
      <span className="caps absolute top-[9.4cqw] right-[5.2cqw] text-[2.95cqw] text-muted">
        {own ? `O teu cartão · ${done}/${STAMPS_TO_FREE}` : "Cartão de cliente"}
      </span>

      {/* Six numbered spots, then the free 7th cut; stamps land one by one */}
      <InView
        as="ol"
        className="absolute top-[24.9cqw] right-[5.2cqw] left-[5.2cqw] grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.7fr)] gap-[1.9cqw]"
        aria-label={
          own ? `${done} de ${STAMPS_TO_FREE} carimbos; o sétimo corte é grátis` : "Seis carimbos; o sétimo corte é grátis"
        }
      >
        {Array.from({ length: STAMPS_TO_FREE + 1 }, (_, i) => {
          const isFree = i === STAMPS_TO_FREE
          const isStamped = i < stamped && !isFree
          return (
            <li
              key={i}
              style={{ "--i": i } as React.CSSProperties}
              className={
                isFree
                  ? "grid place-items-center rounded-full border-2 border-ink bg-yellow text-center leading-none shadow-[0.7cqw_0.7cqw_0_var(--ink)]"
                  : isStamped
                    ? `stamp-in grid aspect-square place-items-center rounded-full border-2 border-jungle bg-jungle/90 text-paper ${TILT[i] ?? ""}`
                    : "grid aspect-square place-items-center rounded-full border-2 border-dashed border-ink/40 bg-white/35"
              }
            >
              {isFree ? (
                <span>
                  <span className="caps block text-[3.25cqw]">Grátis</span>
                  <span className="caps mt-[0.4cqw] block text-[2.25cqw] tracking-[0.06em]">7.º corte</span>
                </span>
              ) : isStamped ? (
                <span className="text-[4cqw] leading-none">★</span>
              ) : (
                <span className="caps text-[2.85cqw] text-ink/30">{i + 1}</span>
              )}
            </li>
          )
        })}
      </InView>

      <p className="absolute top-[38.2cqw] left-[5.2cqw] text-[3.1cqw] text-ink/80">
        Cada corte, um carimbo. <b className="font-extrabold text-ink">Ao 7.º não pagas.</b>
      </p>

      {/* The site footer: yellow line over ink, with the contacts */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[17.2cqw] border-t-[1.05cqw] border-yellow bg-ink" />
      <div className="absolute bottom-[2.5cqw] left-[5.2cqw] leading-[1.2] text-paper">
        <p className="caps text-[2.8cqw] tracking-[0.08em] text-yellow">Marca online</p>
        <p className="font-display mt-[0.5cqw] text-[4.2cqw]">tarzansbarbershop.com</p>
        <p className="mt-[0.9cqw] flex items-center gap-[1.2cqw] text-[2.8cqw] text-paper/75">
          <svg viewBox="0 0 24 24" className="h-[3.3cqw] w-[3.3cqw]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <circle cx="12" cy="12" r="4.2" />
            <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
          </svg>
          @{INSTAGRAM_HANDLE}
        </p>
      </div>

      {/* QR to the site on a paper tile with a yellow offset shadow, over the band */}
      <div className="absolute right-[5.2cqw] bottom-[3.8cqw] w-[19.5cqw] rounded-[1.2cqw] border-2 border-ink bg-[var(--card)] p-[1.4cqw] shadow-[1.05cqw_1.05cqw_0_var(--yellow)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG */}
        <img src="/qr-site.svg" alt="QR code para tarzansbarbershop.com" className="block w-full" />
      </div>
    </div>
  )
}
