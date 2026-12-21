"use client"

import { useEffect, useState } from "react"

/**
 * While `pending` (a server action running), re-renders the component now and
 * then. React can miss that the action's redirect has arrived and leave the
 * form waiting for good; any update here makes it look again (seen with
 * Next 16.2 / React 19.2, nearly always inside the admin's pop-up).
 */
export function useKeepRendering(pending: boolean): void {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => tick((n) => n + 1), 250)
    return () => clearInterval(timer)
  }, [pending])
}
