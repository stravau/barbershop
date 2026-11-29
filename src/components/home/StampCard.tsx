"use client"

import { Suspense } from "react"
import { StampCardFace } from "@/components/StampCardFace"
import { useStamps } from "./AccountSummary"

/** The home page's loyalty card: an example, or the signed-in client's own stamps. */
export function StampCard() {
  return (
    <Suspense fallback={<StampCardFace stamped={EXAMPLE_STAMPS} own={false} />}>
      <OwnStampCard />
    </Suspense>
  )
}

const EXAMPLE_STAMPS = 3

function OwnStampCard() {
  const { stamped, own } = useStamps(EXAMPLE_STAMPS)
  return <StampCardFace stamped={stamped} own={own} />
}
