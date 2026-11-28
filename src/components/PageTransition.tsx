"use client"

import { useLayoutEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { isPlainClick, navigateWithTransition, routeRendered, type Direction } from "@/lib/page-transition"

/** In the root layout: tells a pending page transition that the new route is in. */
export function PageTransitionDone() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  useLayoutEffect(() => {
    routeRendered()
  }, [pathname, searchParams])
  return null
}

/** A link that goes to its page with the page transition ("forward" by default). */
export function TransitionLink({
  href,
  direction = "forward",
  onClick,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { href: string; direction?: Direction }) {
  const router = useRouter()
  return (
    <Link
      href={href}
      {...props}
      onClick={(e) => {
        onClick?.(e)
        if (!isPlainClick(e, href)) return
        e.preventDefault()
        navigateWithTransition(direction, () => router.push(href))
      }}
    />
  )
}
