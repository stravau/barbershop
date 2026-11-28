"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

export interface WeekStripDay {
  /** 0 = Sunday … 6 = Saturday */
  dow: number
  /** "Segunda" */
  name: string
  /** The city that day (Lisboa gets the yellow outline) and its hours */
  city: string
  lisboa: boolean
  hours: string[]
}

/** Day of the week in Lisbon right now (0 = Sunday). */
function lisbonDow(): number {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", weekday: "short" }).format(new Date())
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name)
}

/**
 * The week as a strip of day tickets, one per open day: the city and its
 * hours. Setúbal days have a cream outline, Lisboa days a yellow one; today
 * is filled in yellow (worked out in the browser, so a cached page never
 * shows yesterday).
 */
export function WeekStrip({ days }: { days: WeekStripDay[] }) {
  const [today, setToday] = useState<number | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the day is only known in the browser
    setToday(lisbonDow())
  }, [])

  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {days.map((d) => {
        const isToday = d.dow === today
        return (
          <li
            key={d.dow}
            aria-current={isToday ? "date" : undefined}
            className={cn(
              "flex flex-col rounded-lg border-2 p-3 tabular-nums transition-colors sm:p-4",
              isToday
                ? "border-yellow bg-yellow text-ink shadow-[4px_4px_0_var(--ink)]"
                : d.lisboa
                  ? "border-yellow/80"
                  : "border-paper/50",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={cn("caps text-sm", isToday ? "text-ink" : "text-paper/70")}>{d.name}</span>
              {isToday && (
                <span className="caps rounded-full bg-ink px-1.5 py-px text-[0.6rem] leading-none text-yellow">Hoje</span>
              )}
            </div>
            <p className={cn("font-display mt-1 text-xl", isToday ? "text-ink" : "text-yellow")}>{d.city}</p>
            <div className={cn("mt-2 border-t pt-2 font-semibold", isToday ? "border-ink/25" : "border-paper/25")}>
              {d.hours.map((h) => (
                <span key={h} className="block">
                  {h}
                </span>
              ))}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
