import { isAdmin } from "@/lib/admin-auth"
import AgendaPage from "./page"

/**
 * What's behind a pop-up opened straight from its address (a link, a
 * reload): the agenda, or nothing for the email links used without a session.
 */
export default async function BehindPopup() {
  if (!(await isAdmin())) return null
  return <AgendaPage searchParams={Promise.resolve({})} />
}
