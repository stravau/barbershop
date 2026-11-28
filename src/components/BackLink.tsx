"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { hasNavigatedInApp, previousInAppPath } from "@/components/TopLoader"
import { cn } from "@/lib/utils"

/**
 * Sign-in steps (client and admin). Never a place to go "back" to: once
 * signed in they just send the visitor on again.
 */
export const isSignInPath = (path: string | null) =>
  !!path &&
  (path.startsWith("/conta/entrar") || path.startsWith("/conta/registo") || path.startsWith("/admin/login"))

/**
 * "← Voltar", a pill. Goes back in the browser history when the visitor got
 * here from another page of the site; otherwise (opened from a link, a
 * reload, or straight after signing in) it goes to `href`. With `fixed`,
 * always goes to `href` (e.g. a step of a sign-in flow). Before hydration
 * it's a plain link to `href`.
 */
export function BackLink({
  href,
  label = "Voltar",
  fixed = false,
  className,
}: {
  href: string
  label?: string
  fixed?: boolean
  className?: string
}) {
  const router = useRouter()
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (fixed || !hasNavigatedInApp() || isSignInPath(previousInAppPath())) return
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        router.back()
      }}
      className={cn(
        "group mb-5 inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-card py-1.5 pr-4 pl-3 text-sm font-bold text-ink",
        "shadow-[2px_2px_0_var(--ink)] transition hover:-translate-x-px hover:-translate-y-px hover:bg-yellow hover:shadow-[3px_3px_0_var(--ink)]",
        "active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
        className,
      )}
    >
      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      {label}
    </Link>
  )
}
