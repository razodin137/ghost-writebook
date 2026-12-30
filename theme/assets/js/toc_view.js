/* TOC view preference, ported from Writebook's toc_view_controller.js.
 * Remembers list or grid across visits in a cookie.
 */
import { readCookie, setCookie } from "./cookie_helpers.js"

export function initTocView() {
  const container = document.querySelector("[data-toc-view-id]")

  if (!container) {
    return
  }

  const id = container.dataset.tocViewId
  const switches = [ ...container.querySelectorAll("[data-toc-view-type]") ]
  const saved = readCookie(id) || "grid"

  for (const toggle of switches) {
    toggle.checked = toggle.dataset.tocViewType === saved
    toggle.addEventListener("change", () => setCookie(id, toggle.dataset.tocViewType))
  }
}
