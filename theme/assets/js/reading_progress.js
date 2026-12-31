/* Reading progress, ported from Writebook (reading_progress_controller.js
 * and reading_tracker_controller.js). Book and leaf ids become the course and
 * lesson slugs; storage stays a cookie so progress survives the same way.
 * The cookie also carries an approximate percentage for the bookmark tracker.
 */
import { readCookie, setCookie } from "./cookie_helpers.js"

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
