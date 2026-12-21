/**
 * Whether an admin address opens in a pop-up over the page that was there.
 * These are the pages in app/admin/@modal: keep the two in step.
 */
export function isAdminPopup(pathname: string): boolean {
  return /^\/admin\/(booking\/.+|clientes\/.+|nova|seguranca)$/.test(pathname)
}
