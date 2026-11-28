"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/** Day of the week in Lisbon right now (0 = Sunday). */
function lisbonDow(): number {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", weekday: "short" }).format(new Date())
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name)
}

/**
 * One line of a city's hours ("Seg–Qui · 9h–13h / 14h–20h"). The line that
 * includes today is picked out with a yellow "Hoje" tag. Worked out in the
 * browser after it loads, so a cached page never shows yesterday.
 */
export function HoursRow({ days, hours, dows }: { days: string; hours: string[]; dows: number[] }) {
  const [today, setToday] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the day is only known in the browser
    setToday(dows.includes(lisbonDow()))
  }, [dows])
  return (
    <li
      className={cn(
        "-mx-1.5 flex items-baseline justify-between gap-2 rounded-md px-1.5 py-0.5 transition-colors",
        today && "bg-paper/10",
      )}
    >
      <span className={cn("caps flex flex-wrap items-center gap-x-1.5 text-sm", today ? "text-yellow" : "text-paper/70")}>
        {days}
        {today && (
          <span className="rounded-full bg-yellow px-1.5 py-px text-[0.6rem] leading-none text-ink">Hoje</span>
        )}
      </span>
      {/* A day can have several periods: one per line */}
      <span className="text-right font-semibold">
        {hours.map((hh) => (
          <span key={hh} className="block">
            {hh}
          </span>
        ))}
      </span>
    </li>
  )
}
