import { initLibrary } from "./library.js"
import { initSpineColor } from "./spine_color.js"
import { initTocView } from "./toc_view.js"
import { initPageNav } from "./page_nav.js"
import { initBookReadingTime } from "./book_reading_time.js"
import { initOffCanvas } from "./off_canvas.js"
import { initLazyApps } from "./lazy_apps.js"
import { markLastReadCourse } from "./reading_progress.js"
import { observeReadingProgress } from "./reading_tracker.js"

const WHITESPACE = /\s+/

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
setupAuthorFirstNames()
setupReadingProgress()
