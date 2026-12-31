/* Dope off-canvas menu: burger opens the sidebar over a dimmer. */
export function initOffCanvas() {
  const burger = document.querySelector(".js-burger")
  const canvas = document.querySelector("#off-canvas")

  if (!burger || !canvas) {
    return
  }

  const closeButton = canvas.querySelector(".canvas-close")
  const dimmer = document.querySelector(".dimmer")
  const root = document.documentElement
  let scrollPosition = 0

  const isOpen = () => root.classList.contains("canvas-opened")

  const open = () => {
    scrollPosition = window.scrollY
    root.style.setProperty("--gh-navigation-scroll-top", `${-scrollPosition}px`)
    root.classList.add("canvas-opened", "canvas-visible", "gh-navigation-open")
    burger.setAttribute("aria-expanded", "true")
    canvas.setAttribute("aria-hidden", "false")
    dimmer?.classList.add("is-open")
    closeButton?.focus({ preventScroll: true })
  }

  const close = ({ restoreFocus = false } = {}) => {
    if (!isOpen()) {
      return
    }

    root.classList.remove("canvas-opened", "canvas-visible", "gh-navigation-open")
    root.style.removeProperty("--gh-navigation-scroll-top")
    burger.setAttribute("aria-expanded", "false")
    canvas.setAttribute("aria-hidden", "true")
    dimmer?.classList.remove("is-open")
    window.scrollTo({ top: scrollPosition, behavior: "instant" })

    if (restoreFocus) {
      burger.focus({ preventScroll: true })
    }
  }

  burger.addEventListener("click", () => {
    if (isOpen()) {
      close({ restoreFocus: true })
    } else {
      open()
    }
  })

  closeButton?.addEventListener("click", () => close({ restoreFocus: true }))
  dimmer?.addEventListener("click", () => close({ restoreFocus: true }))
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      close({ restoreFocus: true })
    }
  })
}
