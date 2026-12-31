/* Reading tracker, ported from Writebook (reading_tracker_controller.js).
 * Watches the paragraphs of a lesson and remembers the last one visible.
 */
import { nextFrame } from "./timing_helpers.js"
import { getReadingProgress, storeReadingProgress } from "./reading_progress.js"

export async function observeReadingProgress({ course, lesson }) {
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
