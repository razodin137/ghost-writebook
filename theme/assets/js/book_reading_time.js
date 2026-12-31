/* Book header reading time: sum the reading times of every page in a book.
 * Small books use the rendered TOC leaves; books that hit Ghost's 100-post
 * {{#get}} cap are summed through the paginated Content API instead.
 */
export function initBookReadingTime() {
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
