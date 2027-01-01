import { initLibrary } from "./library.js"
import { initSpineColor } from "./spine_color.js"
import { initTocView } from "./toc_view.js"
import { initPageNav } from "./page_nav.js"
import { initBookReadingTime } from "./book_reading_time.js"
import { initOffCanvas } from "./off_canvas.js"
import { initLazyApps } from "./lazy_apps.js"
import { initBookProgress, initShelfProgress, markLastReadCourse } from "./reading_progress.js"
import { observeReadingProgress } from "./reading_tracker.js"
import { initTechnicalContent } from "./technical_content.js"
import { initPrintView } from "./print_view.js"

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
