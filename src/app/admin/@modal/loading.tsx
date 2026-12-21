/** While a pop-up's content loads (the pop-up itself is already open). */
export default function PopupLoading() {
  return (
    <div role="status" aria-label="A carregar">
      <span className="bone block h-8 w-56 max-w-full" />
      <span className="bone mt-3 block h-4 w-72 max-w-full" />
      <span className="bone mt-8 block h-4 w-3/4" />
      <span className="bone mt-3 block h-4 w-2/3" />
      <span className="bone mt-3 block h-4 w-1/2" />
    </div>
  )
}
