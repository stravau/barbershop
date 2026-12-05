"use client"

import { useEffect, useState } from "react"
import { Spinner } from "./Spinner"

/**
 * A plain link to a page that takes a moment (e.g. off to Google): once
 * clicked, the spinner takes the icon's place and the button shows it's
 * busy until the page goes (or comes back from the back/forward cache).
 */
export function PendingLink({
  href,
  icon,
  className,
  children,
}: {
  href: string
  icon?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(false)
    }
    window.addEventListener("pageshow", onShow)
    return () => window.removeEventListener("pageshow", onShow)
  }, [])

  return (
    <a
      href={href}
      aria-busy={busy}
      onClick={(e) => {
        if (busy) e.preventDefault()
        else if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setBusy(true)
      }}
      className={className}
    >
      {busy ? <Spinner /> : icon} {children}
    </a>
  )
}
