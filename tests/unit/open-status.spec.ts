import { expect, test } from "@playwright/test"
import { openStatus, openStatusText } from "@/lib/open-status"

// Lisbon is UTC+0 in winter: these UTC times are Lisbon times
const at = (iso: string) => new Date(`${iso}Z`)

test("open while the barber is working, with when it ends", () => {
  // Monday 2026-11-30 12:00 — Setúbal 10h–15h30
  const s = openStatus(at("2026-11-30T12:00:00"))
  expect(s).toEqual({ open: true, city: "Setúbal", until: "15h30" })
  expect(openStatusText(s!)).toBe("Aberto agora em Setúbal, até às 15h30")
})

test("closed: the next stretch today, tomorrow or later in the week", () => {
  // Monday 16:00, between 10h–15h30 and 18h30–21h
  expect(openStatusText(openStatus(at("2026-11-30T16:00:00"))!)).toBe("Fechado · abre hoje às 18h30, em Setúbal")
  // Monday 22:00 -> Tuesday 11h30
  expect(openStatusText(openStatus(at("2026-11-30T22:00:00"))!)).toBe("Fechado · abre amanhã às 11h30, em Setúbal")
  // Saturday 2026-11-28 13:00 (after Lisboa's 10h–12h30) -> Monday
  expect(openStatusText(openStatus(at("2026-11-28T13:00:00"))!)).toBe("Fechado · abre na segunda às 10h, em Setúbal")
  // Thursday 22:00 -> Friday in Lisboa
  expect(openStatusText(openStatus(at("2026-12-03T22:00:00"))!)).toBe("Fechado · abre amanhã às 17h, em Lisboa")
})
