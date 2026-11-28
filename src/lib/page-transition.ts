// Page transitions (browser only), as on the account button: going in, the
// page recedes, blurred, and the next one arrives; going back, the reverse
// (the CSS is in globals.css, under html[data-vt]).
//
// The navigation runs inside document.startViewTransition: the browser
// freezes a picture of the old page, the new route renders, and
// PageTransitionDone (in the root layout) says when it's in, so the two
// pictures can animate. Without the API, or with reduced motion, it's a
// plain navigation.

import type { MouseEvent } from "react"

export type Direction = "forward" | "back"

/** The pending transition's "new page is in" (null when none is waiting). */
let finish: (() => void) | null = null

/** Longest the old page stays frozen waiting for the new one. */
const MAX_WAIT_MS = 1500

export function navigateWithTransition(direction: Direction, navigate: () => void): void {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    navigate()
    return
  }
  finish?.()
  const root = document.documentElement
  root.dataset.vt = direction
  const vt = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer)
          if (finish === done) finish = null
          resolve()
        }
        const timer = setTimeout(done, MAX_WAIT_MS)
        finish = done
        navigate()
      }),
  )
  // A skipped transition rejects these; nothing to do about it
  vt.ready.catch(() => {})
  vt.finished
    .catch(() => {})
    .finally(() => {
      if (root.dataset.vt === direction) delete root.dataset.vt
    })
}

/** The new route has rendered (called by PageTransitionDone). */
export function routeRendered(): void {
  finish?.()
}

/** Whether a link click should be left to the browser (new tab, other site, same page…). */
export function isPlainClick(e: MouseEvent<HTMLAnchorElement>, href: string): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false
  const url = new URL(href, window.location.href)
  return url.origin === window.location.origin && url.pathname + url.search !== window.location.pathname + window.location.search
}
