"use client"

import { useEffect, useRef, useState } from "react"

/**
 * A box that knows when it's first on screen: data-inview goes "false" →
 * "true" once (CSS hangs entrance animations on it, e.g. .stamp-in). Before
 * hydration the attribute is absent, so nothing is hidden without JS.
 */
export function InView({
  as: Tag = "div",
  className,
  children,
  ...rest
}: {
  as?: "div" | "ol" | "ul"
  className?: string
  children: React.ReactNode
} & React.AriaAttributes) {
  const ref = useRef<HTMLDivElement>(null)
  // One ref type for the three tags
  const Box = Tag as "div"
  const [state, setState] = useState<"false" | "true" | undefined>(undefined)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    // Already on screen when the page opens: animate straight away
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("true")
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    setState((s) => s ?? "false")
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Box ref={ref} data-inview={state} className={className} {...rest}>
      {children}
    </Box>
  )
}
