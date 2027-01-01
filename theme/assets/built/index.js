/* Bundled theme script (generated from assets/js/*.js). */

/* cookie_helpers.js */
/* Cookie helpers, ported from Writebook (cookie_helpers.js). */
function setCookie(name, value = "", days = 365) {
  const date = new Date()
  date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000)

  document.cookie = `${name}=${value}; expires=${date.toUTCString()}; path=/`
}

function readCookie(name) {
  const nameEQ = `${name}=`

  for (const cookie of document.cookie.split(";")) {
    const trimmed = cookie.trimStart()

    if (trimmed.startsWith(nameEQ)) {
      return trimmed.slice(nameEQ.length)
    }
  }

  return null
}

/* timing_helpers.js */
/* Timing helpers, ported from Writebook (timing_helpers.js). */
function nextFrame() {
  return new Promise(requestAnimationFrame)
}

/* reading_progress.js */
/* Reading progress, ported from Writebook (reading_progress_controller.js
 * and reading_tracker_controller.js). Book and leaf ids become the course and
 * lesson slugs; storage stays a cookie so progress survives the same way.
 * The cookie also carries an approximate percentage for the bookmark tracker.
 */

const BOOKMARK_ICON = `<svg viewBox="0 0 64 64" width="64px" height="64px" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="m17.01 54.01v-42.98c0-1.65685 1.34315-3 3-3h24c1.65685 0 3 1.34315 3 3v42.98c0 1.10457-.895431 2-2 2-.34994 0-.693756-.0918173-.997105-.266281l-11.5039-6.61564c-.308638-.17748-.688362-.17748-.997 0l-11.5046 6.6153c-.957413.550849-2.1801.221264-2.73095-.736149-.174564-.303405-.266442-.647312-.266451-.997351z" fill-rule="evenodd" fill="var(--color-marker)" />
</svg>`
const MIN_BOOKMARK_PERCENT = 4
const MAX_BOOKMARK_PERCENT = 96

function getReadingProgress(course) {
  const progress = readCookie(`reading_progress_${course}`)

  if (progress) {
    const [ lesson, lastReadParagraph, storedPercent ] = progress.split("/")
    const percent = storedPercent === undefined ? undefined : Number.parseFloat(storedPercent)

    return [
      lesson,
      Number.parseInt(lastReadParagraph, 10) || 0,
      Number.isFinite(percent) ? percent : undefined
    ]
  }

  return [ undefined, 0, undefined ]
}

function storeReadingProgress(course, lesson, lastReadParagraphIndex, percent) {
  const value = Number.isFinite(percent)
    ? `${lesson}/${lastReadParagraphIndex}/${Math.round(percent)}`
    : `${lesson}/${lastReadParagraphIndex}`

  setCookie(`reading_progress_${course}`, value)
}

function markLastReadCourse({ element, course, selector, className }) {
  const [ lesson, paragraphIndex, percent ] = getReadingProgress(course)
  const leafElement = lesson && element.querySelector(selector(lesson))

  if (!leafElement) {
    return
  }

  leafElement.classList.add(className)

  if (Number.isFinite(percent)) {
    setLeafProgress(leafElement, percent)
  } else if (paragraphIndex > 0) {
    updateLeafProgressFromPost(leafElement, paragraphIndex)
  }
}

function setLeafProgress(leafElement, percent) {
  const clamped = Math.max(0, Math.min(100, percent))
  leafElement.style.setProperty("--progress", `${clamped}%`)
}

function initShelfProgress() {
  document.querySelectorAll("[data-book-progress]").forEach((frame) => {
    const course = frame.dataset.bookProgress
    const [ lesson, , percent ] = getReadingProgress(course)
    const book = frame.closest(".shelf__book")
    const bookHref = book?.dataset.libraryHref

    if (!lesson || !book || !bookHref) {
      return
    }

    const href = new URL(bookHref, window.location.href)
    href.hash = `leaf_${lesson}`

    const link = document.createElement("a")
    const screenReader = document.createElement("span")
    const bookmark = document.createElement("span")
    const icon = document.createElement("span")

    link.className = "bookmark__link"
    link.href = href.href
    screenReader.className = "for-screen-reader"
    screenReader.textContent = `Continue reading ${book.dataset.libraryLabel || ""}`.trim()
    link.append(screenReader)

    bookmark.className = "bookmark"
    bookmark.setAttribute("aria-hidden", "true")
    bookmark.style.setProperty("--progress", `${bookmarkPercent(percent)}%`)
    icon.className = "bookmark__icon"
    icon.innerHTML = BOOKMARK_ICON
    bookmark.append(icon)

    frame.append(link, bookmark)
    frame.hidden = false
  })
}

function initBookProgress() {
  const panel = document.querySelector("[data-book-progress-panel]")

  if (!panel) {
    return
  }

  const book = panel.closest("[data-reading-progress-course]")
  const course = book?.dataset.readingProgressCourse

  if (!book || !course) {
    return
  }

  const [ lesson, , percent ] = getReadingProgress(course)
  const leaves = [ ...book.querySelectorAll(".toc .toc__leaf") ]
  const currentLeaf = leaves.find((leaf) => leaf.id === `leaf_${lesson}`)

  if (!currentLeaf) {
    return
  }

  const currentIndex = leaves.indexOf(currentLeaf)
  const continueLink = panel.querySelector("[data-book-continue]")
  const summary = panel.querySelector("[data-book-progress-summary]")
  const lessonHref = currentLeaf.querySelector("a[href]")?.getAttribute("href")

  if (continueLink) {
    continueLink.hidden = !lessonHref

    if (lessonHref) {
      continueLink.href = lessonHref
    }
  }

  if (summary) {
    summary.textContent = formatCourseProgress({
      position: currentIndex + 1,
      total: leaves.length,
      minutesLeft: remainingMinutes({ leaves, currentIndex, percent })
    })
  }

  panel.hidden = false
}

function bookmarkPercent(percent) {
  const value = Number.isFinite(percent) ? percent : 0

  return Math.min(MAX_BOOKMARK_PERCENT, Math.max(MIN_BOOKMARK_PERCENT, value))
}

function remainingMinutes({ leaves, currentIndex, percent }) {
  const currentPercent = Number.isFinite(percent)
    ? Math.max(0, Math.min(100, percent))
    : 0

  return Math.round(leaves.reduce((total, leaf, index) => {
    const minutes = Math.max(1, Number.parseInt(leaf.dataset.readingTime, 10) || 0)

    if (index > currentIndex) {
      return total + minutes
    }

    if (index === currentIndex) {
      return total + minutes * (1 - currentPercent / 100)
    }

    return total
  }, 0))
}

function formatCourseProgress({ position, total, minutesLeft }) {
  const lessonLabel = total === 1 ? "lesson" : "lessons"

  return `${position} of ${total} ${lessonLabel} · ~${minutesLeft} min left`
}

async function updateLeafProgressFromPost(leafElement, paragraphIndex) {
  const url = leafElement.querySelector("a.toc__title")?.getAttribute("href")

  if (!url) {
    return
  }

  try {
    const response = await fetch(url)

    if (!response.ok) {
      return
    }

    const html = await response.text()
    const page = new DOMParser().parseFromString(html, "text/html")
    const paragraphCount = page.querySelectorAll("main p").length

    if (paragraphCount > 1) {
      setLeafProgress(leafElement, (paragraphIndex / (paragraphCount - 1)) * 100)
    }
  } catch {
    // Keep the default bookmark position if the post cannot be fetched.
  }
}

/* reading_tracker.js */
/* Reading tracker, ported from Writebook (reading_tracker_controller.js).
 * Watches the paragraphs of a lesson and remembers the last one visible.
 */

async function observeReadingProgress({ course, lesson }) {
  const paragraphs = [ ...document.querySelectorAll("main p") ]
  const visibleParagraphs = new Set()

  let lastReadParagraphIndex = 0

  await nextFrame()
  scrollToLastReadParagraph({ paragraphs, course, lesson })

  await nextFrame()
  observeParagraphs({
    paragraphs,
    visibleParagraphs,
    onUpdate: (index) => {
      lastReadParagraphIndex = index
      storeProgress()
    }
  })

  storeProgress()

  function storeProgress() {
    storeReadingProgress(course, lesson, lastReadParagraphIndex, progressPercent())
  }

  function progressPercent() {
    return paragraphs.length > 1 ? (lastReadParagraphIndex / (paragraphs.length - 1)) * 100 : 0
  }
}

function scrollToLastReadParagraph({ paragraphs, course, lesson }) {
  const [ lastLesson, lastReadParagraphIndex ] = getReadingProgress(course)

  if (lastLesson === lesson && lastReadParagraphIndex > 0) {
    paragraphs[lastReadParagraphIndex]?.scrollIntoView({ behavior: "instant", block: "end" })
  }
}

function observeParagraphs({ paragraphs, visibleParagraphs, onUpdate }) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visibleParagraphs.add(entry.target)
      } else {
        visibleParagraphs.delete(entry.target)
      }
    }

    const sortedVisible = [ ...visibleParagraphs ]
      .toSorted((first, second) => paragraphs.indexOf(first) - paragraphs.indexOf(second))

    if (sortedVisible.length > 0) {
      const lastVisible = sortedVisible.at(-1)
      onUpdate(paragraphs.indexOf(lastVisible))
    }
  }, { threshold: 0.5 })

  paragraphs.forEach((paragraph) => observer.observe(paragraph))
}

/* library.js */
/* Library shelf, ported from Writebook's library_controller.js.
 * The shelf is a plain list until this module marks it ready; the selected
 * course becomes a six-sided object and the rest fan out around it.
 */
const MAX_VISIBLE_DISTANCE = 3
const SWIPE_DISTANCE = 48
const SWIPE_SUPPRESSION = 250

function initLibrary() {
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

/* spine_color.js */
/* Spine cloth: samples the book's cover image and picks the dominant hue,
 * weighted by chroma so photos lead and near-grayscale covers fall back to
 * the existing `--shelf-edge` (tag color or paper). Disposable: delete this
 * file and its import + call in index.js to go back to the fallback only.
 */
const SAMPLE_SIZE = 48
const HUE_BINS = 12
const BIN_WIDTH = (Math.PI * 2) / HUE_BINS
const MIN_CHROMA = 0.025
const MIN_LIGHTNESS = 0.12
const MAX_LIGHTNESS = 0.94
const MIN_SHARE = 0.12
const SPINE_LIGHTNESS = [ 0.55, 0.7 ]
const SPINE_CHROMA = [ 0.06, 0.14 ]
const CHROMA_BOOST = 1.4

function linearChannel(channel) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function toOklab(r, g, b) {
  const red = linearChannel(r)
  const green = linearChannel(g)
  const blue = linearChannel(b)
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

function zeroBins() {
  return Array.from({ length: HUE_BINS }).fill(0)
}

function spineColor(data) {
  const weights = zeroBins()
  const counts = zeroBins()
  const lSums = zeroBins()
  const aSums = zeroBins()
  const bSums = zeroBins()
  const total = data.length / 4

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] >= 128) {
      const [ lightness, a, b ] = toOklab(data[i], data[i + 1], data[i + 2])
      const chroma = Math.hypot(a, b)

      if (
        chroma >= MIN_CHROMA &&
        lightness >= MIN_LIGHTNESS &&
        lightness <= MAX_LIGHTNESS
      ) {
        const bin =
          Math.floor((Math.atan2(b, a) + Math.PI) / BIN_WIDTH) % HUE_BINS

        weights[bin] += chroma
        counts[bin] += 1
        lSums[bin] += lightness * chroma
        aSums[bin] += a * chroma
        bSums[bin] += b * chroma
      }
    }
  }

  let best = 0

  for (let bin = 1; bin < HUE_BINS; bin++) {
    if (weights[bin] > weights[best]) {
      best = bin
    }
  }

  let weight = 0
  let count = 0
  let lSum = 0
  let aSum = 0
  let bSum = 0

  for (const offset of [ -1, 0, 1 ]) {
    const bin = (best + offset + HUE_BINS) % HUE_BINS

    weight += weights[bin]
    count += counts[bin]
    lSum += lSums[bin]
    aSum += aSums[bin]
    bSum += bSums[bin]
  }

  if (!weight || count / total < MIN_SHARE) {
    return null
  }

  const lightness = lSum / weight
  const a = aSum / weight
  const b = bSum / weight
  const chroma = Math.hypot(a, b) * CHROMA_BOOST
  const hue = (Math.atan2(b, a) * 180) / Math.PI

  const spineLightness = Math.min(
    SPINE_LIGHTNESS[1],
    Math.max(SPINE_LIGHTNESS[0], lightness)
  )
  const spineChroma = Math.min(
    SPINE_CHROMA[1],
    Math.max(SPINE_CHROMA[0], chroma)
  )

  return `oklch(${Math.round(spineLightness * 100)}% ${spineChroma.toFixed(3)} ${Math.round((hue + 360) % 360) % 360})`
}

function sampleSpineColor(image) {
  try {
    const canvas = document.createElement("canvas")
    canvas.width = SAMPLE_SIZE
    canvas.height = SAMPLE_SIZE
    const context = canvas.getContext("2d")

    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)

    return spineColor(
      context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
    )
  } catch {
    return null
  }
}

function initSpineColor() {
  const library = document.querySelector("[data-library]")
  const track = library?.querySelector(".shelf__track")

  if (!library || !track || library.classList.contains("library--no-spine-detect")) {
    return
  }

  const cached = new WeakMap()
  const pending = new WeakSet()

  function apply(book) {
    if (book.dataset.spineColor === "manual") {
      return
    }

    if (cached.has(book)) {
      book.style.setProperty("--shelf-edge", cached.get(book))
      return
    }

    if (pending.has(book)) {
      return
    }

    const image = book.querySelector(".shelf__face--front img.book__cover")

    if (!image) {
      return
    }

    const resolve = () => {
      pending.delete(book)

      const color = sampleSpineColor(image)

      if (!color) {
        return
      }

      cached.set(book, color)

      if (book.classList.contains("is-selected")) {
        book.style.setProperty("--shelf-edge", color)
      }
    }

    pending.add(book)

    if (image.complete && image.naturalWidth) {
      resolve()
    } else {
      image.addEventListener("load", resolve, { once: true })
      image.addEventListener(
        "error",
        () => pending.delete(book),
        { once: true }
      )
    }
  }

  function update() {
    const selected = track.querySelector(".shelf__book.is-selected")

    if (selected) {
      apply(selected)
    }
  }

  new MutationObserver(update).observe(track, {
    attributes: true,
    attributeFilter: [ "class" ],
    subtree: true
  })

  update()
}

/* toc_view.js */
/* TOC view preference, ported from Writebook's toc_view_controller.js.
 * Remembers list or grid across visits in a cookie.
 */

function initTocView() {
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

/* page_nav.js */
/* Page navigation shortcuts: ArrowLeft/ArrowRight move to the previous or
 * next page of the current book when focus is not in an interactive element.
 */
function initPageNav() {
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

/* book_reading_time.js */
/* Book header reading time: sum the reading times of every page in a book.
 * Small books use the rendered TOC leaves; books that hit Ghost's 100-post
 * {{#get}} cap are summed through the paginated Content API instead.
 */
function initBookReadingTime() {
  const target = document.querySelector("[data-book-reading-time]")

  if (!target) {
    return
  }

  const leaves = [ ...document.querySelectorAll("[data-reading-time]") ]
  const domMinutes = sumLeaves(leaves)

  if (domMinutes > 0) {
    setBookReadingTime(target, domMinutes)
  }

  if (leaves.length >= 100) {
    updateFromContentApi(target, domMinutes)
  }
}

function sumLeaves(leaves) {
  return leaves.reduce(
    (total, leaf) => total + (Number.parseInt(leaf.dataset.readingTime, 10) || 0),
    0
  )
}

async function updateFromContentApi(target, fallbackMinutes) {
  const { bookTag, contentApiUrl, contentApiKey } = target.dataset

  if (!bookTag || !contentApiUrl || !contentApiKey) {
    return
  }

  try {
    const minutes = await fetchAllReadingMinutes({
      apiUrl: contentApiUrl.endsWith("/") ? contentApiUrl : `${contentApiUrl}/`,
      apiKey: contentApiKey,
      tag: bookTag
    })

    if (minutes > 0) {
      setBookReadingTime(target, minutes)
    } else if (fallbackMinutes > 0) {
      setBookReadingTime(target, fallbackMinutes)
    }
  } catch {
    // Keep the server-rendered TOC page total if the API request fails.
  }
}

async function fetchAllReadingMinutes({ apiUrl, apiKey, tag }) {
  let page = 1
  let totalPages
  let minutes = 0

  do {
    const url = new URL("posts/", apiUrl)
    url.searchParams.set("key", apiKey)
    url.searchParams.set("filter", `tag:${tag}`)
    url.searchParams.set("limit", "100")
    url.searchParams.set("page", String(page))

    const response = await fetch(url)

    if (!response.ok) {
      throw new Error(`Content API request failed: ${response.status}`)
    }

    const data = await response.json()

    for (const post of data.posts || []) {
      minutes += Math.max(1, Number(post.reading_time) || 0)
    }

    totalPages = data.meta?.pagination?.pages || 1
    page += 1
  } while (page <= totalPages)

  return minutes
}

function setBookReadingTime(target, minutes) {
  target.textContent = formatBookReadingTime(minutes, target.dataset.bookReadingTimeSuffix)
}

function formatBookReadingTime(minutes, suffix) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  const parts = []
  const label = suffix?.trim() || "read this book"

  if (hours > 0) {
    parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`)
  }

  if (remainder > 0) {
    parts.push(`${remainder} ${remainder === 1 ? "minute" : "minutes"}`)
  }

  return `${parts.join(" ")} to ${label}`
}

/* off_canvas.js */
/* Dope off-canvas menu: burger opens the sidebar over a dimmer. */
function initOffCanvas() {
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

/* lazy_apps.js */
/* Keep Ghost's Portal and Sodo Search off the critical path until needed.
 * Their script tags are excluded from ghost_head; on the first trigger click
 * (or portal/search hash) we inject the same tags Ghost would have rendered.
 */
const PORTAL_SCRIPT = "https://cdn.jsdelivr.net/ghost/portal@latest/umd/portal.min.js"
const SEARCH_SCRIPT = "https://cdn.jsdelivr.net/ghost/sodo-search@latest/umd/sodo-search.min.js"
const SEARCH_STYLES = "https://cdn.jsdelivr.net/ghost/sodo-search@latest/umd/main.css"
const PORTAL_HASH = /^#\/(?:portal|share)\b/
const SEARCH_HASH = /^#\/search\b/

function initLazyApps() {
  const root = document.documentElement
  const siteUrl = root.dataset.ghostSite || window.location.origin
  const apiUrl =
    root.dataset.ghostApi || new URL("/ghost/api/content/", siteUrl).href
  const apiKey = root.dataset.ghostKey || ""
  const locale = root.dataset.ghostLocale || "en"
  let portalPromise = null
  let searchPromise = null
  let portalLoaded = false
  let searchLoaded = false

  function injectScript(src, marker, attributes) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = src
      script.async = true
      script.crossOrigin = "anonymous"
      script.setAttribute(marker, "")

      for (const [ name, value ] of Object.entries(attributes)) {
        script.setAttribute(name, value)
      }

      script.addEventListener("load", resolve, { once: true })
      script.addEventListener(
        "error",
        () => {
          script.remove()
          reject(new Error(`Could not load ${src}`))
        },
        { once: true }
      )
      document.head.append(script)
    })
  }

  function loadPortal() {
    if (!portalPromise) {
      portalPromise = injectScript(PORTAL_SCRIPT, "data-lazy-portal", {
        "data-i18n": "true",
        "data-ghost": siteUrl,
        "data-key": apiKey,
        "data-api": apiUrl,
        "data-locale": locale
      })
        .then(() => {
          portalLoaded = true
        })
        .catch((error) => {
          portalPromise = null
          throw error
        })
    }

    return portalPromise
  }

  function loadSearch() {
    if (!searchPromise) {
      searchPromise = injectScript(SEARCH_SCRIPT, "data-lazy-search", {
        "data-key": apiKey,
        "data-styles": SEARCH_STYLES,
        "data-sodo-search": siteUrl,
        "data-locale": locale
      })
        .then(() => {
          searchLoaded = true
        })
        .catch((error) => {
          searchPromise = null
          throw error
        })
    }

    return searchPromise
  }

  function reportFailure(app, error, trigger) {
    console.error(`[ghost-writebook] Could not load ${app}`, error)
    trigger?.setAttribute("aria-busy", "false")

    const notice = document.createElement("p")
    notice.className = "lazy-app-error"
    notice.setAttribute("role", "alert")
    notice.textContent = `Could not load ${app}. Please check your connection and try again.`
    document.body.append(notice)
    window.setTimeout(() => notice.remove(), 5000)
  }

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null

      if (!target) {
        return
      }

      const searchTrigger = target.closest("[data-ghost-search]")

      if (searchTrigger && !searchLoaded) {
        searchTrigger.setAttribute("aria-busy", "true")
        loadSearch()
          .then(() => {
            searchTrigger.setAttribute("aria-busy", "false")
            searchTrigger.click()
          })
          .catch((error) => reportFailure("search", error, searchTrigger))

        return
      }

      const portalTrigger = target.closest(
        'a[href*="#/portal"], a[href*="#/share"], [data-portal]'
      )

      if (portalTrigger && !portalLoaded) {
        const href = portalTrigger.getAttribute("href") || ""
        const usesHash = PORTAL_HASH.test(href.split("?")[0])

        portalTrigger.setAttribute("aria-busy", "true")
        loadPortal()
          .then(() => {
            portalTrigger.setAttribute("aria-busy", "false")

            if (!usesHash && typeof portalTrigger.click === "function") {
              portalTrigger.click()
            }
          })
          .catch((error) => reportFailure("signup", error, portalTrigger))
      }
    },
    true
  )

  const loadForHash = () => {
    if (PORTAL_HASH.test(window.location.hash)) {
      loadPortal().catch((error) => reportFailure("signup", error))
    } else if (SEARCH_HASH.test(window.location.hash)) {
      loadSearch().catch((error) => reportFailure("search", error))
    }
  }

  window.addEventListener("hashchange", loadForHash)
  loadForHash()
}

/* technical_content.js */
/* Technical content polish for lesson and page bodies: image lightbox with
 * figure captions, copy buttons on code blocks, and the per-lesson share or
 * copy-link control. */
const DESCRIPTOR_SPLIT = /\s+/
const TRAILING_NEWLINE = /\n$/

function initTechnicalContent() {
  setupLightbox()
  setupCodeCopy()
  setupShareLinks()
}

function contentLabels() {
  const data = document.documentElement.dataset

  return {
    copy: data.labelCopy || "Copy",
    copied: data.labelCopied || "Copied",
    copyCode: data.labelCopyCode || "Copy code",
    copyFailed: data.labelCopyFailed || "Copy failed",
    zoom: data.labelZoom || "Zoom image"
  }
}

/* post.hbs wraps the body in .post__content; page.hbs renders {{content}}
 * directly inside .page--page > .post. */
function contentRoots() {
  const post = document.querySelector("#main .post__content")

  if (post) {
    return [ post ]
  }

  const page = document.querySelector("#main .page--page > .post")

  return page ? [ page ] : []
}

function zoomableImages() {
  const images = [ ...document.querySelectorAll("#main .post__feature-image img") ]

  contentRoots().forEach((root) => {
    images.push(...root.querySelectorAll("img"))
  })

  return images.filter((image) => {
    return !image.closest("a, .post-upgrade-cta, .post__comments, .post__byline, [data-no-lightbox]")
  })
}

function codeBlocks() {
  const blocks = []

  contentRoots().forEach((root) => {
    blocks.push(...root.querySelectorAll("pre"))
  })

  return blocks.filter((block) => {
    return !block.closest(".post-upgrade-cta, .post__comments")
  })
}

function setupLightbox() {
  const lightbox = document.querySelector(".js-lightbox")

  if (!lightbox) {
    return
  }

  const zoomed = lightbox.querySelector("[data-lightbox-image]")
  const caption = lightbox.querySelector("[data-lightbox-caption]")

  if (!zoomed || !caption) {
    return
  }

  bindLightbox(lightbox, zoomed, caption)

  const labels = contentLabels()

  zoomableImages().forEach((image) => {
    if (image.dataset.lightbox === "true") {
      return
    }

    image.dataset.lightbox = "true"
    image.classList.add("is-zoomable")
    image.tabIndex = 0
    image.setAttribute("role", "button")
    image.setAttribute(
      "aria-label",
      image.alt ? `${labels.zoom}: ${image.alt}` : labels.zoom
    )
    image.addEventListener("click", () => openLightbox(lightbox, zoomed, caption, image))
    image.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return
      }

      event.preventDefault()
      openLightbox(lightbox, zoomed, caption, image)
    })
  })
}

function bindLightbox(lightbox, zoomed, caption) {
  if (lightbox.dataset.lightboxBound === "true") {
    return
  }

  lightbox.dataset.lightboxBound = "true"
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      lightbox.close()
    }
  })
  lightbox.addEventListener("close", () => {
    zoomed.removeAttribute("src")
    zoomed.alt = ""
    caption.textContent = ""
    caption.hidden = true
  })
}

function openLightbox(lightbox, zoomed, caption, image) {
  const figure = image.closest("figure")
  const figcaption = figure ? figure.querySelector("figcaption") : null
  const captionText = figcaption ? figcaption.textContent.trim() : ""

  zoomed.src = largestImageSource(image)
  zoomed.alt = image.alt || ""
  caption.textContent = captionText
  caption.hidden = captionText.length === 0
  lightbox.showModal()
}

function largestImageSource(image) {
  const candidates = (image.getAttribute("srcset") || "")
    .split(",")
    .map((entry) => entry.trim().split(DESCRIPTOR_SPLIT))
    .filter(([ url ]) => Boolean(url))
    .map(([ url, descriptor ]) => {
      return {
        url,
        width: descriptor && descriptor.endsWith("w") ? Number.parseFloat(descriptor) : 0
      }
    })

  if (candidates.length === 0) {
    return image.currentSrc || image.src
  }

  return candidates.reduce((best, candidate) => {
    return candidate.width > best.width ? candidate : best
  }).url
}

function setupCodeCopy() {
  const labels = contentLabels()

  codeBlocks().forEach((pre) => {
    if (pre.dataset.codeCopy === "true") {
      return
    }

    pre.dataset.codeCopy = "true"
    addCopyButton(pre, labels)
  })
}

function addCopyButton(pre, labels) {
  const wrapper = document.createElement("div")
  const button = document.createElement("button")
  const status = document.createElement("span")
  const code = (pre.querySelector("code") || pre).textContent.replace(TRAILING_NEWLINE, "")
  let resetTimer = 0

  wrapper.className = "code-block"
  pre.replaceWith(wrapper)
  wrapper.append(pre)

  button.type = "button"
  button.className = "code-copy"
  button.textContent = labels.copy
  button.setAttribute("aria-label", labels.copyCode)

  status.className = "for-screen-reader"
  status.setAttribute("role", "status")
  wrapper.append(button, status)

  button.addEventListener("click", async () => {
    const copied = await copyToClipboard(code)

    button.textContent = copied ? labels.copied : labels.copyFailed
    button.dataset.state = copied ? "copied" : "failed"
    status.textContent = button.textContent
    window.clearTimeout(resetTimer)
    resetTimer = window.setTimeout(() => {
      button.textContent = labels.copy
      delete button.dataset.state
      status.textContent = ""
    }, 2000)
  })
}

function setupShareLinks() {
  document.querySelectorAll("[data-share-link]").forEach((button) => {
    if (button.dataset.shareBound === "true") {
      return
    }

    button.dataset.shareBound = "true"
    bindShareButton(button)
  })
}

function bindShareButton(button) {
  const label = button.querySelector(".post__share-label")
  const status = button.querySelector("[role='status']")
  const url = button.dataset.url || window.location.href
  const title = button.dataset.title || document.title
  const labelShare = button.dataset.labelShare || "Share"
  const labelCopy = button.dataset.labelCopy || "Copy link"
  const labelCopied = button.dataset.labelCopied || "Link copied"
  const labelFailed = button.dataset.labelFailed || "Copy failed"
  const statusCopied = button.dataset.statusCopied || "Lesson link copied to clipboard"
  const canShare = typeof navigator.share === "function"
  let resetTimer = 0

  if (!canShare && label) {
    label.textContent = labelCopy
  }

  button.addEventListener("click", async () => {
    if (canShare) {
      try {
        await navigator.share({ title, url })
        return
      } catch (error) {
        if (error && error.name === "AbortError") {
          return
        }
      }
    }

    const copied = await copyToClipboard(url)

    window.clearTimeout(resetTimer)

    if (label) {
      label.textContent = copied ? labelCopied : labelFailed
    }

    if (status) {
      status.textContent = copied ? statusCopied : labelFailed
    }

    button.dataset.state = copied ? "copied" : "failed"
    resetTimer = window.setTimeout(() => {
      if (label) {
        label.textContent = canShare ? labelShare : labelCopy
      }

      if (status) {
        status.textContent = ""
      }

      delete button.dataset.state
    }, 2500)
  })
}

async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to the selection-based copy for older or insecure contexts.
    }
  }

  const field = document.createElement("textarea")
  const previousFocus = document.activeElement

  field.value = text
  field.setAttribute("readonly", "")
  field.style.position = "fixed"
  field.style.opacity = "0"
  document.body.append(field)
  field.select()

  let copied

  try {
    copied = document.execCommand("copy")
  } catch {
    copied = false
  }

  field.remove()

  if (previousFocus instanceof HTMLElement) {
    previousFocus.focus({ preventScroll: true })
  }

  return copied
}

/* print_view.js */
/* Print mode for the per-book print document emitted by tag.hbs. The ?print
 * query is the shareable entry point, so the fork's print page maps onto the
 * book's own URL with a mode switch instead of a separate route.
 */
const PRINT_QUERY = "print"

function initPrintView() {
  const printBook = document.querySelector("[data-print-book]")

  if (!printBook) {
    return
  }

  const { body } = document
  const trigger = document.querySelector("[data-print-book-link]")
  const printButton = document.querySelector("[data-print-action]")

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

  printButton?.addEventListener("click", () => {
    window.print()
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

/* index.js */
const WHITESPACE = /\s+/
const LINE_BREAK = /<br\s*\/?>/i

function readData(element, name) {
  return element.dataset[name] ?? ""
}

function setupAuthorFirstNames() {
  document.querySelectorAll("[data-author-first-name]").forEach((element) => {
    const firstName = element.dataset.authorFirstName.trim().split(WHITESPACE)[0]

    if (firstName) {
      element.textContent = firstName
    }
  })
}

function setupBlockquoteParagraphs() {
  document.querySelectorAll("#main blockquote").forEach((quote) => {
    if (!quote.querySelector("p")) {
      const lines = quote.innerHTML
        .split(LINE_BREAK)
        .map((line) => line.trim())
        .filter(Boolean)

      if (lines.length > 1) {
        quote.innerHTML = lines.map((line) => `<p>${line}</p>`).join("")
      }

      return
    }

    quote.querySelectorAll("p").forEach((paragraph) => {
      if (!LINE_BREAK.test(paragraph.innerHTML)) {
        return
      }

      const lines = paragraph.innerHTML
        .split(LINE_BREAK)
        .map((line) => line.trim())
        .filter(Boolean)

      if (lines.length <= 1) {
        return
      }

      const fragment = document.createDocumentFragment()

      lines.forEach((line) => {
        const next = document.createElement("p")
        next.innerHTML = line
        fragment.append(next)
      })

      paragraph.replaceWith(fragment)
    })
  })
}

function setupReadingProgress() {
  const container = document.querySelector("[data-reading-progress-course]")
  const course = container ? readData(container, "readingProgressCourse") : ""

  if (course) {
    markLastReadCourse({
      element: container,
      course,
      selector: (lesson) => `#leaf_${lesson}`,
      className: "toc__leaf--last-read"
    })
  }

  initBookProgress()
  initShelfProgress()

  const tracker = document.querySelector("[data-reading-tracker-course]")

  if (tracker) {
    observeReadingProgress({
      course: readData(tracker, "readingTrackerCourse"),
      lesson: readData(tracker, "readingTrackerLesson")
    })
  }
}

initLibrary()
initSpineColor()
initTocView()
initPageNav()
initBookReadingTime()
initOffCanvas()
initLazyApps()
initTechnicalContent()
initPrintView()
setupBlockquoteParagraphs()
setupAuthorFirstNames()
setupReadingProgress()
