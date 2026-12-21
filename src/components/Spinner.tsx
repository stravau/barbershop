"use client"

import { useFormStatus } from "react-dom"
import { useKeepRendering } from "@/lib/use-keep-rendering"
import { cn } from "@/lib/utils"

/**
 * A small turning ring in the text's colour, the size of the text: shown on
 * a button (or next to a label) while its click is being worked on.
 */
export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("spinner", className)} />
}

/**
 * Inside a form: the spinner while the form is being sent, else `children`
 * (e.g. the button's icon), so the button keeps its size.
 */
export function FormPending({ children = null }: { children?: React.ReactNode }) {
  const { pending } = useFormStatus()
  useKeepRendering(pending)
  return pending ? <Spinner /> : children
}
