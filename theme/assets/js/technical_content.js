/* Technical content polish for lesson and page bodies: image lightbox with
 * figure captions, copy buttons on code blocks, and the per-lesson share or
 * copy-link control. */
const DESCRIPTOR_SPLIT = /\s+/
const TRAILING_NEWLINE = /\n$/

export function initTechnicalContent() {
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
