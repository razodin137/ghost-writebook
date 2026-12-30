/* Sidebar state, ported from Writebook's sidebar_controller.js.
 * Remembers whether the TOC sidebar was open.
 */
import { readCookie, setCookie } from "./cookie_helpers.js"

export function initSidebar() {
  const toggle = document.querySelector("#sidebar-toggle")

  if (!toggle) {
    return
  }

  toggle.checked = readCookie("sidebar-open") === "true"
  toggle.addEventListener("change", () => {
    setCookie("sidebar-open", toggle.checked.toString())
  })
}
