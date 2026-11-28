"use client"

import { useEffect, useState } from "react"
import { openStatus, openStatusText, type OpenStatus } from "@/lib/open-status"
import { cn } from "@/lib/utils"

/**
 * "Aberto agora em Setúbal, até às 20h" / "Fechado · abre amanhã às 9h…",
 * with a live dot. Worked out in the browser (and again every minute), so a
 * cached page never shows a stale status; nothing shows before that.
 */
export function OpenNow({ className }: { className?: string }) {
  const [status, setStatus] = useState<OpenStatus>(null)
  useEffect(() => {
    const tick = () => setStatus(openStatus())
    tick()
    const timer = setInterval(tick, 60_000)
    return () => clearInterval(timer)
  }, [])
  if (!status) return null
  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 border-ink bg-paper px-3 py-1 text-sm font-semibold",
        className,
      )}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
        {status.open && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3fbf57] opacity-70 motion-reduce:animate-none" />
        )}
        <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", status.open ? "bg-[#3fbf57]" : "bg-yellow ring-1 ring-ink")} />
      </span>
      {openStatusText(status)}
    </p>
  )
}
