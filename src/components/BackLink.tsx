"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, X } from "lucide-react"
import { hasNavigatedInApp, onPreviousPathChange, previousInAppPath } from "@/components/TopLoader"
import { isPlainClick, navigateWithTransition } from "@/lib/page-transition"
import { cn } from "@/lib/utils"

/**
 * Sign-in steps (client and admin). Never a place to go "back" to: once
 * signed in they just send the visitor on again.
 */
export const isSignInPath = (path: string | null) =>
  !!path &&
  (path.startsWith("/conta/entrar") || path.startsWith("/conta/registo") || path.startsWith("/admin/login"))

/** The "← Voltar" pill (also the booking steps' own back button). */
export const BACK_PILL = cn(
  "sheen group mb-5 inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper py-1.5 pr-4 pl-3 text-sm font-bold text-ink",
  "shadow-[2px_2px_0_var(--ink)] transition hover:-translate-x-px hover:-translate-y-px hover:bg-yellow hover:shadow-[3px_3px_0_var(--ink)]",
  "active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
)

/**
 * "← Voltar", a pill. Goes back in the browser history when the visitor got
 * here from another page of the site; otherwise (opened from a link, a
 * reload, or straight after signing in) it goes to `href`. With `fixed`,
 * always goes to `href` (e.g. a step of a sign-in flow). Either way with the
 * "back" page transition. Before hydration it's a plain link to `href`.
 * With `onlyWithHistory`, shows only when there is a page of the site to go
 * back to (for pages that also have a CloseLink).
 */
export function BackLink({
  href,
  label = "Voltar",
  fixed = false,
  onlyWithHistory = false,
  className,
}: {
  href: string
  label?: string
  fixed?: boolean
  onlyWithHistory?: boolean
  className?: string
}) {
  const router = useRouter()
  const previous = useSyncExternalStore(onPreviousPathChange, previousInAppPath, () => null)
  if (onlyWithHistory && (previous === null || isSignInPath(previous))) return null
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (!isPlainClick(e, href)) return
        e.preventDefault()
        const historyBack = !fixed && hasNavigatedInApp() && !isSignInPath(previousInAppPath())
        navigateWithTransition("back", historyBack ? () => router.back() : () => router.push(href))
      }}
      className={cn(BACK_PILL, className)}
    >
      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      {label}
    </Link>
  )
}

/** Round "✕" for a card's corner: always goes to `href`, with the "back" page transition. */
export function CloseLink({ href, className }: { href: string; className?: string }) {
  const router = useRouter()
  return (
    <Link
      href={href}
      aria-label="Fechar"
      title="Fechar"
      onClick={(e) => {
        if (!isPlainClick(e, href)) return
        e.preventDefault()
        navigateWithTransition("back", () => router.push(href))
      }}
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-ink transition hover:bg-yellow",
        className,
      )}
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </Link>
  )
}
