/* Library shelf, ported from Writebook's library_controller.js.
 * The shelf is a plain list until this module marks it ready; the selected
 * course becomes a six-sided object and the rest fan out around it.
 */
const MAX_VISIBLE_DISTANCE = 3
const SWIPE_DISTANCE = 48
const SWIPE_SUPPRESSION = 250

export function initLibrary() {
  const element = document.querySelector("[data-library]")

  if (element) {
    const shelf = new LibraryShelf(element)
    shelf.start()
  }
}

class LibraryShelf {
  #index = 0
  #pointerStart = null
  #swipedAt = 0
  #renderFrame = null

  constructor(element) {
    this.element = element
    this.books = [ ...element.querySelectorAll("[data-library-target='book']") ]
    this.previousButton = element.querySelector("[data-library-target='previous']")
    this.nextButton = element.querySelector("[data-library-target='next']")
    this.count = element.querySelector("[data-library-target='count']")
  }

  start() {
    this.#index = Math.min(Math.max(this.#index, 0), this.books.length - 1)
    this.element.classList.add("library--ready")
    this.#render()
    this.#bind()

    const observer = new ResizeObserver(() => this.#scheduleRender())
    observer.observe(this.element)
    document.fonts?.ready.then(() => this.#scheduleRender())
    this.#focus()

    window.addEventListener("pageshow", () => this.#focus())
  }

  #focus() {
    if (document.activeElement === document.body) {
      this.element.focus({ preventScroll: true })
    }
  }

  #bind() {
    this.previousButton?.addEventListener("click", () => this.#select(this.#index - 1))
    this.nextButton?.addEventListener("click", () => this.#select(this.#index + 1))
    this.element.addEventListener("click", (event) => this.#onClick(event))
    this.element.addEventListener("keydown", (event) => this.#onKeydown(event))
    this.element.addEventListener("pointerdown", (event) => this.#onPointerStart(event))
    this.element.addEventListener("pointerup", (event) => this.#onPointerEnd(event))
    this.element.addEventListener("pointercancel", () => {
      this.#pointerStart = null
    })
  }

  #onClick(event) {
    const book = event.target.closest("[data-library-target='book']")

    if (!book) {
      return
    }

    if (Date.now() - this.#swipedAt < SWIPE_SUPPRESSION) {
      event.preventDefault()
      return
    }

    const index = this.books.indexOf(book)

    if (index !== this.#index) {
      event.preventDefault()
      this.#select(index)
      this.element.focus({ preventScroll: true })
    } else if (!event.target.closest("a")) {
      openBook(book)
    }
  }

  #onKeydown(event) {
    if (event.key === "Enter") {
      if (event.target.closest("a, button, input, select, textarea")) {
        return
      }

      event.preventDefault()
      openBook(this.books[this.#index])
      return
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault()
      this.#select(this.#index - 1, { focus: true })
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      this.#select(this.#index + 1, { focus: true })
    } else if (event.key === "Home") {
      event.preventDefault()
      this.#select(0, { focus: true })
    } else if (event.key === "End") {
      event.preventDefault()
      this.#select(this.books.length - 1, { focus: true })
    }
  }

  #onPointerStart(event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return
    }

    this.#pointerStart = { x: event.clientX, y: event.clientY }
  }

  #onPointerEnd(event) {
    if (!this.#pointerStart) {
      return
    }

    const dx = event.clientX - this.#pointerStart.x
    const dy = event.clientY - this.#pointerStart.y
    this.#pointerStart = null

    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) <= Math.abs(dy)) {
      return
    }

    this.#swipedAt = Date.now()

    if (dx < 0) {
      this.#select(this.#index + 1)
    } else {
      this.#select(this.#index - 1)
    }
  }

  #select(index, { focus = false } = {}) {
    const clamped = Math.max(0, Math.min(index, this.books.length - 1))

    if (clamped === this.#index) {
      return
    }

    settleBook(this.books[this.#index])
    this.#index = clamped
    this.#render()

    if (focus) {
      this.element.focus({ preventScroll: true })
    }
  }

  #scheduleRender() {
    if (this.#renderFrame) {
      return
    }

    this.#renderFrame = requestAnimationFrame(() => {
      this.#renderFrame = null
      this.#render()
    })
  }

  #render() {
    if (this.books.length === 0) {
      return
    }

    const shelf = this.element.querySelector(".shelf")
    const stageWidth = shelf?.clientWidth || this.element.clientWidth
    const compact = stageWidth < 540
    const maxVisibleDistance = compact ? 1 : MAX_VISIBLE_DISTANCE
    const baseWidth = this.books[0].offsetWidth || 160
    const baseHeight = this.books[0].offsetHeight || baseWidth * 1.6
    const step = Math.min(baseWidth * 1.5, stageWidth * (compact ? 0.5 : 0.31))
    const selectedScale = compact ? 1.28 : 1.5
    const sideScale = compact ? 0.62 : 0.68
    const selectedOffset = ((selectedScale - 1) / 2) * baseHeight

    shelf?.style.setProperty("--shelf-top-offset", `${selectedOffset}px`)
    shelf?.style.setProperty("--shelf-book-bottom", `${selectedScale * baseHeight}px`)

    for (const [ index, book ] of this.books.entries()) {
      const distance = index - this.#index
      const absoluteDistance = Math.abs(distance)
      const selected = distance === 0
      const visible = absoluteDistance <= maxVisibleDistance
      const scale = selected
        ? selectedScale
        : Math.max(0.4, sideScale - (absoluteDistance - 1) * 0.09)
      const x = distance * step
      const y = selected ? 0 : Math.min(absoluteDistance * 8, 32)
      const rotateY = selected ? 0 : Math.max(-22, Math.min(22, -distance * 9))
      const z = absoluteDistance * -48

      book.style.transform = `translate3d(calc(-50% + ${x}px), ${y}px, ${z}px) rotateY(${rotateY}deg)`
      book.style.opacity = selected ? 1 : Math.max(0, 0.86 - (absoluteDistance - 1) * 0.14)
      book.style.zIndex = 100 - absoluteDistance
      book.style.pointerEvents = visible ? "" : "none"
      book.style.setProperty("--shelf-overhang", `${((scale - 1) / 2) * baseHeight}px`)
      book.toggleAttribute("inert", !visible)
      book.classList.toggle("is-selected", selected)
      book.setAttribute("aria-current", selected ? "true" : "false")

      if (selected) {
        clearSettle(book)
      }

      const scaleLayer = book.querySelector(".shelf__link-position")

      if (scaleLayer) {
        scaleLayer.style.transform = `scale(${scale})`
      }
    }

    this.#renderControls()
    this.#positionControls(shelf)
  }

  #positionControls(shelf) {
    const headings = this.books
      .map((book) => book.querySelector("h2"))
      .filter(Boolean)
    const selectedHeading = this.books[this.#index]?.querySelector("h2")

    if (!shelf || !selectedHeading || headings.length === 0) {
      return
    }

    const selectedBook = this.books[this.#index]
    const headingTop = selectedBook.offsetTop + selectedHeading.offsetTop
    const tallestHeading = Math.max(...headings.map((heading) => heading.offsetHeight))
    const contentBottom = Math.ceil(headingTop + tallestHeading)

    shelf.style.setProperty("--shelf-content-bottom", `${contentBottom}px`)
  }

  #renderControls() {
    const count = this.books.length

    if (this.count) {
      this.count.textContent = `${this.#index + 1} / ${count}`
      this.count.setAttribute("aria-label", `Course ${this.#index + 1} of ${count}`)
    }

    if (this.previousButton) {
      this.previousButton.disabled = this.#index === 0
    }

    if (this.nextButton) {
      this.nextButton.disabled = this.#index === count - 1
    }
  }
}

function settleBook(book) {
  const object = book?.querySelector(".shelf__object")

  if (!object || prefersReducedMotion() || getComputedStyle(object).transform === "none") {
    return
  }

  clearSettle(book)
  object.animate(
    [ { transform: getComputedStyle(object).transform }, { transform: "none" } ],
    { duration: 480, easing: "cubic-bezier(0.16, 1, 0.3, 1)", id: "shelf-settle" }
  )
}

function openBook(book) {
  if (!book) {
    return
  }

  // Locked cards open Portal through book_locks.js, which intercepts the click.
  if (book.dataset.bookLocked === "true") {
    book.click()
    return
  }

  const href = book.dataset.libraryHref

  if (href) {
    window.location.assign(href)
  }
}

function clearSettle(book) {
  book?.querySelector(".shelf__object")?.getAnimations()
    .filter((animation) => animation.id === "shelf-settle")
    .forEach((animation) => animation.cancel())
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}
