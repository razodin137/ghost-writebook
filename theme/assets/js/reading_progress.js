/* Reading progress, ported from Writebook (reading_progress_controller.js
 * and reading_tracker_controller.js). Book and leaf ids become the course and
 * lesson slugs; storage stays a cookie so progress survives the same way.
 * The cookie also carries an approximate percentage for the bookmark tracker.
 */
import { readCookie, setCookie } from "./cookie_helpers.js"

const BOOKMARK_ICON = `<svg viewBox="0 0 64 64" width="64px" height="64px" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="m17.01 54.01v-42.98c0-1.65685 1.34315-3 3-3h24c1.65685 0 3 1.34315 3 3v42.98c0 1.10457-.895431 2-2 2-.34994 0-.693756-.0918173-.997105-.266281l-11.5039-6.61564c-.308638-.17748-.688362-.17748-.997 0l-11.5046 6.6153c-.957413.550849-2.1801.221264-2.73095-.736149-.174564-.303405-.266442-.647312-.266451-.997351z" fill-rule="evenodd" fill="var(--color-marker)" />
</svg>`
const MIN_BOOKMARK_PERCENT = 4
const MAX_BOOKMARK_PERCENT = 96

export function getReadingProgress(course) {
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

export function storeReadingProgress(course, lesson, lastReadParagraphIndex, percent) {
  const value = Number.isFinite(percent)
    ? `${lesson}/${lastReadParagraphIndex}/${Math.round(percent)}`
    : `${lesson}/${lastReadParagraphIndex}`

  setCookie(`reading_progress_${course}`, value)
}

export function markLastReadCourse({ element, course, selector, className }) {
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

export function initShelfProgress() {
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

export function initBookProgress() {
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
