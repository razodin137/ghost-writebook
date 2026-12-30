/* Reading progress, ported from Writebook (reading_progress_controller.js
 * and reading_tracker_controller.js). Book and leaf ids become the course and
 * lesson slugs; storage stays a cookie so progress survives the same way.
 */
import { readCookie, setCookie } from "./cookie_helpers.js"

export function getReadingProgress(course) {
  const progress = readCookie(`reading_progress_${course}`)

  if (progress) {
    const [ lesson, lastReadParagraph ] = progress.split("/")
    return [ lesson, Number.parseInt(lastReadParagraph, 10) || 0 ]
  }

  return [ undefined, 0 ]
}

export function storeReadingProgress(course, lesson, lastReadParagraphIndex) {
  setCookie(`reading_progress_${course}`, `${lesson}/${lastReadParagraphIndex}`)
}

export function markLastReadCourse({ element, course, selector, className }) {
  const [ lesson ] = getReadingProgress(course)
  const leafElement = lesson && element.querySelector(selector(lesson))

  if (leafElement) {
    leafElement.classList.add(className)
  }
}
