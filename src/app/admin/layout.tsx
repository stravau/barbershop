import { isAdmin } from "@/lib/admin-auth"
import { AdminPopup } from "./_components/AdminPopup"

/**
 * The admin's main pages, with the pages under @modal opening in a pop-up
 * over them (each keeps its own address; see lib/admin-popups.ts).
 */
export default async function AdminLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <>
      {children}
      <AdminPopup closeHref={(await isAdmin()) ? "/admin" : "/"}>{modal}</AdminPopup>
    </>
  )
}
