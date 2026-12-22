"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, X } from "lucide-react"
import { isAdminPopup } from "@/lib/admin-popups"

const pathOf = (url: string) => url.split("?")[0]

/** The pop-ups opened one from another, up to the current one (last). */
function follow(trail: string[], url: string): string[] {
  const seen = trail.findIndex((u) => pathOf(u) === pathOf(url))
  return [...(seen === -1 ? trail : trail.slice(0, seen)), url]
}

/**
 * The admin's pop-up, on the native <dialog>. The address decides whether
 * it's open, so links, reloads and the browser's back button all work.
 * Closing (✕, Esc or a click outside) returns to the page behind it;
 * "Voltar" shows only when this pop-up was opened from another one.
 */
export function AdminPopup({ closeHref, children }: { closeHref: string; children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const query = useSearchParams().toString()
  const url = query ? `${pathname}?${query}` : pathname
  const open = isAdminPopup(pathname)

  // The page behind (null when the pop-up was opened straight from its address)
  const [behind, setBehind] = useState<string | null>(open ? null : url)
  if (!open && behind !== url) setBehind(url)

  const [trail, setTrail] = useState<string[]>(open ? [url] : [])
  if (open && trail.at(-1) !== url) setTrail(follow(trail, url))
  if (!open && trail.length > 0) setTrail([])
  const previous = trail.at(-2)

  const ref = useRef<HTMLDialogElement>(null)
  // Something was typed: a stray click outside mustn't throw it away
  const edited = useRef(false)
  const pressedOutside = useRef(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    dialog.scrollTop = 0
    edited.current = false
  }, [open, url])

  return (
    <dialog
      ref={ref}
      data-admin-popup=""
      aria-label="Detalhe"
      onClose={() => {
        // Closed by the visitor (not because the address already changed)
        if (isAdminPopup(window.location.pathname)) router.replace(behind ?? closeHref, { scroll: false })
      }}
      onInput={() => (edited.current = true)}
      // Presses on the backdrop land on the <dialog> itself
      onPointerDown={(e) => (pressedOutside.current = e.target === ref.current)}
      onClick={(e) => {
        if (e.target === ref.current && pressedOutside.current && !edited.current) ref.current?.close()
      }}
      className="m-auto max-h-[min(85dvh,52rem)] w-[min(38rem,calc(100vw-1.5rem))] max-w-none overflow-y-auto overscroll-contain rounded-lg border-2 border-ink bg-paper p-0 text-left text-ink shadow-[6px_6px_0_var(--ink)] backdrop:bg-ink/50 open:animate-[dialog-in_.2s_ease-out] motion-reduce:animate-none"
    >
      {open && (
        <>
          {/* Floats over the content's corner, so it takes no room of its own */}
          <div className="sticky top-0 z-20 h-0">
            {previous && (
              <button
                type="button"
                onClick={() => router.replace(previous, { scroll: false })}
                className="absolute top-2 left-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-bold transition hover:bg-yellow"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar
              </button>
            )}
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fechar"
              title="Fechar"
              className="absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-paper transition hover:bg-yellow"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {/* Focus starts here rather than on ✕ (which would show its focus ring) */}
          <div tabIndex={-1} autoFocus className={`px-4 pb-6 outline-none sm:px-6 ${previous ? "pt-12" : "pt-5"}`}>
            {children}
          </div>
        </>
      )}
    </dialog>
  )
}
