/* Print mode for the per-book print document emitted by tag.hbs. The ?print
 * query is the shareable entry point, so the fork's print page maps onto the
 * book's own URL with a mode switch instead of a separate route.
 *
 * Posts and pages print themselves in place: their buttons call the browser
 * print dialog and print.css strips the page chrome around the article.
 */
const PRINT_QUERY = "print"

export function initPrintView() {
  document.querySelectorAll("[data-print-current], [data-print-action]").forEach((button) => {
    button.addEventListener("click", () => {
      window.print()
    })
  })

  const printBook = document.querySelector("[data-print-book]")

  if (!printBook) {
    return
  }

  const { body } = document
  const trigger = document.querySelector("[data-print-book-link]")

  const isPrintRequest = () => new URLSearchParams(window.location.search).has(PRINT_QUERY)

  const showPrintLayout = () => {
    body.classList.add("print-layout")
    window.scrollTo(0, 0)
  }

  const hidePrintLayout = () => {
    body.classList.remove("print-layout")
  }

  trigger?.addEventListener("click", (event) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    event.preventDefault()

    if (!isPrintRequest()) {
      const url = new URL(window.location.href)

      url.searchParams.set(PRINT_QUERY, "1")
      window.history.pushState({ print: true }, "", url)
    }

    showPrintLayout()
  })

  window.addEventListener("popstate", () => {
    if (isPrintRequest()) {
      showPrintLayout()
    } else {
      hidePrintLayout()
    }
  })

  if (isPrintRequest()) {
    showPrintLayout()
  }
}
