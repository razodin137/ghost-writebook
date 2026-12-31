/* Page navigation shortcuts: ArrowLeft/ArrowRight move to the previous or
 * next page of the current book when focus is not in an interactive element.
 */
export function initPageNav() {
  const previous = document.querySelector(".book__page-nav-slot--prev a")
  const next = document.querySelector(".book__page-nav-slot--next a")

  if (!previous && !next) {
    return
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }

    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return
    }

    if (document.documentElement.classList.contains("canvas-opened") || isInteractive(event.target) || hasSelection()) {
      return
    }

    const target = event.key === "ArrowLeft" ? previous : next

    if (!target) {
      return
    }

    event.preventDefault()
    window.location.assign(target.href)
  })
}

function isInteractive(target) {
  if (!(target instanceof Element)) {
    return false
  }

  return Boolean(
    target.closest(
      "a, button, input, textarea, select, summary, [contenteditable='true'], [role='textbox'], [role='button'], [role='link']"
    )
  )
}

function hasSelection() {
  const selection = window.getSelection()

  return Boolean(selection && !selection.isCollapsed && selection.toString().trim())
}
