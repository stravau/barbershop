import { cn } from "@/lib/utils"

/**
 * Type-only version of the logo ("TARZAN'S" slab + "Barbershop" script).
 * The illustrated logo turns to mush at small sizes, so this is what the
 * header, footer and other small placements use. Scale it with font-size.
 */
export function Wordmark({
  className,
  tone = "ink",
  variant = "plain",
}: {
  className?: string
  tone?: "ink" | "inverted"
  /** "banner": the logo's ribbon (black band, yellow edge), drawn in CSS so it stays sharp */
  variant?: "plain" | "banner"
}) {
  if (variant === "banner") {
    return (
      <span className={cn("ribbon", className)}>
        <span className="font-display text-yellow">TARZAN&apos;S</span>
        <span className="font-script -mt-[0.12em] text-[0.62em] text-paper">
          <span className="text-yellow">★</span> Barbershop <span className="text-yellow">★</span>
        </span>
      </span>
    )
  }
  return (
    <span className={cn("inline-flex flex-col items-start leading-none", className)}>
      <span
        className={cn(
          "font-display",
          tone === "ink" ? "text-ink" : "text-yellow",
        )}
      >
        TARZAN&apos;S
      </span>
      <span
        className={cn(
          "font-script text-[0.8em] -mt-[0.28em] ml-[1.6em] -rotate-3",
          tone === "ink" ? "text-jungle" : "text-paper",
        )}
      >
        Barbershop
      </span>
    </span>
  )
}
